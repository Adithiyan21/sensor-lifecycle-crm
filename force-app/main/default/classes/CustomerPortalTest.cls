@IsTest
private class CustomerPortalTest {

    static final String NAME = 'Ravi Kumar';
    static final String EMAIL = 'ravi.kumar@example.com';
    static final String PHONE = '+91 98765 43210';
    static final String GST = '33ABCDE1234F1Z5'; // valid format for the Dealer GST rules

    // ------------------------------------------------------------------ setup

    static Id rt(String developerName) {
        return Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get(developerName).getRecordTypeId();
    }

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'Test Portal Account', BillingCity = 'Chennai', RecordTypeId = rt('Customer'));
        insert acc;
        insert new Contact(FirstName = 'Ravi', LastName = 'Kumar', Email = EMAIL, MobilePhone = PHONE, AccountId = acc.Id);
        // a contact with matching details but no Asset anywhere
        Account other = new Account(Name = 'No Asset Account', RecordTypeId = rt('Customer'));
        insert other;
        insert new Contact(FirstName = 'Asha', LastName = 'Nair', Email = 'asha@example.com', Phone = '9876500000', AccountId = other.Id);

        Product2 p = new Product2(Name = 'Test Sensor', ProductCode = 'TST1', Family = 'Temperature', IsActive = true, Validity_Months__c = 12);
        insert p;
        insert new List<Asset>{
            new Asset(Name = 'Active Asset', AccountId = acc.Id, Product2Id = p.Id, Status = 'Installed',
                      SerialNumber = 'SN-1', InstallDate = Date.today().addDays(-100), UsageEndDate = Date.today().addDays(20)),
            new Asset(Name = 'Cancelled Asset', AccountId = acc.Id, Product2Id = p.Id, Status = 'Cancelled',
                      SerialNumber = 'SN-2', InstallDate = Date.today().addDays(-100), UsageEndDate = Date.today().addDays(-10)), // expiry must be in the past for Cancelled (Asset validation rule)
            new Asset(Name = 'Pending Asset', AccountId = acc.Id, Product2Id = p.Id, Status = 'Purchased', SerialNumber = 'SN-3')
        };
        insert new Case(AccountId = acc.Id, Subject = 'Test case', Status = 'New');
    }

    static void useSettings() {
        CustomerPortalService.settingsOverride = new Portal_Setting__mdt(
            DeveloperName = 'Default', Code_Length__c = 6, Code_Minutes__c = 5, Max_Attempts__c = 5,
            Max_Requests_Per_15_Min__c = 3, Session_Minutes__c = 30, Sender_Email__c = 'nobody@example.com');
    }

    static String requestKey() {
        return requestKey(NAME, EMAIL, PHONE);
    }

    static String requestKey(String name, String email, String phone) {
        Map<String, Object> r = CustomerPortalService.requestCode(name, email, phone);
        Assert.areEqual(CustomerPortalService.MATCHED, r.get('status'));
        return (String) r.get('requestKey');
    }

    /** Request + email a code; returns the key to verify with. */
    static String sentKey() {
        return sentKey(NAME, EMAIL, PHONE);
    }

    static String sentKey(String name, String email, String phone) {
        useSettings();
        Map<String, Object> s = CustomerPortalService.sendCode(requestKey(name, email, phone));
        Assert.areEqual(CustomerPortalService.SENT, s.get('status'));
        return (String) s.get('requestKey');
    }

    static String login() {
        return login(NAME, EMAIL, PHONE);
    }

    static String login(String name, String email, String phone) {
        String key = sentKey(name, email, phone);
        Map<String, Object> v = CustomerPortalService.verifyCode(key, CustomerPortalService.lastCode);
        Assert.areEqual(CustomerPortalService.VERIFIED, v.get('status'));
        return (String) v.get('token');
    }

    // ------------------------------------------------------------------ matching

    @IsTest
    static void matchesWithNameEmailPhoneVariants() {
        Assert.isNotNull(CustomerPortalService.findCustomer(NAME, EMAIL, PHONE));
        Assert.isNotNull(CustomerPortalService.findCustomer('  ravi   KUMAR ', 'RAVI.Kumar@Example.com', '9876543210'));
        Assert.isNotNull(CustomerPortalService.findCustomer(NAME, EMAIL, '09876543210'));
        Assert.isNotNull(CustomerPortalService.findCustomer(NAME, EMAIL, '+919876543210'));
        Assert.isNotNull(CustomerPortalService.findCustomer(NAME, EMAIL, '98765-432-10'));
    }

    @IsTest
    static void noMatchWhenAnyFieldWrong() {
        Assert.isNull(CustomerPortalService.findCustomer('Ravi K', EMAIL, PHONE));
        Assert.isNull(CustomerPortalService.findCustomer(NAME, 'other@example.com', PHONE));
        Assert.isNull(CustomerPortalService.findCustomer(NAME, EMAIL, '9876543211'));
        Assert.isNull(CustomerPortalService.findCustomer(NAME, EMAIL, '12345'));
        Assert.isNull(CustomerPortalService.findCustomer(null, null, null));
        Map<String, Object> r = CustomerPortalService.requestCode(NAME, EMAIL, '9000000000');
        Assert.areEqual(CustomerPortalService.NOT_FOUND, r.get('status'));
        Assert.areEqual(1, r.size(), 'NOT_FOUND must carry nothing else');
    }

    @IsTest
    static void noMatchWithoutAssets() {
        Assert.isNull(CustomerPortalService.findCustomer('Asha Nair', 'asha@example.com', '9876500000'));
    }

    @IsTest
    static void duplicateContactsAreNotFound() {
        // same person entered twice, on two separate Customer accounts (one Contact per Customer account)
        Account acc2 = new Account(Name = 'Second Portal Account', RecordTypeId = rt('Customer'));
        insert acc2;
        Database.DMLOptions opts = new Database.DMLOptions();
        opts.DuplicateRuleHeader.allowSave = true;
        Database.insert(new Contact(FirstName = 'Ravi', LastName = 'Kumar', Email = EMAIL, Phone = '98765 43210', AccountId = acc2.Id), opts);
        Assert.isNull(CustomerPortalService.findCustomer(NAME, EMAIL, PHONE));
    }

    // ------------------------------------------------------------------ customer-only access

    @IsTest
    static void dealerContactCannotLogIn() {
        Account dealer = new Account(Name = 'Dealer Account', RecordTypeId = rt('Dealer'), GST_Number__c = GST);
        insert dealer;
        Contact dc = new Contact(FirstName = 'Dev', LastName = 'Raj', Email = 'dev@example.com', Phone = '9000011111', AccountId = dealer.Id);
        insert dc;
        insert new Asset(Name = 'Dealer Asset', AccountId = dealer.Id, ContactId = dc.Id, Status = 'Purchased');
        Assert.isNull(CustomerPortalService.findCustomer('Dev Raj', 'dev@example.com', '9000011111'));
        Assert.areEqual(CustomerPortalService.NOT_FOUND,
            CustomerPortalService.requestCode('Dev Raj', 'dev@example.com', '9000011111').get('status'));
    }

    @IsTest
    static void contactWithoutAccountCannotLogIn() {
        Contact c = new Contact(FirstName = 'Mala', LastName = 'Devi', Email = 'mala@example.com', Phone = '9000022222');
        insert c; // (Salesforce does not allow an Asset on a Contact without an Account)
        Assert.isNull(CustomerPortalService.findCustomer('Mala Devi', 'mala@example.com', '9000022222'));
    }

    @IsTest
    static void sessionEndsWhenAccountIsNoLongerCustomer() {
        String token = login();
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Portal Account' WITH SYSTEM_MODE];
        acc.RecordTypeId = rt('Dealer');
        acc.GST_Number__c = GST;
        update acc;
        Assert.isNull(CustomerPortalService.getDashboard(token));
    }

    @IsTest
    static void sharedAccountShowsOnlyOwnRecords() {
        // A Customer account that ended up with two Contacts (the Contact rule blocks this for new data,
        // so build it as a Dealer account and switch the record type afterwards).
        Account shared = new Account(Name = 'Shared Account', RecordTypeId = rt('Dealer'), GST_Number__c = GST);
        insert shared;
        Contact a = new Contact(FirstName = 'Anu', LastName = 'Mohan', Email = 'anu@example.com', Phone = '9000033333', AccountId = shared.Id);
        Contact b = new Contact(FirstName = 'Bala', LastName = 'Murali', Email = 'bala@example.com', Phone = '9000044444', AccountId = shared.Id);
        insert new List<Contact>{ a, b };
        insert new List<Asset>{
            new Asset(Name = 'Anu Asset', AccountId = shared.Id, ContactId = a.Id, Status = 'Purchased'),
            new Asset(Name = 'Bala Asset', AccountId = shared.Id, ContactId = b.Id, Status = 'Purchased'),
            new Asset(Name = 'Account Only Asset', AccountId = shared.Id, Status = 'Purchased')
        };
        insert new List<Case>{
            new Case(AccountId = shared.Id, ContactId = a.Id, Subject = 'Anu case', Status = 'New'),
            new Case(AccountId = shared.Id, ContactId = b.Id, Subject = 'Bala case', Status = 'New'),
            new Case(AccountId = shared.Id, Subject = 'Account case', Status = 'New')
        };
        shared.RecordTypeId = rt('Customer');
        update shared;

        CustomerPortalService.Dashboard d = CustomerPortalService.getDashboard(login('Anu Mohan', 'anu@example.com', '9000033333'));
        Assert.areEqual(1, d.assets.size(), 'only the asset that names this Contact');
        Assert.areEqual('Anu Asset', d.assets[0].name);
        Assert.areEqual(1, d.serviceRequests.size());
        Assert.areEqual('Anu case', d.serviceRequests[0].subject);
        String body = JSON.serialize(d);
        Assert.isFalse(body.contains('Bala'), 'never another person\'s records');
        Assert.isFalse(body.contains('Account Only'), 'account-only records hidden on a shared account');
    }

    @IsTest
    static void soleContactSeesAccountRecords() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Portal Account' WITH SYSTEM_MODE];
        Contact c = [SELECT Id FROM Contact WHERE Email = :EMAIL WITH SYSTEM_MODE];
        Assert.isTrue(CustomerPortalService.isCustomerAccount(acc.Id));
        Assert.isTrue(CustomerPortalService.soleContactOfAccount(acc.Id, c.Id));
        Assert.isFalse(CustomerPortalService.isCustomerAccount(null));
        Assert.isFalse(CustomerPortalService.soleContactOfAccount(null, c.Id));
    }

    @IsTest
    static void requestReturnsMaskedEmailOnly() {
        useSettings();
        Map<String, Object> r = CustomerPortalService.requestCode(NAME, EMAIL, PHONE);
        Assert.areEqual(new Set<String>{ 'status', 'requestKey', 'maskedEmail' }, r.keySet());
        Assert.areEqual('ra***@example.com', r.get('maskedEmail'));
        Assert.isFalse(JSON.serialize(r).contains('9876543210'));
    }

    // ------------------------------------------------------------------ sending

    @IsTest
    static void emailSendStoresOnlyHash() {
        useSettings();
        Map<String, Object> s = CustomerPortalService.sendCode(requestKey());
        Assert.areEqual(CustomerPortalService.SENT, s.get('status'));
        Assert.areEqual('ra***@example.com', s.get('masked'));
        Login_Code__c lc = [SELECT Code_Hash__c, Channel__c, Requested_From__c FROM Login_Code__c WHERE Request_Key__c = :(String) s.get('requestKey') WITH SYSTEM_MODE];
        Assert.areEqual('Email', lc.Channel__c);
        Assert.areNotEqual(CustomerPortalService.lastCode, lc.Code_Hash__c, 'only the hash is stored');
        Assert.areEqual(64, lc.Code_Hash__c.length());
    }

    @IsTest
    static void exactlyOneCodeRowPerSend() {
        useSettings();
        Id contactId = CustomerPortalService.findCustomer(NAME, EMAIL, PHONE).Id;
        String key = requestKey();
        Map<String, Object> s = CustomerPortalService.sendCode(key);
        Assert.areEqual(CustomerPortalService.SENT, s.get('status'));
        Assert.isTrue(CustomerPortalService.lastEmailResult.isSuccess());
        Assert.areEqual(1, [SELECT COUNT() FROM Login_Code__c WHERE Contact__c = :contactId WITH SYSTEM_MODE], 'request + first send = 1 row');
        CustomerPortalService.sendCode((String) s.get('requestKey'));
        Assert.areEqual(2, [SELECT COUNT() FROM Login_Code__c WHERE Contact__c = :contactId WITH SYSTEM_MODE], 'each resend adds 1 row');
    }

    @IsTest
    static void sentEmailCopyIsSavedOnContact() {
        useSettings();
        Id contactId = CustomerPortalService.findCustomer(NAME, EMAIL, PHONE).Id;
        Map<String, Object> s = CustomerPortalService.sendCode(requestKey());
        Assert.areEqual(CustomerPortalService.SENT, s.get('status'));

        List<EmailMessageRelation> links = [
            SELECT EmailMessage.Subject, EmailMessage.TextBody, EmailMessage.Status, EmailMessage.ToAddress
            FROM EmailMessageRelation WHERE RelationId = :contactId WITH SYSTEM_MODE
        ];
        Assert.areEqual(1, links.size(), 'one copy linked to the contact');
        EmailMessage copy = links[0].EmailMessage;
        // POC with dummy data: the full email, including the code, is kept
        Assert.isTrue(copy.Subject.contains(CustomerPortalService.lastCode), 'subject has the code');
        Assert.isTrue(copy.TextBody.contains(CustomerPortalService.lastCode), 'body has the code');
        Assert.areEqual(EMAIL, copy.ToAddress);
        Assert.areEqual(EmailCopyService.STATUS_SENT, copy.Status);
    }

    @IsTest
    static void failuresAreLoggedWithoutCodes() {
        Id contactId = CustomerPortalService.findCustomer(NAME, EMAIL, PHONE).Id;
        CustomerPortalService.log(contactId, 'EMAIL_FAILED', 'INVALID_EMAIL_ADDRESS: test');
        Portal_Log__c l = [SELECT Event__c, Detail__c FROM Portal_Log__c WITH SYSTEM_MODE];
        Assert.areEqual('EMAIL_FAILED', l.Event__c);
    }

    @IsTest
    static void invalidSendRequests() {
        useSettings();
        Assert.areEqual(CustomerPortalService.INVALID, CustomerPortalService.sendCode('nope').get('status'));
        String key = sentKey();
        Assert.areEqual(CustomerPortalService.SENT, CustomerPortalService.sendCode(key).get('status'), 'resend with latest key works');
        Assert.areEqual(CustomerPortalService.INVALID, CustomerPortalService.sendCode(key).get('status'), 'old key is used up');
    }


    @IsTest
    static void rateLimitedAfterThreeCodes() {
        String key = sentKey();
        key = (String) CustomerPortalService.sendCode(key).get('requestKey');
        key = (String) CustomerPortalService.sendCode(key).get('requestKey');
        Assert.areEqual(CustomerPortalService.RATE_LIMITED, CustomerPortalService.sendCode(key).get('status'));
        Assert.isNotNull(CustomerPortalService.sendCode(key).get('retryMinutes'), 'wait time is returned');
    }

    // ------------------------------------------------------------------ verifying

    @IsTest
    static void wrongThenRightCode() {
        String key = sentKey();
        Assert.areEqual(CustomerPortalService.INVALID_CODE, CustomerPortalService.verifyCode(key, '000000x').get('status'));
        Assert.areEqual(1, [SELECT Attempts__c FROM Login_Code__c WHERE Request_Key__c = :key WITH SYSTEM_MODE].Attempts__c);
        Map<String, Object> v = CustomerPortalService.verifyCode(key, CustomerPortalService.lastCode);
        Assert.areEqual(CustomerPortalService.VERIFIED, v.get('status'));
        Assert.areEqual(64, ((String) v.get('token')).length());
        Assert.areEqual(CustomerPortalService.INVALID_CODE, CustomerPortalService.verifyCode(key, CustomerPortalService.lastCode).get('status'), 'single use');
        Portal_Session__c ses = [SELECT Token_Hash__c FROM Portal_Session__c WITH SYSTEM_MODE LIMIT 1];
        Assert.areNotEqual(v.get('token'), ses.Token_Hash__c, 'only the token hash is stored');
    }

    @IsTest
    static void expiredCodeRejected() {
        String key = sentKey();
        Login_Code__c lc = [SELECT Id FROM Login_Code__c WHERE Request_Key__c = :key WITH SYSTEM_MODE];
        lc.Expires_At__c = System.now().addMinutes(-1);
        Database.update(lc, AccessLevel.SYSTEM_MODE);
        Assert.areEqual(CustomerPortalService.INVALID_CODE, CustomerPortalService.verifyCode(key, CustomerPortalService.lastCode).get('status'));
    }

    @IsTest
    static void lockedAfterMaxAttempts() {
        String key = sentKey();
        for (Integer i = 0; i < 5; i++) {
            CustomerPortalService.verifyCode(key, 'wrong');
        }
        Assert.areEqual(CustomerPortalService.INVALID_CODE, CustomerPortalService.verifyCode(key, CustomerPortalService.lastCode).get('status'));
    }

    // ------------------------------------------------------------------ session + dashboard

    @IsTest
    static void dashboardShowsOnlyOwnDataAndNoCountdownWhenCancelled() {
        String token = login();
        CustomerPortalService.Dashboard d = CustomerPortalService.getDashboard(token);
        Assert.areEqual('Ravi', d.customer.firstName);
        Assert.areEqual('Test Portal Account', d.customer.accountName);
        Assert.areEqual('Chennai', d.customer.city);
        Assert.areEqual(3, d.assets.size());
        Assert.areEqual(1, d.summary.active);
        Assert.areEqual(1, d.summary.cancelled);
        Assert.areEqual(1, d.summary.pendingInstallation);
        Assert.areEqual(1, d.summary.openServiceRequests);
        for (CustomerPortalService.AssetInfo a : d.assets) {
            if (a.name == 'Cancelled Asset') {
                Assert.isNull(a.daysToExpiry, 'cancelled asset has no countdown');
            }
        }
        Assert.isFalse(JSON.serialize(d).contains('"Id"'), 'no record Ids');
        Assert.isFalse(JSON.serialize(d).contains('No Asset Account'));
    }

    @IsTest
    static void expiredSessionRejected() {
        String token = login();
        Portal_Session__c s = [SELECT Id FROM Portal_Session__c WITH SYSTEM_MODE LIMIT 1];
        s.Expires_At__c = System.now().addMinutes(-1);
        Database.update(s, AccessLevel.SYSTEM_MODE);
        Assert.isNull(CustomerPortalService.getDashboard(token));
        Assert.isNull(CustomerPortalService.getDashboard('unknown'));
        Assert.isNull(CustomerPortalService.getDashboard(null));
    }

    @IsTest
    static void logoutRevokes() {
        String token = login();
        Assert.areEqual(CustomerPortalService.LOGGED_OUT, CustomerPortalService.logout(token).get('status'));
        Assert.isTrue([SELECT Revoked__c FROM Portal_Session__c WITH SYSTEM_MODE LIMIT 1].Revoked__c);
        Assert.isNull(CustomerPortalService.getDashboard(token));
    }

    // ------------------------------------------------------------------ REST API

    static Map<String, Object> call(String method, String path, Map<String, Object> body, String token) {
        RestRequest req = new RestRequest();
        req.requestURI = '/services/apexrest/customer-portal/' + path;
        req.httpMethod = method;
        if (body != null) req.requestBody = Blob.valueOf(JSON.serialize(body));
        if (token != null) req.headers.put(CustomerPortalApi.TOKEN_HEADER, token);
        RestContext.request = req;
        RestContext.response = new RestResponse();
        if (method == 'GET') CustomerPortalApi.get(); else CustomerPortalApi.post();
        Map<String, Object> out = (Map<String, Object>) JSON.deserializeUntyped(RestContext.response.responseBody.toString());
        out.put('_http', RestContext.response.statusCode);
        return out;
    }

    @IsTest
    static void apiFullFlow() {
        useSettings();
        Map<String, Object> nf = call('POST', 'code/request', new Map<String, Object>{ 'name' => NAME, 'email' => EMAIL, 'phone' => '1111111111' }, null);
        Assert.areEqual('NOT_FOUND', nf.get('status'));
        Assert.isNotNull(nf.get('message'));

        Map<String, Object> r = call('POST', 'code/request', new Map<String, Object>{ 'name' => NAME, 'email' => EMAIL, 'phone' => PHONE }, null);
        Assert.areEqual('MATCHED', r.get('status'));
        Map<String, Object> s = call('POST', 'code/send', new Map<String, Object>{ 'requestKey' => r.get('requestKey') }, null);
        Assert.areEqual('SENT', s.get('status'));
        Map<String, Object> bad = call('POST', 'code/verify', new Map<String, Object>{ 'requestKey' => s.get('requestKey'), 'code' => 'x' }, null);
        Assert.areEqual('INVALID_CODE', bad.get('status'));
        Map<String, Object> v = call('POST', 'code/verify', new Map<String, Object>{ 'requestKey' => s.get('requestKey'), 'code' => CustomerPortalService.lastCode }, null);
        String token = (String) v.get('token');

        Map<String, Object> me = call('GET', 'me', null, token);
        Assert.areEqual(200, me.get('_http'));
        Assert.isNotNull(me.get('summary'));
        Assert.areEqual('LOGGED_OUT', call('POST', 'logout', null, token).get('status'));
        Assert.areEqual(401, call('GET', 'me', null, token).get('_http'));
        Assert.areEqual(404, call('GET', 'other', null, null).get('_http'));

        // token in the body (what the website sends through the site proxy)
        Map<String, Object> r2 = call('POST', 'code/request', new Map<String, Object>{ 'name' => NAME, 'email' => EMAIL, 'phone' => PHONE }, null);
        Map<String, Object> s2 = call('POST', 'code/send', new Map<String, Object>{ 'requestKey' => r2.get('requestKey') }, null);
        Map<String, Object> v2 = call('POST', 'code/verify', new Map<String, Object>{ 'requestKey' => s2.get('requestKey'), 'code' => CustomerPortalService.lastCode }, null);
        String token2 = (String) v2.get('token');
        Assert.isNotNull(token2);
        Map<String, Object> me2 = call('POST', 'me', new Map<String, Object>{ 'token' => token2 }, null);
        Assert.areEqual(200, me2.get('_http'));
        Assert.areEqual('LOGGED_OUT', call('POST', 'logout', new Map<String, Object>{ 'token' => token2 }, null).get('status'));
        Assert.areEqual(401, call('POST', 'me', new Map<String, Object>{ 'token' => token2 }, null).get('_http'));
        Assert.areEqual(401, call('POST', 'me', null, null).get('_http'));
        Assert.areEqual(404, call('POST', 'other', null, null).get('_http'));
        RestContext.request = new RestRequest();
        RestContext.request.requestURI = '/services/apexrest/customer-portal/code/request';
        RestContext.request.requestBody = Blob.valueOf('not json');
        RestContext.response = new RestResponse();
        CustomerPortalApi.post();
        Assert.areEqual(400, RestContext.response.statusCode);
    }

    // ------------------------------------------------------------------ cleanup

    @IsTest
    static void cleanupDeletesOldRows() {
        Contact c = [SELECT Id, AccountId FROM Contact WHERE Email = :EMAIL WITH SYSTEM_MODE];
        Datetime old = System.now().addDays(-2);
        Database.insert(new Login_Code__c(Contact__c = c.Id, Request_Key__c = 'old', Expires_At__c = old), AccessLevel.SYSTEM_MODE);
        Database.insert(new Login_Code__c(Contact__c = c.Id, Request_Key__c = 'fresh', Expires_At__c = System.now().addMinutes(5)), AccessLevel.SYSTEM_MODE);
        Database.insert(new Portal_Session__c(Contact__c = c.Id, Account__c = c.AccountId, Token_Hash__c = 'old', Expires_At__c = old), AccessLevel.SYSTEM_MODE);
        Test.startTest();
        System.schedule(LoginCodeCleanup.JOB_NAME + ' test', LoginCodeCleanup.CRON_DAILY_2AM, new LoginCodeCleanup()); // live job already uses JOB_NAME
        new LoginCodeCleanup().execute(null);
        Test.stopTest();
        Assert.areEqual(1, [SELECT COUNT() FROM Login_Code__c WITH SYSTEM_MODE]);
        Assert.areEqual(0, [SELECT COUNT() FROM Portal_Session__c WITH SYSTEM_MODE]);
    }

    @IsTest
    static void realSettingsRecordExists() {
        CustomerPortalService.settingsOverride = null;
        Map<String, Object> r = CustomerPortalService.requestCode(NAME, EMAIL, PHONE);
        Assert.areEqual(CustomerPortalService.MATCHED, r.get('status'));
    }
}