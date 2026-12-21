@IsTest
private class SensoraPaymentLifecycleTest {

    private class RazorpayMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(200);
            res.setHeader('Content-Type', 'application/json');
            res.setBody('{"id":"plink_test123","short_url":"https://rzp.io/test"}');
            return res;
        }
    }

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'Lifecycle Test Account', Phone = '9876543210');
        insert acc;
        Contact con = new Contact(FirstName = 'Asha', LastName = 'Kumar', Email = 'asha.test@example.com',
            MobilePhone = '9876543210', AccountId = acc.Id);
        insert con;
        String openStage = [SELECT ApiName FROM OpportunityStage WHERE IsActive = true AND IsClosed = false
            ORDER BY SortOrder LIMIT 1].ApiName;
        Opportunity opp = new Opportunity(Name = 'Lifecycle Opp', AccountId = acc.Id,
            StageName = openStage, CloseDate = Date.today().addDays(10));
        insert opp;

        Product2 prod = new Product2(Name = 'Test Sensor', ProductCode = 'TST-LC-1', IsActive = true);
        prod.put('Validity_Months__c', 12);
        insert prod;
        Id stdPb = Test.getStandardPricebookId();
        PricebookEntry pbe = new PricebookEntry(Pricebook2Id = stdPb, Product2Id = prod.Id,
            UnitPrice = 1000, IsActive = true);
        insert pbe;

        Order ord = new Order(AccountId = acc.Id, OpportunityId = opp.Id, BillToContactId = con.Id,
            Status = 'Draft', EffectiveDate = Date.today(), Pricebook2Id = stdPb,
            ShippingStreet = '1 Test Street', ShippingCity = 'Chennai', ShippingState = 'Tamil Nadu',
            ShippingPostalCode = '600001', ShippingCountry = 'India');
        insert ord;
        insert new OrderItem(OrderId = ord.Id, PricebookEntryId = pbe.Id, Quantity = 1, UnitPrice = 1000);
    }

    private static Order getOrder() {
        return [SELECT Id, Status, OpportunityId, AccountId, TotalAmount FROM Order LIMIT 1];
    }

    private static List<SensoraPaymentLifecycle.Result> runAction(Id recordId, String action) {
        SensoraPaymentLifecycle.Request req = new SensoraPaymentLifecycle.Request();
        req.recordId = recordId;
        req.action = action;
        return SensoraPaymentLifecycle.run(new List<SensoraPaymentLifecycle.Request>{ req });
    }

    private static Payment_Details__c openLink(Order ord, Datetime expiry) {
        Payment_Details__c p = new Payment_Details__c(Account__c = ord.AccountId, Order__c = ord.Id,
            Amount__c = 1000, Customer_Name__c = 'Asha Kumar', Email__c = 'asha.test@example.com',
            Payment_Status__c = 'Link Generated', Payment_Link__c = 'https://rzp.io/x' + Crypto.getRandomInteger(),
            Razorpay_Link_ID__c = 'plink_' + Crypto.getRandomInteger(), Link_Expiry_Date__c = expiry,
            Payment_Link_Email_Sent__c = true);
        insert p;
        return p;
    }

    @IsTest
    static void buttonCreatesPendingPayment() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Test.startTest();
        List<SensoraPaymentLifecycle.Result> res = runAction(ord.Id, 'CREATE_LINK');
        Test.stopTest();
        System.assertEquals(true, res[0].success, res[0].message);
        Payment_Details__c p = [SELECT Amount__c, Email__c, Customer_Name__c FROM Payment_Details__c WHERE Order__c = :ord.Id];
        System.assertEquals(1000, p.Amount__c);
        System.assertEquals('asha.test@example.com', p.Email__c);
        System.assertEquals('Asha Kumar', p.Customer_Name__c);
    }

    @IsTest
    static void buttonBlockedWhileLinkOpen() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        openLink(ord, System.now().addMinutes(10));
        List<SensoraPaymentLifecycle.Result> res = runAction(ord.Id, 'CREATE_LINK');
        System.assertEquals(false, res[0].success);
        System.assert(res[0].message.contains('active payment link'), res[0].message);
    }

    @IsTest
    static void apexSetsFifteenMinuteExpiry() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = new Payment_Details__c(Account__c = ord.AccountId, Order__c = ord.Id,
            Amount__c = 1000, Customer_Name__c = 'Asha Kumar', Email__c = 'asha.test@example.com',
            Payment_Status__c = 'Failed');
        insert p;
        Datetime before = System.now();
        Test.startTest();
        System.enqueueJob(new RazorpayPaymentLinkService.PaymentLinkQueueable(new Set<Id>{ p.Id }));
        Test.stopTest();
        p = [SELECT Payment_Status__c, Link_Expiry_Date__c, Razorpay_Link_ID__c FROM Payment_Details__c WHERE Id = :p.Id];
        System.assertEquals('plink_test123', p.Razorpay_Link_ID__c);
        System.assertNotEquals(null, p.Link_Expiry_Date__c);
        System.assert(p.Link_Expiry_Date__c >= before.addMinutes(14), 'Expiry should be about 15 minutes ahead');
        System.assert(p.Link_Expiry_Date__c <= System.now().addMinutes(16), 'Expiry should be about 15 minutes ahead');
    }

    private class RazorpayErrorMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(400);
            res.setBody('{"error":{"description":"bad request"}}');
            return res;
        }
    }

    @IsTest
    static void apexRecordsRazorpayFailure() {
        Test.setMock(HttpCalloutMock.class, new RazorpayErrorMock());
        Order ord = getOrder();
        Payment_Details__c p = new Payment_Details__c(Account__c = ord.AccountId, Order__c = ord.Id,
            Amount__c = 1000, Customer_Name__c = 'Asha Kumar', Email__c = 'asha.test@example.com',
            Payment_Status__c = 'Failed');
        insert p;
        Test.startTest();
        RazorpayPaymentLinkService.Request r = new RazorpayPaymentLinkService.Request();
        r.paymentDetailId = p.Id;
        RazorpayPaymentLinkService.generatePaymentLink(new List<RazorpayPaymentLinkService.Request>{ r });
        Test.stopTest();
        p = [SELECT Payment_Status__c, Payment_Failure_Reason__c FROM Payment_Details__c WHERE Id = :p.Id];
        System.assertEquals('Failed', p.Payment_Status__c);
        System.assertEquals('Razorpay could not generate the payment link: bad request.', p.Payment_Failure_Reason__c);
    }

    @IsTest
    static void expiryCheckMarksExpiredAndCountsAttempt() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = openLink(ord, System.now().addMinutes(-3));
        Test.startTest();
        runAction(p.Id, 'EXPIRY_CHECK');
        Test.stopTest();
        System.assertEquals('Expired', [SELECT Payment_Status__c FROM Payment_Details__c WHERE Id = :p.Id].Payment_Status__c);
        Order o = getOrder();
        System.assertEquals(1, [SELECT COUNT() FROM Payment_Details__c WHERE Order__c = :ord.Id]);
        System.assertEquals('Draft', o.Status);
        System.assertEquals(1, [SELECT COUNT() FROM Task WHERE WhatId = :ord.Id AND Subject LIKE 'Payment link attempt 1 of 3%']);
    }

    @IsTest
    static void thirdExpiryCancelsOrderAndClosesOpportunity() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Test.startTest();
        for (Integer i = 0; i < 3; i++) {
            Payment_Details__c p = openLink(ord, System.now().addMinutes(5));
            update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Expired');
        }
        Test.stopTest();
        Order o = [SELECT Status, CnclReason FROM Order WHERE Id = :ord.Id];
        System.assertEquals('Cancelled', o.Status);
        System.assertEquals(3, [SELECT COUNT() FROM Payment_Details__c WHERE Order__c = :ord.Id]);
        System.assertEquals('Payment Not Received', o.CnclReason);
        Opportunity opp = [SELECT StageName, Loss_Reason__c FROM Opportunity WHERE Id = :ord.OpportunityId];
        System.assertEquals('Closed Lost', opp.StageName);
        System.assertEquals('No Response', opp.Loss_Reason__c);
        Task t = [SELECT ActivityDate FROM Task WHERE WhatId = :ord.Id AND Subject LIKE 'Bring back customer%'];
        System.assertEquals(Date.today().addDays(15), t.ActivityDate);

        List<SensoraPaymentLifecycle.Result> res = runAction(ord.Id, 'CREATE_LINK');
        System.assertEquals(false, res[0].success);

        // cancelled order is locked
        Boolean blocked = false;
        try {
            update new Order(Id = ord.Id, Description = 'edit');
        } catch (DmlException e) {
            blocked = true;
        }
        System.assert(blocked, 'Cancelled order should be locked');
    }

    @IsTest
    static void paidActivatesOrder() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = openLink(ord, System.now().addMinutes(10));
        Test.startTest();
        update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Paid', Payment_Date__c = System.now());
        Test.stopTest();
        Order o = getOrder();
        Integer failTasks = [SELECT COUNT() FROM Task WHERE WhatId = :ord.Id AND Subject LIKE '%could not be activated%'];
        System.assert(o.Status == 'Activated' || failTasks == 1,
            'Order should be activated, or the rep should get a task explaining why not');
    }

    @IsTest
    static void returnCheckClosesAccount() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Test.setCreatedDate(ord.OpportunityId, System.now().addDays(-30));
        Test.setCreatedDate(ord.Id, System.now().addDays(-30));
        for (Integer i = 0; i < 3; i++) {
            Payment_Details__c p = openLink(ord, System.now().addMinutes(5));
            update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Cancelled');
        }
        Test.startTest();
        runAction(ord.Id, 'RETURN_CHECK');
        Test.stopTest();
        Account acc = [SELECT Status__c, Closed_Reason__c, Closed_Date__c FROM Account WHERE Id = :ord.AccountId];
        System.assertEquals('Inactive', acc.Status__c);
        System.assertEquals('Payment Not Received', acc.Closed_Reason__c);
        System.assertEquals(Date.today(), acc.Closed_Date__c);
    }

    @IsTest
    static void returnCheckKeepsAccountIfCustomerCameBack() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        for (Integer i = 0; i < 3; i++) {
            Payment_Details__c p = openLink(ord, System.now().addMinutes(5));
            update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Expired');
        }
        // the opportunity in setup was created "today", so it counts as the customer coming back
        Test.startTest();
        runAction(ord.Id, 'RETURN_CHECK');
        Test.stopTest();
        Account acc = [SELECT Status__c FROM Account WHERE Id = :ord.AccountId];
        System.assertNotEquals('Inactive', acc.Status__c);
    }

    @IsTest
    static void manualCancelIsBlocked() {
        Order ord = getOrder();
        Boolean blocked = false;
        try {
            update new Order(Id = ord.Id, Status = 'Cancelled');
        } catch (DmlException e) {
            blocked = e.getMessage().contains('cannot be cancelled manually');
        }
        System.assert(blocked, 'Users must not be able to cancel an order by hand');
    }

    @IsTest
    static void sweepSchedulesAndExpires() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = openLink(ord, System.now().addMinutes(-5));
        Test.startTest();
        SensoraPaymentExpirySweep.scheduleEvery15Minutes();
        new SensoraPaymentExpirySweep().execute(null);
        Test.stopTest();
        System.assertEquals('Expired', [SELECT Payment_Status__c FROM Payment_Details__c WHERE Id = :p.Id].Payment_Status__c);
        System.assertEquals(4, [SELECT COUNT() FROM CronTrigger WHERE CronJobDetail.Name LIKE 'Sensora Payment Expiry Sweep%']);
    }

    @IsTest
    static void failedLinkUsesAnAttemptAndNotifiesRep() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = new Payment_Details__c(Account__c = ord.AccountId, Order__c = ord.Id,
            Amount__c = 1000, Email__c = 'asha.test@example.com', Payment_Status__c = 'Link Generated',
            Payment_Link__c = 'https://rzp.io/f', Razorpay_Link_ID__c = 'plink_f', Payment_Link_Email_Sent__c = true);
        insert p;
        update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Failed',
            Payment_Failure_Reason__c = 'Razorpay could not generate the payment link: test.');
        System.assertEquals(1, [SELECT COUNT() FROM Task WHERE WhatId = :ord.Id AND Subject LIKE 'Payment link attempt 1 of 3 could not be generated%']);
        System.assertEquals('Draft', getOrder().Status);
    }

    @IsTest
    static void paidPaymentCannotChange() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Payment_Details__c p = openLink(ord, System.now().addMinutes(10));
        update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Paid');
        Boolean blocked = false;
        try {
            update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Expired');
        } catch (DmlException e) {
            blocked = true;
        }
        System.assert(blocked, 'A paid payment must not change status');
        List<SensoraPaymentLifecycle.Result> res = runAction(ord.Id, 'CREATE_LINK');
        System.assertEquals(false, res[0].success);
    }

    @IsTest
    static void threeFailedLinksCancelOrder() {
        Test.setMock(HttpCalloutMock.class, new RazorpayMock());
        Order ord = getOrder();
        Test.startTest();
        for (Integer i = 0; i < 3; i++) {
            Payment_Details__c p = new Payment_Details__c(Account__c = ord.AccountId, Order__c = ord.Id,
                Amount__c = 1000, Email__c = 'asha.test@example.com', Payment_Status__c = 'Link Generated',
                Payment_Link__c = 'https://rzp.io/f' + i, Razorpay_Link_ID__c = 'plink_f' + i, Payment_Link_Email_Sent__c = true);
            insert p;
            update new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Failed');
        }
        Test.stopTest();
        System.assertEquals('Cancelled', getOrder().Status);
        List<SensoraPaymentLifecycle.Result> res = runAction(ord.Id, 'CREATE_LINK');
        System.assertEquals(false, res[0].success);
    }
}