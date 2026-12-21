/** Data for the Sensora internal Sales Home workspace. */
public with sharing class SensoraSalesHomeController {
    private static final Integer MAX_ACCOUNTS = 8;
    private static final Integer MAX_CONTACTS = 12;
    private static final Integer MAX_ORDERS = 8;
    private static final Integer MAX_ASSETS = 8;
    private static final List<String> FEATURED_PRODUCT_CODES = new List<String>{
        'CS100', 'DS100', 'GL100', 'MS100', 'PS300', 'TS200'
    };

    /** Search customer Accounts by Account name or an associated Contact email. */
    @AuraEnabled(cacheable=true)
    public static List<AccountOption> searchCustomerAccounts(String searchTerm) {
        List<AccountOption> results = new List<AccountOption>();
        if (String.isBlank(searchTerm) || searchTerm.trim().length() < 2) {
            return results;
        }

        String term = searchTerm.trim().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_');
        String pattern = term + '%';
        Map<Id, AccountOption> optionsByAccount = new Map<Id, AccountOption>();
        List<Id> resultOrder = new List<Id>();

        for (Account a : [
            SELECT Id, Name, Phone, Industry, RecordType.Name
            FROM Account
            WHERE RecordType.DeveloperName = 'Customer' AND Name LIKE :pattern
            WITH USER_MODE
            ORDER BY Name
            LIMIT :MAX_ACCOUNTS
        ]) {
            AccountOption option = makeAccountOption(a);
            optionsByAccount.put(a.Id, option);
            resultOrder.add(a.Id);
        }

        for (Contact c : [
            SELECT Id, Name, Email, AccountId, Account.Name, Account.Phone, Account.Industry, Account.RecordType.Name
            FROM Contact
            WHERE Account.RecordType.DeveloperName = 'Customer' AND Email LIKE :pattern
            WITH USER_MODE
            ORDER BY Account.Name, Name
            LIMIT :MAX_ACCOUNTS
        ]) {
            if (!optionsByAccount.containsKey(c.AccountId)) {
                AccountOption option = new AccountOption();
                option.accountId = c.AccountId;
                option.accountName = c.Account.Name;
                option.accountPhone = c.Account.Phone;
                option.industry = c.Account.Industry;
                option.recordTypeName = c.Account.RecordType.Name;
                optionsByAccount.put(c.AccountId, option);
                resultOrder.add(c.AccountId);
            }
            AccountOption matched = optionsByAccount.get(c.AccountId);
            if (String.isBlank(matched.contactName)) {
                matched.contactName = c.Name;
                matched.contactEmail = c.Email;
            }
        }

        for (Id accountId : resultOrder) {
            results.add(optionsByAccount.get(accountId));
        }
        return results;
    }

    /** Returns the account profile plus contacts, activated orders and registered sensors. */
    @AuraEnabled(cacheable=true)
    public static AccountPurchaseSummary getAccountSummary(Id accountId) {
        if (accountId == null) {
            throw new AuraHandledException('Select an account first.');
        }

        List<Account> accounts = [
            SELECT Id, Name, RecordType.Name, Type, Phone, Website, Industry,
                   BillingStreet, BillingCity, BillingState, BillingPostalCode, BillingCountry,
                   AnnualRevenue, NumberOfEmployees, Owner.Name, Description,
                   Status__c, Proposed_Territory__c, GST_Number__c, Closed_Reason__c, Closed_Date__c
            FROM Account
            WHERE Id = :accountId AND RecordType.DeveloperName = 'Customer'
            WITH USER_MODE
            LIMIT 1
        ];
        if (accounts.isEmpty()) {
            throw new AuraHandledException('This account is unavailable.');
        }

        Account a = accounts[0];
        AccountPurchaseSummary summary = new AccountPurchaseSummary();
        summary.accountId = a.Id;
        summary.name = a.Name;
        summary.recordTypeName = a.RecordType.Name;
        summary.type = a.Type;
        summary.phone = a.Phone;
        summary.website = a.Website;
        summary.industry = a.Industry;
        summary.billingStreet = a.BillingStreet;
        summary.billingCity = a.BillingCity;
        summary.billingState = a.BillingState;
        summary.billingPostalCode = a.BillingPostalCode;
        summary.billingCountry = a.BillingCountry;
        summary.annualRevenue = a.AnnualRevenue;
        summary.numberOfEmployees = a.NumberOfEmployees;
        summary.ownerName = a.Owner?.Name;
        summary.description = a.Description;
        summary.accountStatus = a.Status__c;
        summary.territory = a.Proposed_Territory__c;
        summary.gstNumber = a.GST_Number__c;
        summary.closedReason = a.Closed_Reason__c;
        summary.closedDate = a.Closed_Date__c;
        summary.contacts = new List<AccountContactSummary>();
        summary.confirmedOrders = new List<PurchaseSummary>();
        summary.sensors = new List<SensorSummary>();

        for (Contact c : [
            SELECT Id, Name, Email, Phone, MobilePhone, Title, Department
            FROM Contact
            WHERE AccountId = :a.Id
            WITH USER_MODE
            ORDER BY Name
            LIMIT :MAX_CONTACTS
        ]) {
            AccountContactSummary contactSummary = new AccountContactSummary();
            contactSummary.contactId = c.Id;
            contactSummary.name = c.Name;
            contactSummary.email = c.Email;
            contactSummary.phone = c.Phone;
            contactSummary.mobilePhone = c.MobilePhone;
            contactSummary.title = c.Title;
            contactSummary.department = c.Department;
            summary.contacts.add(contactSummary);
        }

        for (Order orderRecord : [
            SELECT Id, OrderNumber, Status, EffectiveDate, TotalAmount
            FROM Order
            WHERE AccountId = :a.Id AND Status = 'Activated'
            WITH USER_MODE
            ORDER BY EffectiveDate DESC NULLS LAST
            LIMIT :MAX_ORDERS
        ]) {
            PurchaseSummary purchase = new PurchaseSummary();
            purchase.orderId = orderRecord.Id;
            purchase.orderNumber = orderRecord.OrderNumber;
            purchase.status = orderRecord.Status;
            purchase.purchaseDate = orderRecord.EffectiveDate;
            purchase.totalAmount = orderRecord.TotalAmount;
            summary.confirmedOrders.add(purchase);
        }

        for (Asset assetRecord : [
            SELECT Id, Name, Product2.Name, Product2.ProductCode, Status, PurchaseDate
            FROM Asset
            WHERE AccountId = :a.Id OR Contact.AccountId = :a.Id
            WITH USER_MODE
            ORDER BY PurchaseDate DESC NULLS LAST
            LIMIT :MAX_ASSETS
        ]) {
            SensorSummary sensor = new SensorSummary();
            sensor.assetId = assetRecord.Id;
            sensor.name = assetRecord.Name;
            sensor.productName = assetRecord.Product2?.Name;
            sensor.productCode = assetRecord.Product2?.ProductCode;
            sensor.status = assetRecord.Status;
            sensor.purchaseDate = assetRecord.PurchaseDate;
            summary.sensors.add(sensor);
        }
        return summary;
    }

    /** The rotating spotlight uses real active catalog products with matching product illustrations. */
    @AuraEnabled(cacheable=true)
    public static List<SpotlightProduct> getSpotlightProducts() {
        Map<String, Product2> productsByCode = new Map<String, Product2>();
        for (Product2 p : [
            SELECT Id, Name, ProductCode, Family
            FROM Product2
            WHERE ProductCode IN :FEATURED_PRODUCT_CODES AND IsActive = true
            WITH USER_MODE
        ]) {
            productsByCode.put(p.ProductCode, p);
        }

        List<SpotlightProduct> products = new List<SpotlightProduct>();
        for (String code : FEATURED_PRODUCT_CODES) {
            if (!productsByCode.containsKey(code)) {
                continue;
            }
            Product2 p = productsByCode.get(code);
            SpotlightProduct item = new SpotlightProduct();
            item.productId = p.Id;
            item.name = p.Name;
            item.productCode = p.ProductCode;
            item.family = p.Family;
            products.add(item);
        }
        return products;
    }

    private static AccountOption makeAccountOption(Account a) {
        AccountOption option = new AccountOption();
        option.accountId = a.Id;
        option.accountName = a.Name;
        option.accountPhone = a.Phone;
        option.industry = a.Industry;
        option.recordTypeName = a.RecordType.Name;
        return option;
    }

    public class AccountOption {
        @AuraEnabled public Id accountId { get; set; }
        @AuraEnabled public String accountName { get; set; }
        @AuraEnabled public String accountPhone { get; set; }
        @AuraEnabled public String industry { get; set; }
        @AuraEnabled public String recordTypeName { get; set; }
        @AuraEnabled public String contactName { get; set; }
        @AuraEnabled public String contactEmail { get; set; }
    }

    public class AccountPurchaseSummary {
        @AuraEnabled public Id accountId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String recordTypeName { get; set; }
        @AuraEnabled public String type { get; set; }
        @AuraEnabled public String phone { get; set; }
        @AuraEnabled public String website { get; set; }
        @AuraEnabled public String industry { get; set; }
        @AuraEnabled public String billingStreet { get; set; }
        @AuraEnabled public String billingCity { get; set; }
        @AuraEnabled public String billingState { get; set; }
        @AuraEnabled public String billingPostalCode { get; set; }
        @AuraEnabled public String billingCountry { get; set; }
        @AuraEnabled public Decimal annualRevenue { get; set; }
        @AuraEnabled public Integer numberOfEmployees { get; set; }
        @AuraEnabled public String ownerName { get; set; }
        @AuraEnabled public String description { get; set; }
        @AuraEnabled public String accountStatus { get; set; }
        @AuraEnabled public String territory { get; set; }
        @AuraEnabled public String gstNumber { get; set; }
        @AuraEnabled public String closedReason { get; set; }
        @AuraEnabled public Date closedDate { get; set; }
        @AuraEnabled public List<AccountContactSummary> contacts { get; set; }
        @AuraEnabled public List<PurchaseSummary> confirmedOrders { get; set; }
        @AuraEnabled public List<SensorSummary> sensors { get; set; }
    }

    public class AccountContactSummary {
        @AuraEnabled public Id contactId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String email { get; set; }
        @AuraEnabled public String phone { get; set; }
        @AuraEnabled public String mobilePhone { get; set; }
        @AuraEnabled public String title { get; set; }
        @AuraEnabled public String department { get; set; }
    }

    public class PurchaseSummary {
        @AuraEnabled public Id orderId { get; set; }
        @AuraEnabled public String orderNumber { get; set; }
        @AuraEnabled public String status { get; set; }
        @AuraEnabled public Date purchaseDate { get; set; }
        @AuraEnabled public Decimal totalAmount { get; set; }
    }

    public class SensorSummary {
        @AuraEnabled public Id assetId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String productName { get; set; }
        @AuraEnabled public String productCode { get; set; }
        @AuraEnabled public String status { get; set; }
        @AuraEnabled public Date purchaseDate { get; set; }
    }

    public class SpotlightProduct {
        @AuraEnabled public Id productId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String productCode { get; set; }
        @AuraEnabled public String family { get; set; }
    }
}