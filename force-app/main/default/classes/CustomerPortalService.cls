/**
 * Passwordless customer login (one-time code by email) and the customer's own dashboard data.
 *
 * Runs WITHOUT SHARING because it is called by the website guest user, who has no access to Contacts,
 * Assets or the login objects. Every query is narrowly scoped:
 *  - login: by exact email + name + phone match, or by a random request key the caller already holds;
 *    only Contacts on a Customer-record-type Account may log in (dealers use the partner portal)
 *  - dashboard: only records of the Contact stored on the caller's validated session. Records linked only
 *    to the Account are included when the Account is a Customer account whose ONLY Contact is the caller
 *    (one Contact per Customer Account is enforced by ContactTrigger); otherwise only records that name
 *    the caller as Contact are shown, so a shared Account never exposes another person's purchases.
 * No record Ids are returned. Codes and session tokens are stored only as SHA-256 hashes.
 */
public without sharing class CustomerPortalService {

    public static final String NOT_FOUND = 'NOT_FOUND';
    public static final String MATCHED = 'MATCHED';
    public static final String SENT = 'SENT';
    public static final String RATE_LIMITED = 'RATE_LIMITED';
    public static final String EMAIL_FAILED = 'EMAIL_FAILED';
    public static final String INVALID = 'INVALID';
    public static final String INVALID_CODE = 'INVALID_CODE';
    public static final String VERIFIED = 'VERIFIED';
    public static final String LOGGED_OUT = 'LOGGED_OUT';

    static final Integer REQUEST_MINUTES = 15; // how long a matched request key may be used to send a code
    static final Set<String> ACTIVE_STATUSES = new Set<String>{ 'Installed', 'Renewed' };
    static final Integer MAX_ROWS = 200;
    public static final String CUSTOMER_RECORD_TYPE = 'Customer'; // Account record type allowed to log in

    @TestVisible static Portal_Setting__mdt settingsOverride;
    @TestVisible static String lastCode; // tests only: the last generated code

    public class PortalException extends Exception {}

    // ================================================================== a) find customer

    /**
     * Exactly one Contact matching name + email + phone, on a Customer Account, with at least one Asset
     * the customer is allowed to see; otherwise null.
     */
    public static Contact findCustomer(String name, String email, String phone) {
        String n = normName(name);
        String e = email == null ? '' : email.trim().toLowerCase();
        String p = last10(phone);
        if (String.isBlank(n) || String.isBlank(e) || p == null) {
            return null;
        }
        List<Contact> matches = new List<Contact>();
        for (Contact c : [SELECT Id, FirstName, LastName, Email, Phone, MobilePhone, AccountId
                          FROM Contact WHERE Email = :e WITH SYSTEM_MODE LIMIT :MAX_ROWS]) {
            String full = (c.FirstName == null ? '' : c.FirstName) + ' ' + (c.LastName == null ? '' : c.LastName);
            if (normName(full) == n && (last10(c.Phone) == p || last10(c.MobilePhone) == p)) {
                matches.add(c);
            }
        }
        if (matches.size() != 1) {
            return null;
        }
        Contact c = matches[0];
        if (!isCustomerAccount(c.AccountId)) {
            return null; // no Account, or a Dealer/other Account: not a one-time customer
        }
        Integer assets = soleContactOfAccount(c.AccountId, c.Id)
            ? [SELECT COUNT() FROM Asset WHERE ContactId = :c.Id OR AccountId = :c.AccountId WITH SYSTEM_MODE]
            : [SELECT COUNT() FROM Asset WHERE ContactId = :c.Id WITH SYSTEM_MODE];
        return assets > 0 ? c : null;
    }

    /** True when the Account exists and has the Customer record type. */
    @TestVisible
    static Boolean isCustomerAccount(Id accountId) {
        if (accountId == null) {
            return false;
        }
        List<Account> a = [SELECT RecordType.DeveloperName FROM Account WHERE Id = :accountId WITH SYSTEM_MODE LIMIT 1];
        return !a.isEmpty() && a[0].RecordType?.DeveloperName == CUSTOMER_RECORD_TYPE;
    }

    /** True when the given Contact is the only Contact on the Account (then Account-level records are theirs alone). */
    @TestVisible
    static Boolean soleContactOfAccount(Id accountId, Id contactId) {
        if (accountId == null) {
            return false;
        }
        return [SELECT COUNT() FROM Contact WHERE AccountId = :accountId AND Id != :contactId WITH SYSTEM_MODE] == 0;
    }

    // ================================================================== b) request

    public static Map<String, Object> requestCode(String name, String email, String phone) {
        Contact c = findCustomer(name, email, phone);
        if (c == null) {
            return status(NOT_FOUND);
        }
        String key = randomHex();
        Database.insert(new Login_Code__c(
            Contact__c = c.Id, Request_Key__c = key, Attempts__c = 0, Used__c = false,
            Expires_At__c = System.now().addMinutes(REQUEST_MINUTES)), AccessLevel.SYSTEM_MODE);

        return new Map<String, Object>{
            'status' => MATCHED, 'requestKey' => key, 'maskedEmail' => maskEmail(c.Email)
        };
    }

    // ================================================================== c) send

    /**
     * Sends a new code. Each send creates a new Login_Code__c with a NEW request key (returned) and
     * invalidates the previous one, so only the latest code works.
     */
    public static Map<String, Object> sendCode(String requestKey) {
        Login_Code__c lc = byKey(requestKey);
        if (lc == null || lc.Used__c || lc.Expires_At__c == null || lc.Expires_At__c < System.now()) {
            return status(INVALID);
        }
        Portal_Setting__mdt s = settings();
        Contact c = [SELECT Id, FirstName, Email FROM Contact WHERE Id = :lc.Contact__c WITH SYSTEM_MODE];

        Datetime since = System.now().addMinutes(-15);
        List<Login_Code__c> recent = [SELECT CreatedDate FROM Login_Code__c
                          WHERE Contact__c = :c.Id AND Code_Hash__c != null AND CreatedDate >= :since
                          WITH SYSTEM_MODE ORDER BY CreatedDate ASC LIMIT 100];
        Integer maxRequests = num(s.Max_Requests_Per_15_Min__c, 3);
        if (recent.size() >= maxRequests) {
            // the window frees up when the oldest code that still counts drops out of it
            Long waitMs = recent[recent.size() - maxRequests].CreatedDate.addMinutes(15).getTime() - System.now().getTime();
            Map<String, Object> limited = status(RATE_LIMITED);
            limited.put('retryMinutes', Math.max(1, (Integer) Math.ceil(waitMs / 60000.0)));
            return limited;
        }

        Integer mins = num(s.Code_Minutes__c, 5);
        String code = randomCode(num(s.Code_Length__c, 6));
        lastCode = Test.isRunningTest() ? code : null;
        String masked = maskEmail(c.Email);
        if (!sendEmail(s, c, code, mins)) {
            return status(EMAIL_FAILED);
        }

        // Exactly one Login_Code__c per send: the first send fills in the request's own row; a resend
        // retires the previous code and adds one new row (so the rate limit can count sends).
        String newKey = randomHex();
        Login_Code__c target = lc;
        if (lc.Code_Hash__c != null) {
            lc.Used__c = true;
            Database.update(lc, AccessLevel.SYSTEM_MODE);
            target = new Login_Code__c(Contact__c = c.Id);
        }
        target.Request_Key__c = newKey;
        target.Code_Hash__c = sha256(newKey + ':' + code);
        target.Channel__c = 'Email';
        target.Expires_At__c = System.now().addMinutes(mins);
        target.Attempts__c = 0;
        target.Used__c = false;
        target.Requested_From__c = masked;
        Database.upsert(target, AccessLevel.SYSTEM_MODE);

        return new Map<String, Object>{
            'status' => SENT, 'requestKey' => newKey, 'channel' => 'Email',
            'masked' => masked, 'expiresInMinutes' => mins
        };
    }

    // ================================================================== d) verify

    public static Map<String, Object> verifyCode(String requestKey, String code) {
        Portal_Setting__mdt s = settings();
        Login_Code__c lc = byKey(requestKey);
        if (lc == null || lc.Code_Hash__c == null || lc.Used__c
                || lc.Expires_At__c == null || lc.Expires_At__c < System.now()
                || (lc.Attempts__c == null ? 0 : lc.Attempts__c) >= num(s.Max_Attempts__c, 5)) {
            return status(INVALID_CODE);
        }
        if (String.isBlank(code) || sha256(requestKey + ':' + code.trim()) != lc.Code_Hash__c) {
            lc.Attempts__c = (lc.Attempts__c == null ? 0 : lc.Attempts__c) + 1;
            Database.update(lc, AccessLevel.SYSTEM_MODE);
            return status(INVALID_CODE);
        }

        lc.Used__c = true;
        Database.update(lc, AccessLevel.SYSTEM_MODE);
        Contact c = [SELECT AccountId FROM Contact WHERE Id = :lc.Contact__c WITH SYSTEM_MODE];
        String token = randomHex();
        Datetime expires = System.now().addMinutes(num(s.Session_Minutes__c, 30));
        Database.insert(new Portal_Session__c(
            Contact__c = lc.Contact__c, Account__c = c.AccountId, Token_Hash__c = sha256(token),
            Expires_At__c = expires, Revoked__c = false, Last_Activity__c = System.now()), AccessLevel.SYSTEM_MODE);
        return new Map<String, Object>{ 'status' => VERIFIED, 'token' => token, 'expiresAt' => expires };
    }

    // ================================================================== e) dashboard

    /** The customer's own data, or null when the token is missing, unknown, revoked or expired. */
    public static Dashboard getDashboard(String token) {
        Portal_Session__c ses = validSession(token);
        if (ses == null) {
            return null;
        }
        Id conId = ses.Contact__c;
        List<Contact> found = [SELECT FirstName, LastName, MailingCity, AccountId, Account.Name, Account.BillingCity,
                                      Account.Owner.Name, Account.RecordType.DeveloperName
                               FROM Contact WHERE Id = :conId WITH SYSTEM_MODE LIMIT 1];
        // Re-checked on every call: the Contact's CURRENT Account must still be a Customer account.
        if (found.isEmpty() || found[0].Account?.RecordType?.DeveloperName != CUSTOMER_RECORD_TYPE) {
            return null;
        }
        Contact c = found[0];
        ses.Last_Activity__c = System.now();
        Database.update(ses, AccessLevel.SYSTEM_MODE);

        // Account-level records are shown only when this Contact is the Account's only Contact.
        Id accId = soleContactOfAccount(c.AccountId, conId) ? c.AccountId : null;
        Dashboard d = new Dashboard();

        d.customer.firstName = c.FirstName;
        d.customer.lastName = c.LastName;
        d.customer.accountName = c.Account?.Name;
        d.customer.city = String.isNotBlank(c.MailingCity) ? c.MailingCity : c.Account?.BillingCity;
        d.customer.salesRep = c.Account?.Owner?.Name;

        Map<String, String> statusLabels = new Map<String, String>();
        for (Schema.PicklistEntry pe : Asset.Status.getDescribe().getPicklistValues()) {
            statusLabels.put(pe.getValue(), pe.getLabel());
        }
        List<Asset> assets = accId != null
            ? [SELECT Name, Product2.Name, Product2.ProductCode, Product2.Family, SerialNumber, Status, PurchaseDate,
                      InstallDate, UsageEndDate, Days_to_Expiry__c, Closed_Reason__c, Closed_Date__c, LastServiceDate__c,
                      City, State
               FROM Asset WHERE AccountId = :accId OR ContactId = :conId WITH SYSTEM_MODE ORDER BY UsageEndDate ASC NULLS LAST LIMIT :MAX_ROWS]
            : [SELECT Name, Product2.Name, Product2.ProductCode, Product2.Family, SerialNumber, Status, PurchaseDate,
                      InstallDate, UsageEndDate, Days_to_Expiry__c, Closed_Reason__c, Closed_Date__c, LastServiceDate__c,
                      City, State
               FROM Asset WHERE ContactId = :conId WITH SYSTEM_MODE ORDER BY UsageEndDate ASC NULLS LAST LIMIT :MAX_ROWS];
        for (Asset a : assets) {
            AssetInfo ai = new AssetInfo();
            ai.name = a.Name;
            ai.productName = a.Product2?.Name;
            ai.productCode = a.Product2?.ProductCode;
            ai.productFamily = a.Product2?.Family;
            ai.serialNumber = a.SerialNumber;
            ai.status = statusLabels.containsKey(a.Status) ? statusLabels.get(a.Status) : a.Status;
            ai.purchaseDate = a.PurchaseDate;
            ai.installDate = a.InstallDate;
            ai.usageEndDate = a.UsageEndDate;
            // Cancelled assets never show a countdown
            ai.daysToExpiry = a.Status == 'Cancelled' || a.Days_to_Expiry__c == null ? null : a.Days_to_Expiry__c.intValue();
            ai.closedReason = a.Closed_Reason__c;
            ai.closedDate = a.Closed_Date__c;
            ai.lastServiceDate = a.LastServiceDate__c;
            ai.city = a.City;
            ai.state = a.State;
            d.assets.add(ai);

            if (ACTIVE_STATUSES.contains(a.Status)) {
                d.summary.active++;
                if (ai.daysToExpiry != null && ai.daysToExpiry >= 0 && ai.daysToExpiry <= 30) {
                    d.summary.expiringIn30Days++;
                }
            }
            if (a.Status == 'Renewed') d.summary.renewed++;
            if (a.Status == 'Cancelled') d.summary.cancelled++;
            if (a.Status == 'Purchased') d.summary.pendingInstallation++;
        }

        List<Order> orders = accId != null
            ? [SELECT OrderNumber, EffectiveDate, Status, TotalAmount FROM Order
               WHERE AccountId = :accId WITH SYSTEM_MODE ORDER BY EffectiveDate DESC LIMIT :MAX_ROWS]
            : [SELECT OrderNumber, EffectiveDate, Status, TotalAmount FROM Order
               WHERE BillToContactId = :conId OR ShipToContactId = :conId OR CustomerAuthorizedById = :conId
               WITH SYSTEM_MODE ORDER BY EffectiveDate DESC LIMIT :MAX_ROWS];
        for (Order o : orders) {
            OrderInfo oi = new OrderInfo();
            oi.orderNumber = o.OrderNumber;
            oi.effectiveDate = o.EffectiveDate;
            oi.status = o.Status;
            oi.totalAmount = o.TotalAmount;
            d.orders.add(oi);
        }
        List<Opportunity> renewals = accId != null
            ? [SELECT Name, StageName, CloseDate FROM Opportunity
               WHERE AccountId = :accId AND Renewal_Asset__c != null
               WITH SYSTEM_MODE ORDER BY CloseDate DESC LIMIT :MAX_ROWS]
            : [SELECT Name, StageName, CloseDate FROM Opportunity
               WHERE Renewal_Asset__r.ContactId = :conId
               WITH SYSTEM_MODE ORDER BY CloseDate DESC LIMIT :MAX_ROWS];
        for (Opportunity op : renewals) {
            RenewalInfo ri = new RenewalInfo();
            ri.name = op.Name;
            ri.stage = op.StageName;
            ri.closeDate = op.CloseDate;
            d.renewals.add(ri);
        }

        List<Case> cases = accId != null
            ? [SELECT CaseNumber, Subject, Status, CreatedDate, IsClosed, Asset.Name FROM Case
               WHERE AccountId = :accId OR ContactId = :conId WITH SYSTEM_MODE ORDER BY CreatedDate DESC LIMIT :MAX_ROWS]
            : [SELECT CaseNumber, Subject, Status, CreatedDate, IsClosed, Asset.Name FROM Case
               WHERE ContactId = :conId WITH SYSTEM_MODE ORDER BY CreatedDate DESC LIMIT :MAX_ROWS];
        for (Case cs : cases) {
            ServiceRequestInfo si = new ServiceRequestInfo();
            si.caseNumber = cs.CaseNumber;
            si.subject = cs.Subject;
            si.status = cs.Status;
            si.createdDate = cs.CreatedDate;
            si.assetName = cs.Asset?.Name;
            d.serviceRequests.add(si);
            if (!cs.IsClosed) d.summary.openServiceRequests++;
        }
        return d;
    }

    // ================================================================== f) logout

    public static Map<String, Object> logout(String token) {
        Portal_Session__c ses = String.isBlank(token) ? null : findSession(token);
        if (ses != null && !ses.Revoked__c) {
            ses.Revoked__c = true;
            Database.update(ses, AccessLevel.SYSTEM_MODE);
        }
        return status(LOGGED_OUT);
    }

    // ================================================================== helpers

    static Portal_Setting__mdt settings() {
        if (settingsOverride != null) {
            return settingsOverride;
        }
        Portal_Setting__mdt s = Portal_Setting__mdt.getInstance('Default');
        if (s == null) {
            throw new PortalException('Portal settings are missing.');
        }
        return s;
    }

    @TestVisible static Messaging.SendEmailResult lastEmailResult;

    /** Records a login problem for admins. Never pass codes or tokens here. */
    @TestVisible
    static void log(Id contactId, String event, String detail) {
        try {
            Database.insert(new Portal_Log__c(Contact__c = contactId, Event__c = event,
                Detail__c = detail == null ? null : detail.left(4000)), AccessLevel.SYSTEM_MODE);
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, 'Portal log failed: ' + e.getMessage());
        }
    }

    /**
     * Sends the login code email, then saves a copy on the Contact (Emails Sent panel).
     * POC with dummy data: the copy contains the real code so it can be read on the Contact.
     */
    static Boolean sendEmail(Portal_Setting__mdt s, Contact c, String code, Integer mins) {
        try {
            Messaging.SingleEmailMessage m = buildLoginEmail(c, code, mins);
            Id senderId = null;
            if (String.isNotBlank(s.Sender_Email__c)) {
                List<OrgWideEmailAddress> owa = [SELECT Id FROM OrgWideEmailAddress WHERE Address = :s.Sender_Email__c WITH SYSTEM_MODE LIMIT 1];
                if (!owa.isEmpty()) {
                    senderId = owa[0].Id;
                    m.setOrgWideEmailAddressId(senderId);
                }
            }
            List<Messaging.SendEmailResult> r = Messaging.sendEmail(new List<Messaging.SingleEmailMessage>{ m }, false);
            lastEmailResult = r[0];
            saveCopy(c, m, r[0].isSuccess());
            if (!r[0].isSuccess()) {
                List<String> errs = new List<String>();
                for (Messaging.SendEmailError e : r[0].getErrors()) {
                    errs.add(String.valueOf(e.getStatusCode()) + ': ' + e.getMessage());
                }
                log(c.Id, 'EMAIL_FAILED', String.join(errs, '; '));
                return false;
            }
            return true;
        } catch (Exception e) {
            log(c.Id, 'EMAIL_FAILED', e.getTypeName() + ': ' + e.getMessage());
            return false;
        }
    }

    /**
     * Saves a copy of the login email on the Contact (full email, including the code).
     * Never throws: a failed copy is only logged, the login continues.
     */
    static void saveCopy(Contact c, Messaging.SingleEmailMessage sentEmail, Boolean sent) {
        String error = EmailCopyService.saveCopy(sentEmail, c.Id, sent);
        if (error != null) {
            log(c.Id, 'EMAIL_COPY_FAILED', error);
        }
    }

    /** Builds the login code email. */
    static Messaging.SingleEmailMessage buildLoginEmail(Contact c, String code, Integer mins) {
        String first = String.isBlank(c.FirstName) ? 'there' : c.FirstName.escapeHtml4();
        String boxes = '';
        for (Integer i = 0; i < code.length(); i++) {
            boxes += '<td style="width:44px;height:52px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;'
                + 'font:bold 28px Arial,Helvetica,sans-serif;color:#0f2a4a;text-align:center">' + code.substring(i, i + 1) + '</td>';
        }
        Messaging.SingleEmailMessage m = new Messaging.SingleEmailMessage();
        m.setToAddresses(new List<String>{ c.Email });
        m.setSubject('Your Sensora login code: ' + code);
        m.setSaveAsActivity(false);
        m.setHtmlBody(
            '<div style="background:#f1f5f9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">'
            + '<table role="presentation" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden">'
            + '<tr><td style="background:#0f2a4a;padding:18px 24px;color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:1px">SENSORA'
            + '<span style="font-weight:normal;font-size:13px;color:#93c5fd;letter-spacing:0"> &nbsp;Technologies</span></td></tr>'
            + '<tr><td style="padding:28px 24px;color:#0f172a;font-size:15px;line-height:1.5">'
            + '<p style="margin:0 0 12px">Hi ' + first + ',</p>'
            + '<p style="margin:0 0 20px">Use this code to log in to your Sensora customer account:</p>'
            + '<table role="presentation" cellpadding="0" cellspacing="6" style="margin:0 auto 20px"><tr>' + boxes + '</tr></table>'
            + '<p style="margin:0 0 8px;text-align:center;font-weight:bold">This code is valid for ' + mins + ' minutes.</p>'
            + '<p style="margin:0 0 20px;text-align:center;color:#475569">Never share this code with anyone. Sensora will never ask for it.</p>'
            + '<p style="margin:0;padding-top:16px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px">If this wasn\'t you, ignore this email. Your account is safe.</p>'
            + '</td></tr>'
            + '<tr><td style="background:#f8fafc;padding:14px 24px;color:#94a3b8;font-size:12px">Sensora Technologies · Tamil Nadu &amp; Kerala</td></tr>'
            + '</table></div>');
        m.setPlainTextBody('Hi ' + (String.isBlank(c.FirstName) ? 'there' : c.FirstName) + ',\n\n'
            + 'Your Sensora login code is: ' + code + '\n\n'
            + 'This code is valid for ' + mins + ' minutes. Never share it with anyone.\n\n'
            + 'If this wasn\'t you, ignore this email.\n\n-- Sensora Technologies');
        return m;
    }

    static Login_Code__c byKey(String key) {
        if (String.isBlank(key) || key.length() > 64) {
            return null;
        }
        List<Login_Code__c> rows = [SELECT Id, Contact__c, Code_Hash__c, Expires_At__c, Attempts__c, Used__c
                                    FROM Login_Code__c WHERE Request_Key__c = :key WITH SYSTEM_MODE LIMIT 1];
        return rows.isEmpty() ? null : rows[0];
    }

    static Portal_Session__c findSession(String token) {
        if (String.isBlank(token) || token.length() > 128) {
            return null;
        }
        String h = sha256(token);
        List<Portal_Session__c> rows = [SELECT Id, Contact__c, Account__c, Expires_At__c, Revoked__c
                                        FROM Portal_Session__c WHERE Token_Hash__c = :h WITH SYSTEM_MODE LIMIT 1];
        return rows.isEmpty() ? null : rows[0];
    }

    static Portal_Session__c validSession(String token) {
        Portal_Session__c s = findSession(token);
        return s == null || s.Revoked__c || s.Expires_At__c == null || s.Expires_At__c < System.now() ? null : s;
    }

    @TestVisible
    static String normName(String s) {
        return s == null ? '' : s.normalizeSpace().toLowerCase();
    }

    /** Last 10 digits after removing everything that is not a digit; null if fewer than 10 digits. */
    @TestVisible
    static String last10(String s) {
        if (s == null) return null;
        String digits = s.replaceAll('[^0-9]', '');
        return digits.length() < 10 ? null : digits.right(10);
    }

    @TestVisible
    static String maskEmail(String email) {
        if (String.isBlank(email) || !email.contains('@')) return null;
        String local = email.substringBefore('@');
        return local.left(local.length() > 2 ? 2 : 1) + '***@' + email.substringAfter('@');
    }

    static String randomHex() {
        return EncodingUtil.convertToHex(Crypto.generateAesKey(256)); // 32 random bytes -> 64 hex chars
    }

    static String randomCode(Integer len) {
        Long max = (Long) Math.pow(10, len);
        Long r = Math.mod(Math.abs((Long) Crypto.getRandomInteger()), max);
        return String.valueOf(r).leftPad(len, '0');
    }

    static String sha256(String s) {
        return EncodingUtil.convertToHex(Crypto.generateDigest('SHA-256', Blob.valueOf(s)));
    }

    static Integer num(Decimal d, Integer fallback) {
        return d == null ? fallback : d.intValue();
    }

    static Map<String, Object> status(String s) {
        return new Map<String, Object>{ 'status' => s };
    }

    // ================================================================== DTOs (no record Ids)

    public class Dashboard {
        public CustomerInfo customer = new CustomerInfo();
        public Summary summary = new Summary();
        public List<AssetInfo> assets = new List<AssetInfo>();
        public List<OrderInfo> orders = new List<OrderInfo>();
        public List<RenewalInfo> renewals = new List<RenewalInfo>();
        public List<ServiceRequestInfo> serviceRequests = new List<ServiceRequestInfo>();
    }
    public class CustomerInfo {
        public String firstName, lastName, accountName, city, salesRep;
    }
    public class Summary {
        public Integer active = 0, expiringIn30Days = 0, renewed = 0, cancelled = 0, pendingInstallation = 0, openServiceRequests = 0;
    }
    public class AssetInfo {
        public String name, productName, productCode, productFamily, serialNumber, status, closedReason, city, state;
        public Date purchaseDate, installDate, usageEndDate, closedDate, lastServiceDate;
        public Integer daysToExpiry;
    }
    public class OrderInfo {
        public String orderNumber, status;
        public Date effectiveDate;
        public Decimal totalAmount;
    }
    public class RenewalInfo {
        public String name, stage;
        public Date closeDate;
    }
    public class ServiceRequestInfo {
        public String caseNumber, subject, status, assetName;
        public Datetime createdDate;
    }
}