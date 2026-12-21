/**
 * Server side of the authenticated customer portal (LWC: customerPortal).
 *
 * Security model
 *  - The customer is identified ONLY from the running user: User.ContactId -> Contact.AccountId.
 *    No Account, Contact or Asset Id sent by the browser is trusted for scoping.
 *  - Every query is filtered by that server-derived AccountId (see ScopedData).
 *  - Object and field access is enforced with Security.stripInaccessible against the running
 *    user's profile + permission sets, so a field the customer may not read is never returned.
 *  - ScopedData runs without sharing because the external (Partner Community) license cannot use
 *    sharing sets; record visibility is therefore enforced by the Account filter, which is
 *    derived from the running user and never from request input.
 */
public with sharing class CustomerPortalController {

    @TestVisible static final Integer EXPIRING_WINDOW_DAYS = 30;
    static final Integer MAX_ROWS = 500;
    static final Integer ACTIVITY_ITEMS = 8;
    static final Set<String> ACTIVE_ASSET_STATUSES = new Set<String>{ 'Installed', 'Renewed' };
    static final Set<String> ENDED_ASSET_STATUSES = new Set<String>{ 'Expired', 'Cancelled' };
    static final String SERVICE_CASE_RECORD_TYPE = 'Service';
    static final String CASE_ORIGIN = 'Web';
    private static final ScopedData SCOPED = new ScopedData();

    // ------------------------------------------------------------------ public API

    /** Everything the portal needs in one round trip. Sections the user cannot access come back empty and are listed in `unavailable`. */
    @AuraEnabled
    public static PortalData getPortalData() {
        Ctx ctx = resolveContext();
        PortalData data = new PortalData();

        data.customer = loadCustomer(ctx, data);
        data.assets = loadAssets(ctx, data);
        data.orders = loadOrders(ctx, data);
        data.cases = loadCases(ctx, data);
        data.categories = caseCategories();
        data.dashboard = buildDashboard(data);
        return data;
    }

    /**
     * Creates a service Case for one of the customer's own Assets.
     * Only assetId, category, subject and description come from the browser; the asset is re-verified
     * against the customer's Account, and Account/Contact/Asset/Record Type/Origin are set on the server.
     */
    @AuraEnabled
    public static ServiceRequestResult createServiceRequest(String assetId, String category, String subject, String description) {
        Ctx ctx = resolveContext();

        String cleanSubject = String.isBlank(subject) ? '' : subject.trim();
        String cleanDescription = String.isBlank(description) ? '' : description.trim();
        if (cleanSubject.length() == 0) throw portalError('Please enter a subject for your request.');
        if (cleanSubject.length() > 255) throw portalError('Subject must be 255 characters or fewer.');
        if (cleanDescription.length() == 0) throw portalError('Please describe the problem.');
        if (cleanDescription.length() > 32000) throw portalError('Description is too long.');

        Set<String> allowedCategories = new Set<String>();
        for (Option o : caseCategories()) allowedCategories.add(o.value);
        if (String.isBlank(category) || !allowedCategories.contains(category)) {
            throw portalError('Please choose a valid issue category.');
        }

        Id verifiedAssetId = parseAssetId(assetId);
        Asset owned = verifiedAssetId == null ? null : SCOPED.ownedAsset(verifiedAssetId, ctx.accountId);
        if (owned == null) {
            // Same message whether the Id is malformed, unknown, or belongs to another customer.
            throw portalError('The selected sensor is not registered to your account.');
        }

        // Fields the customer types: must be creatable by the running user (FLS), otherwise refuse.
        Case userInput = new Case(Subject = cleanSubject, Description = cleanDescription, Type = category);
        Case permitted;
        try {
            permitted = (Case) Security.stripInaccessible(AccessType.CREATABLE, new List<Case>{ userInput }).getRecords()[0];
        } catch (NoAccessException e) {
            throw portalError('Your portal access does not allow creating service requests. Please contact support.');
        }
        if (!permitted.getPopulatedFieldsAsMap().keySet().containsAll(new Set<String>{ 'Subject', 'Description', 'Type' })) {
            throw portalError('Your portal access does not allow creating service requests. Please contact support.');
        }

        // Fresh record: typed values (FLS-checked above) + relationship/routing fields set only from server-verified values.
        Case request = new Case(
            Subject = cleanSubject,
            Description = cleanDescription,
            Type = category,
            AccountId = ctx.accountId,
            ContactId = ctx.contactId,
            AssetId = owned.Id,
            Origin = CASE_ORIGIN
        );
        Schema.RecordTypeInfo rt = Schema.SObjectType.Case.getRecordTypeInfosByDeveloperName().get(SERVICE_CASE_RECORD_TYPE);
        if (rt != null && rt.isActive()) request.RecordTypeId = rt.getRecordTypeId();

        Database.DMLOptions options = new Database.DMLOptions();
        options.assignmentRuleHeader.useDefaultRule = true; // existing active Case assignment rule does the routing
        request.setOptions(options);

        try {
            SCOPED.insertCase(request);
        } catch (DmlException e) {
            throw portalError('We could not submit your request: ' + e.getDmlMessage(0));
        }

        ServiceRequestResult result = new ServiceRequestResult();
        result.caseId = request.Id;
        result.caseNumber = SCOPED.caseNumber(request.Id, ctx.accountId);
        return result;
    }

    // ------------------------------------------------------------------ context

    private class Ctx {
        public Id contactId;
        public Id accountId;
    }

    private static Ctx resolveContext() {
        User u = SCOPED.currentUser(UserInfo.getUserId());
        if (u == null || u.ContactId == null || u.Contact.AccountId == null) {
            throw portalError('Your login is not linked to a customer account. Please contact Sensora support.');
        }
        Ctx ctx = new Ctx();
        ctx.contactId = u.ContactId;
        ctx.accountId = u.Contact.AccountId;
        return ctx;
    }

    // ------------------------------------------------------------------ loaders

    private static CustomerInfo loadCustomer(Ctx ctx, PortalData data) {
        CustomerInfo info = new CustomerInfo();
        try {
            List<SObject> contacts = readable(SCOPED.contact(ctx.contactId, ctx.accountId));
            if (!contacts.isEmpty()) {
                SObject c = contacts[0];
                info.firstName = (String) val(c, 'FirstName');
                info.lastName = (String) val(c, 'LastName');
                info.contactName = String.join(new List<String>{ nz(info.firstName), nz(info.lastName) }, ' ').trim();
                info.title = (String) val(c, 'Title');
                info.email = (String) val(c, 'Email');
                info.phone = (String) val(c, 'Phone');
                info.mobile = (String) val(c, 'MobilePhone');
                info.mailingAddress = joinAddress(c, 'Mailing');
            }
        } catch (NoAccessException e) {
            data.unavailable.add('contact');
        }
        try {
            List<SObject> accounts = readable(SCOPED.account(ctx.accountId));
            if (!accounts.isEmpty()) {
                SObject a = accounts[0];
                info.accountName = (String) val(a, 'Name');
                info.accountType = (String) val(a, 'Type');
                info.accountPhone = (String) val(a, 'Phone');
                info.accountStatus = (String) val(a, 'Status__c');
                info.gstNumber = (String) val(a, 'GST_Number__c');
                info.billingAddress = joinAddress(a, 'Billing');
            }
        } catch (NoAccessException e) {
            data.unavailable.add('account');
        }
        return info;
    }

    private static List<AssetInfo> loadAssets(Ctx ctx, PortalData data) {
        List<AssetInfo> out = new List<AssetInfo>();
        try {
            for (SObject a : readable(SCOPED.assets(ctx.accountId, MAX_ROWS))) out.add(toAssetInfo(a));
        } catch (NoAccessException e) {
            data.unavailable.add('assets');
        }
        return out;
    }

    private static List<OrderInfo> loadOrders(Ctx ctx, PortalData data) {
        List<OrderInfo> out = new List<OrderInfo>();
        Map<Id, OrderInfo> byId = new Map<Id, OrderInfo>();
        try {
            for (SObject o : readable(SCOPED.orders(ctx.accountId, MAX_ROWS))) {
                OrderInfo info = new OrderInfo();
                info.id = o.Id;
                info.orderNumber = (String) val(o, 'OrderNumber');
                info.orderDate = (Date) val(o, 'EffectiveDate');
                info.status = (String) val(o, 'Status');
                info.type = (String) val(o, 'Type');
                info.totalAmount = (Decimal) val(o, 'TotalAmount');
                info.paymentStatus = (String) val(o, 'Payment_Status__c');
                info.currencyCode = (String) val(o, 'CurrencyIsoCode');
                out.add(info);
                byId.put(o.Id, info);
            }
        } catch (NoAccessException e) {
            data.unavailable.add('orders');
            return out;
        }
        if (byId.isEmpty()) return out;
        try {
            for (SObject li : readable(SCOPED.orderItems(byId.keySet(), ctx.accountId))) {
                OrderInfo parent = byId.get((Id) val(li, 'OrderId'));
                if (parent == null) continue;
                OrderLine line = new OrderLine();
                SObject product = rel(li, 'Product2');
                line.productName = (String) val(product, 'Name');
                line.productCode = (String) val(product, 'ProductCode');
                line.quantity = (Decimal) val(li, 'Quantity');
                line.unitPrice = (Decimal) val(li, 'UnitPrice');
                line.totalPrice = (Decimal) val(li, 'TotalPrice');
                parent.lines.add(line);
            }
        } catch (NoAccessException e) {
            data.unavailable.add('orderLines');
        }
        return out;
    }

    private static List<CaseInfo> loadCases(Ctx ctx, PortalData data) {
        List<CaseInfo> out = new List<CaseInfo>();
        Map<Id, CaseInfo> byId = new Map<Id, CaseInfo>();
        try {
            for (SObject c : readable(SCOPED.cases(ctx.accountId, MAX_ROWS))) {
                CaseInfo info = new CaseInfo();
                info.id = c.Id;
                info.caseNumber = (String) val(c, 'CaseNumber');
                info.subject = (String) val(c, 'Subject');
                info.category = (String) val(c, 'Type');
                info.status = (String) val(c, 'Status');
                info.priority = (String) val(c, 'Priority');
                info.isClosed = (Boolean) val(c, 'IsClosed') == true;
                info.createdDate = (Datetime) val(c, 'CreatedDate');
                info.lastModifiedDate = (Datetime) val(c, 'LastModifiedDate');
                SObject a = rel(c, 'Asset');
                info.assetName = (String) val(a, 'Name');
                info.serialNumber = (String) val(a, 'SerialNumber');
                info.productName = (String) val(rel(a, 'Product2'), 'Name');
                out.add(info);
                byId.put(c.Id, info);
            }
        } catch (NoAccessException e) {
            data.unavailable.add('cases');
            return out;
        }
        if (byId.isEmpty()) return out;
        try {
            // Latest Work Order per Case (ordered newest first) = the field visit status shown to the customer.
            for (SObject w : readable(SCOPED.workOrders(byId.keySet(), ctx.accountId))) {
                CaseInfo parent = byId.get((Id) val(w, 'CaseId'));
                if (parent == null || parent.workOrderNumber != null) continue;
                parent.workOrderNumber = (String) val(w, 'WorkOrderNumber');
                parent.workOrderStatus = (String) val(w, 'Status');
            }
        } catch (NoAccessException e) {
            data.unavailable.add('workOrders');
        }
        return out;
    }

    private static DashboardInfo buildDashboard(PortalData data) {
        DashboardInfo d = new DashboardInfo();
        Date today = Date.today();
        Date horizon = today.addDays(EXPIRING_WINDOW_DAYS);
        List<ActivityItem> activity = new List<ActivityItem>();

        d.totalAssets = data.assets.size();
        for (AssetInfo a : data.assets) {
            if (ACTIVE_ASSET_STATUSES.contains(a.status)) d.activeAssets++;
            if (a.expiryDate != null && !ENDED_ASSET_STATUSES.contains(a.status)
                    && a.expiryDate >= today && a.expiryDate <= horizon) {
                d.expiringSoon++;
            }
            if (a.installDate != null) {
                activity.add(new ActivityItem('asset', 'Sensor installed', label(a.productName, a.serialNumber), a.installDate, 'assets'));
            }
        }
        for (OrderInfo o : data.orders) {
            if (o.orderDate != null) {
                activity.add(new ActivityItem('order', 'Order ' + nz(o.orderNumber), nz(o.status), o.orderDate, 'orders'));
            }
        }
        for (CaseInfo c : data.cases) {
            if (!c.isClosed) d.openCases++;
            if (c.createdDate != null) {
                activity.add(new ActivityItem('case', 'Service request ' + nz(c.caseNumber),
                        nz(c.subject) + ' · ' + nz(c.status), c.lastModifiedDate != null ? c.lastModifiedDate.date() : c.createdDate.date(), 'service'));
            }
        }
        activity.sort();
        for (Integer i = 0; i < Math.min(ACTIVITY_ITEMS, activity.size()); i++) d.activity.add(activity[i]);
        return d;
    }

    // ------------------------------------------------------------------ helpers

    private static AssetInfo toAssetInfo(SObject a) {
        AssetInfo info = new AssetInfo();
        info.id = a.Id;
        info.name = (String) val(a, 'Name');
        info.serialNumber = (String) val(a, 'SerialNumber');
        SObject product = rel(a, 'Product2');
        info.productName = (String) val(product, 'Name');
        info.productDescription = (String) val(product, 'Description');
        info.productCode = (String) val(a, 'ProductCode');
        info.productFamily = (String) val(product, 'Family');
        info.status = (String) val(a, 'Status');
        info.installDate = (Date) val(a, 'InstallDate');
        info.purchaseDate = (Date) val(a, 'PurchaseDate');
        info.expiryDate = (Date) val(a, 'UsageEndDate');
        info.daysToExpiry = (Decimal) val(a, 'Days_to_Expiry__c');
        info.warrantyStatus = (String) val(a, 'Warranty_Status__c');
        info.description = (String) val(a, 'Description');
        return info;
    }

    /** Case.Type values (active) are the issue categories. */
    @TestVisible
    private static List<Option> caseCategories() {
        List<Option> out = new List<Option>();
        for (Schema.PicklistEntry e : Case.Type.getDescribe().getPicklistValues()) {
            if (e.isActive()) out.add(new Option(e.getLabel(), e.getValue()));
        }
        return out;
    }

    private static Id parseAssetId(String raw) {
        if (String.isBlank(raw)) return null;
        try {
            Id parsed = Id.valueOf(raw.trim());
            return parsed.getSobjectType() == Asset.SObjectType ? parsed : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Removes fields the running user cannot read; throws NoAccessException if the object itself is not readable. */
    private static List<SObject> readable(List<SObject> records) {
        return Security.stripInaccessible(AccessType.READABLE, records).getRecords();
    }

    /** Field value that tolerates stripped (inaccessible) fields and null parents. */
    private static Object val(SObject s, String field) {
        return s == null ? null : s.getPopulatedFieldsAsMap().get(field);
    }

    private static SObject rel(SObject s, String relationship) {
        Object v = val(s, relationship);
        return v instanceof SObject ? (SObject) v : null;
    }

    private static String joinAddress(SObject s, String prefix) {
        List<String> parts = new List<String>();
        for (String f : new List<String>{ 'Street', 'City', 'State', 'PostalCode', 'Country' }) {
            String v = (String) val(s, prefix + f);
            if (String.isNotBlank(v)) parts.add(v);
        }
        return parts.isEmpty() ? null : String.join(parts, ', ');
    }

    private static String label(String a, String b) {
        if (String.isBlank(a)) return nz(b);
        if (String.isBlank(b)) return a;
        return a + ' · ' + b;
    }

    private static String nz(String s) {
        return s == null ? '' : s;
    }

    private static AuraHandledException portalError(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }

    // ------------------------------------------------------------------ data access (account-scoped)

    /**
     * All reads/writes for the portal. Runs without sharing (Partner Community licenses cannot use
     * sharing sets), so EVERY query here must filter by the server-derived accountId.
     */
    private without sharing class ScopedData {
        public User currentUser(Id userId) {
            List<User> users = [SELECT Id, ContactId, Contact.AccountId FROM User WHERE Id = :userId WITH SYSTEM_MODE LIMIT 1];
            return users.isEmpty() ? null : users[0];
        }
        public List<Contact> contact(Id contactId, Id accountId) {
            return [
                SELECT Id, FirstName, LastName, Title, Email, Phone, MobilePhone,
                       MailingStreet, MailingCity, MailingState, MailingPostalCode, MailingCountry
                FROM Contact WHERE Id = :contactId AND AccountId = :accountId WITH SYSTEM_MODE LIMIT 1
            ];
        }
        public List<Account> account(Id accountId) {
            return [
                SELECT Id, Name, Type, Phone, Status__c, GST_Number__c,
                       BillingStreet, BillingCity, BillingState, BillingPostalCode, BillingCountry
                FROM Account WHERE Id = :accountId WITH SYSTEM_MODE LIMIT 1
            ];
        }
        public List<Asset> assets(Id accountId, Integer maxRows) {
            return [
                SELECT Id, Name, SerialNumber, ProductCode, Status, InstallDate, PurchaseDate,
                       UsageEndDate, Days_to_Expiry__c, Warranty_Status__c, Description,
                       Product2.Name, Product2.Description, Product2.Family
                FROM Asset WHERE AccountId = :accountId
                WITH SYSTEM_MODE ORDER BY UsageEndDate ASC NULLS LAST, Name ASC LIMIT :maxRows
            ];
        }
        public Asset ownedAsset(Id assetId, Id accountId) {
            List<Asset> rows = [SELECT Id FROM Asset WHERE Id = :assetId AND AccountId = :accountId WITH SYSTEM_MODE LIMIT 1];
            return rows.isEmpty() ? null : rows[0];
        }
        public List<Order> orders(Id accountId, Integer maxRows) {
            return [
                SELECT Id, OrderNumber, EffectiveDate, Status, Type, TotalAmount, Payment_Status__c, CurrencyIsoCode
                FROM Order WHERE AccountId = :accountId
                WITH SYSTEM_MODE ORDER BY EffectiveDate DESC, OrderNumber DESC LIMIT :maxRows
            ];
        }
        public List<OrderItem> orderItems(Set<Id> orderIds, Id accountId) {
            return [
                SELECT Id, OrderId, Quantity, UnitPrice, TotalPrice, Product2.Name, Product2.ProductCode
                FROM OrderItem WHERE OrderId IN :orderIds AND Order.AccountId = :accountId
                WITH SYSTEM_MODE ORDER BY OrderId, OrderItemNumber
            ];
        }
        public List<Case> cases(Id accountId, Integer maxRows) {
            return [
                SELECT Id, CaseNumber, Subject, Type, Status, Priority, IsClosed, CreatedDate, LastModifiedDate,
                       Asset.Name, Asset.SerialNumber, Asset.Product2.Name
                FROM Case WHERE AccountId = :accountId
                WITH SYSTEM_MODE ORDER BY CreatedDate DESC LIMIT :maxRows
            ];
        }
        public List<WorkOrder> workOrders(Set<Id> caseIds, Id accountId) {
            return [
                SELECT Id, CaseId, WorkOrderNumber, Status
                FROM WorkOrder WHERE CaseId IN :caseIds AND Case.AccountId = :accountId
                WITH SYSTEM_MODE ORDER BY CreatedDate DESC
            ];
        }
        public void insertCase(Case c) {
            insert as system c;
        }
        public String caseNumber(Id caseId, Id accountId) {
            List<Case> rows = [SELECT CaseNumber FROM Case WHERE Id = :caseId AND AccountId = :accountId WITH SYSTEM_MODE LIMIT 1];
            return rows.isEmpty() ? null : rows[0].CaseNumber;
        }
    }

    // ------------------------------------------------------------------ DTOs

    public class PortalData {
        @AuraEnabled public CustomerInfo customer;
        @AuraEnabled public DashboardInfo dashboard;
        @AuraEnabled public List<AssetInfo> assets = new List<AssetInfo>();
        @AuraEnabled public List<OrderInfo> orders = new List<OrderInfo>();
        @AuraEnabled public List<CaseInfo> cases = new List<CaseInfo>();
        @AuraEnabled public List<Option> categories = new List<Option>();
        @AuraEnabled public List<String> unavailable = new List<String>();
        @AuraEnabled public Integer expiringWindowDays = EXPIRING_WINDOW_DAYS;
    }

    public class CustomerInfo {
        @AuraEnabled public String contactName;
        @AuraEnabled public String firstName;
        @AuraEnabled public String lastName;
        @AuraEnabled public String title;
        @AuraEnabled public String email;
        @AuraEnabled public String phone;
        @AuraEnabled public String mobile;
        @AuraEnabled public String mailingAddress;
        @AuraEnabled public String accountName;
        @AuraEnabled public String accountType;
        @AuraEnabled public String accountPhone;
        @AuraEnabled public String accountStatus;
        @AuraEnabled public String gstNumber;
        @AuraEnabled public String billingAddress;
    }

    public class DashboardInfo {
        @AuraEnabled public Integer totalAssets = 0;
        @AuraEnabled public Integer activeAssets = 0;
        @AuraEnabled public Integer expiringSoon = 0;
        @AuraEnabled public Integer openCases = 0;
        @AuraEnabled public List<ActivityItem> activity = new List<ActivityItem>();
    }

    public class ActivityItem implements Comparable {
        @AuraEnabled public String kind;
        @AuraEnabled public String title;
        @AuraEnabled public String detail;
        @AuraEnabled public Date occurredOn;
        @AuraEnabled public String section;
        public ActivityItem(String kind, String title, String detail, Date occurredOn, String section) {
            this.kind = kind;
            this.title = title;
            this.detail = detail;
            this.occurredOn = occurredOn;
            this.section = section;
        }
        public Integer compareTo(Object other) {
            Date mine = occurredOn;
            Date theirs = ((ActivityItem) other).occurredOn;
            if (mine == theirs) return 0;
            return mine > theirs ? -1 : 1; // newest first
        }
    }

    public class AssetInfo {
        @AuraEnabled public Id id;
        @AuraEnabled public String name;
        @AuraEnabled public String serialNumber;
        @AuraEnabled public String productName;
        @AuraEnabled public String productDescription;
        @AuraEnabled public String productCode;
        @AuraEnabled public String productFamily;
        @AuraEnabled public String status;
        @AuraEnabled public Date installDate;
        @AuraEnabled public Date purchaseDate;
        @AuraEnabled public Date expiryDate;
        @AuraEnabled public Decimal daysToExpiry;
        @AuraEnabled public String warrantyStatus;
        @AuraEnabled public String description;
    }

    public class OrderInfo {
        @AuraEnabled public Id id;
        @AuraEnabled public String orderNumber;
        @AuraEnabled public Date orderDate;
        @AuraEnabled public String status;
        @AuraEnabled public String type;
        @AuraEnabled public Decimal totalAmount;
        @AuraEnabled public String paymentStatus;
        @AuraEnabled public String currencyCode;
        @AuraEnabled public List<OrderLine> lines = new List<OrderLine>();
    }

    public class OrderLine {
        @AuraEnabled public String productName;
        @AuraEnabled public String productCode;
        @AuraEnabled public Decimal quantity;
        @AuraEnabled public Decimal unitPrice;
        @AuraEnabled public Decimal totalPrice;
    }

    public class CaseInfo {
        @AuraEnabled public Id id;
        @AuraEnabled public String caseNumber;
        @AuraEnabled public String subject;
        @AuraEnabled public String category;
        @AuraEnabled public String status;
        @AuraEnabled public String priority;
        @AuraEnabled public Boolean isClosed = false;
        @AuraEnabled public Datetime createdDate;
        @AuraEnabled public Datetime lastModifiedDate;
        @AuraEnabled public String assetName;
        @AuraEnabled public String serialNumber;
        @AuraEnabled public String productName;
        @AuraEnabled public String workOrderNumber;
        @AuraEnabled public String workOrderStatus;
    }

    public class Option {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
        public Option(String label, String value) {
            this.label = label;
            this.value = value;
        }
    }

    public class ServiceRequestResult {
        @AuraEnabled public Id caseId;
        @AuraEnabled public String caseNumber;
    }
}
