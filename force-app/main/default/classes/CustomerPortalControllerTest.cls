@IsTest
private class CustomerPortalControllerTest {

    private static final String PORTAL_EMAIL = 'portal.customer@example.com';

    @TestSetup
    static void setup() {
        // Accounts that own portal users need an owner with a role.
        UserRole role = new UserRole(Name = 'Portal Test Owner Role');
        insert role;
        User owner = buildUser([SELECT Id FROM Profile WHERE Name = 'System Administrator' LIMIT 1].Id, 'owner');
        owner.UserRoleId = role.Id;
        insert owner;

        System.runAs(owner) {
            Account mine = new Account(Name = 'Portal Test Customer A');
            Account other = new Account(Name = 'Portal Test Customer B');
            insert new List<Account>{ mine, other };

            Contact me = new Contact(FirstName = 'Test', LastName = 'Customer', Email = PORTAL_EMAIL, AccountId = mine.Id);
            Contact them = new Contact(FirstName = 'Other', LastName = 'Customer', Email = 'other.customer@example.com', AccountId = other.Id);
            insert new List<Contact>{ me, them };

            mine.IsPartner = true;
            update mine;

            Profile portalProfile = [
                SELECT Id FROM Profile
                WHERE UserLicense.LicenseDefinitionKey IN ('PID_Partner_Community_Login', 'PID_Partner_Community')
                AND Name NOT IN ('Partner Community User', 'Partner Community Login User')
                ORDER BY Name LIMIT 1
            ];
            User portalUser = buildUser(portalProfile.Id, 'portal');
            portalUser.ContactId = me.Id;
            portalUser.Email = PORTAL_EMAIL;
            insert portalUser;

            List<PermissionSet> ps = [SELECT Id FROM PermissionSet WHERE Name = 'Customer_Portal_Access' LIMIT 1];
            if (!ps.isEmpty()) insert new PermissionSetAssignment(AssigneeId = portalUser.Id, PermissionSetId = ps[0].Id);

            Product2 product = new Product2(Name = 'Portal Test Sensor', ProductCode = 'PTS100', Family = 'Temperature', Validity_Months__c = 12, IsActive = true);
            insert product;
            PricebookEntry pbe = new PricebookEntry(
                Pricebook2Id = Test.getStandardPricebookId(), Product2Id = product.Id, UnitPrice = 1000, IsActive = true
            );
            insert pbe;

            Asset myAsset = new Asset(
                Name = 'PTS100-0001', SerialNumber = 'PTS100-0001', AccountId = mine.Id, ContactId = me.Id,
                Product2Id = product.Id, Status = 'Installed',
                InstallDate = Date.today().addDays(-340), UsageEndDate = Date.today().addDays(10)
            );
            Asset theirAsset = new Asset(
                Name = 'PTS100-0002', SerialNumber = 'PTS100-0002', AccountId = other.Id, ContactId = them.Id,
                Product2Id = product.Id, Status = 'Installed',
                InstallDate = Date.today().addDays(-10), UsageEndDate = Date.today().addDays(355)
            );
            insert new List<Asset>{ myAsset, theirAsset };

            Order myOrder = new Order(AccountId = mine.Id, EffectiveDate = Date.today().addDays(-345), Status = 'Draft', Pricebook2Id = Test.getStandardPricebookId());
            Order theirOrder = new Order(AccountId = other.Id, EffectiveDate = Date.today(), Status = 'Draft', Pricebook2Id = Test.getStandardPricebookId());
            insert new List<Order>{ myOrder, theirOrder };
            insert new OrderItem(OrderId = myOrder.Id, PricebookEntryId = pbe.Id, Quantity = 2, UnitPrice = 1000);
        }
    }

    private static User buildUser(Id profileId, String tag) {
        String unique = tag + '.' + String.valueOf(Crypto.getRandomInteger()).replace('-', '') + '@portaltest.example.com';
        return new User(
            Username = unique, Email = tag + '@portaltest.example.com', LastName = 'Portal ' + tag,
            Alias = tag.left(8), ProfileId = profileId, TimeZoneSidKey = 'Asia/Kolkata',
            LocaleSidKey = 'en_IN', EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US'
        );
    }

    private static User portalUser() {
        return [SELECT Id FROM User WHERE Email = :PORTAL_EMAIL AND ContactId != null LIMIT 1];
    }

    private static String validCategory() {
        return CustomerPortalController.caseCategories()[0].value;
    }

    @IsTest
    static void returnsOnlyTheCustomersOwnRecords() {
        CustomerPortalController.PortalData data;
        Test.startTest();
        System.runAs(portalUser()) {
            data = CustomerPortalController.getPortalData();
        }
        Test.stopTest();

        Assert.areEqual('Portal Test Customer A', data.customer.accountName, 'account comes from the user, not the request');
        Assert.areEqual(1, data.assets.size(), 'only the customer\'s own asset');
        Assert.areEqual('PTS100-0001', data.assets[0].serialNumber);
        Assert.areEqual(1, data.orders.size(), 'only the customer\'s own order');
        if (!data.unavailable.contains('orderLines')) Assert.areEqual(1, data.orders[0].lines.size());
        Assert.areEqual(1, data.dashboard.totalAssets);
        Assert.areEqual(1, data.dashboard.activeAssets);
        Assert.areEqual(1, data.dashboard.expiringSoon, 'asset expires within the window');
        Assert.isFalse(data.categories.isEmpty(), 'issue categories come from Case.Type');
    }

    @IsTest
    static void createsCaseLinkedToVerifiedAsset() {
        Asset mine = [SELECT Id, AccountId, ContactId FROM Asset WHERE SerialNumber = 'PTS100-0001'];
        CustomerPortalController.ServiceRequestResult result;
        Test.startTest();
        System.runAs(portalUser()) {
            result = CustomerPortalController.createServiceRequest(mine.Id, validCategory(), 'Sensor offline', 'Reading stopped yesterday.');
        }
        Test.stopTest();

        Case c = [SELECT AccountId, ContactId, AssetId, Origin, Subject FROM Case WHERE Id = :result.caseId];
        Assert.areEqual(mine.AccountId, c.AccountId);
        Assert.areEqual(mine.ContactId, c.ContactId);
        Assert.areEqual(mine.Id, c.AssetId);
        Assert.areEqual('Web', c.Origin);
        Assert.isNotNull(result.caseNumber);
    }

    @IsTest
    static void rejectsAnotherCustomersAsset() {
        Asset theirs = [SELECT Id FROM Asset WHERE SerialNumber = 'PTS100-0002'];
        Boolean blocked = false;
        Test.startTest();
        System.runAs(portalUser()) {
            try {
                CustomerPortalController.createServiceRequest(theirs.Id, validCategory(), 'Not mine', 'Should fail.');
            } catch (AuraHandledException e) {
                blocked = e.getMessage().contains('not registered to your account');
            }
        }
        Test.stopTest();
        Assert.isTrue(blocked, 'asset of another account must be refused');
        Assert.areEqual(0, [SELECT COUNT() FROM Case WHERE Subject = 'Not mine']);
    }

    @IsTest
    static void rejectsInvalidInput() {
        Asset mine = [SELECT Id, AccountId FROM Asset WHERE SerialNumber = 'PTS100-0001'];
        List<List<String>> badInputs = new List<List<String>>{
            new List<String>{ 'not-an-id', validCategory(), 'Subject', 'Body' },
            new List<String>{ mine.Id, 'Not A Category', 'Subject', 'Body' },
            new List<String>{ mine.Id, validCategory(), '  ', 'Body' },
            new List<String>{ mine.Id, validCategory(), 'Subject', '' }
        };
        Integer refused = 0;
        Test.startTest();
        System.runAs(portalUser()) {
            for (List<String> input : badInputs) {
                try {
                    CustomerPortalController.createServiceRequest(input[0], input[1], input[2], input[3]);
                } catch (AuraHandledException e) {
                    refused++;
                }
            }
        }
        Test.stopTest();
        Assert.areEqual(badInputs.size(), refused);
        Assert.areEqual(0, [SELECT COUNT() FROM Case WHERE AccountId = :mine.AccountId]);
    }

    @IsTest
    static void internalUserWithoutContactIsRefused() {
        Boolean refused = false;
        Test.startTest();
        try {
            CustomerPortalController.getPortalData();
        } catch (AuraHandledException e) {
            refused = e.getMessage().contains('not linked to a customer account');
        }
        Test.stopTest();
        Assert.isTrue(refused);
    }
}
