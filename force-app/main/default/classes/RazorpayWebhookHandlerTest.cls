@IsTest
private class RazorpayWebhookHandlerTest {

    private static final String SECRET = 'test_webhook_secret';

    private class AwsSecretMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(200);
            res.setBody(JSON.serialize(new Map<String, Object>{
                'SecretString' => JSON.serialize(new Map<String, Object>{ 'webhook_secret' => SECRET })
            }));
            return res;
        }
    }

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'Webhook Test Account');
        insert acc;
        Contact con = new Contact(LastName = 'Webhook', Email = 'webhook.test@example.com', AccountId = acc.Id);
        insert con;
        Id stdPb = Test.getStandardPricebookId();
        Order ord = new Order(AccountId = acc.Id, BillToContactId = con.Id, Status = 'Draft',
            EffectiveDate = Date.today(), Pricebook2Id = stdPb);
        insert ord;
        insert new Payment_Details__c(Account__c = acc.Id, Order__c = ord.Id, Amount__c = 0,
            Email__c = 'webhook.test@example.com', Payment_Status__c = 'Link Generated',
            Payment_Link__c = 'https://rzp.io/wh', Razorpay_Link_ID__c = 'plink_wh1',
            Link_Expiry_Date__c = System.now().addMinutes(10), Payment_Link_Email_Sent__c = true);
    }

    private static Integer send(String event, Boolean goodSignature) {
        String body = JSON.serialize(new Map<String, Object>{
            'event' => event,
            'payload' => new Map<String, Object>{
                'payment_link' => new Map<String, Object>{
                    'entity' => new Map<String, Object>{ 'id' => 'plink_wh1' } },
                'payment' => new Map<String, Object>{
                    'entity' => new Map<String, Object>{ 'id' => 'pay_wh1', 'method' => 'upi' } }
            }
        });
        String sig = EncodingUtil.convertToHex(Crypto.generateMac('HmacSHA256',
            Blob.valueOf(body), Blob.valueOf(goodSignature ? SECRET : 'wrong')));
        RestRequest req = new RestRequest();
        req.requestURI = '/services/apexrest/razorpay/webhook/';
        req.httpMethod = 'POST';
        req.requestBody = Blob.valueOf(body);
        req.addHeader('X-Razorpay-Signature', sig);
        RestContext.request = req;
        RestContext.response = new RestResponse();
        RazorpayWebhookHandler.handleWebhook();
        return RestContext.response.statusCode;
    }

    private static String status() {
        return [SELECT Payment_Status__c FROM Payment_Details__c WHERE Razorpay_Link_ID__c = 'plink_wh1'].Payment_Status__c;
    }

    private static void setStatus(String s) {
        Payment_Details__c p = [SELECT Id FROM Payment_Details__c WHERE Razorpay_Link_ID__c = 'plink_wh1'];
        update new Payment_Details__c(Id = p.Id, Payment_Status__c = s);
    }

    @IsTest
    static void expiredEvent() {
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(200, send('payment_link.expired', true));
        Test.stopTest();
        System.assertEquals('Expired', status());
    }

    @IsTest
    static void latePaymentAfterExpiryAccepted() {
        setStatus('Expired');
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(200, send('payment_link.paid', true));
        Test.stopTest();
        System.assertEquals('Paid', status());
    }

    @IsTest
    static void repeatedExpiryIgnored() {
        setStatus('Expired');
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(200, send('payment_link.cancelled', true));
        Test.stopTest();
        System.assertEquals('Expired', status());
    }

    @IsTest
    static void paidNeverChanges() {
        setStatus('Paid');
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(200, send('payment_link.expired', true));
        Test.stopTest();
        System.assertEquals('Paid', status());
    }

    @IsTest
    static void cancelledEvent() {
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        send('payment_link.cancelled', true);
        Test.stopTest();
        System.assertEquals('Cancelled', status());
    }

    @IsTest
    static void badSignatureRejected() {
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(400, send('payment_link.paid', false));
        Test.stopTest();
        System.assertEquals('Link Generated', status());
    }

    @IsTest
    static void unknownEventIgnored() {
        Test.setMock(HttpCalloutMock.class, new AwsSecretMock());
        Test.startTest();
        System.assertEquals(200, send('payment_link.partially_paid', true));
        Test.stopTest();
        System.assertEquals('Link Generated', status());
    }
}