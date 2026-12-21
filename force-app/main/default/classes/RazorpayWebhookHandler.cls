@RestResource(urlMapping='/razorpay/webhook/*')
global without sharing class RazorpayWebhookHandler {

    @HttpPost
    global static void handleWebhook() {

        RestRequest req = RestContext.request;
        RestResponse res = RestContext.response;

        try {

            // STEP 1: Read webhook payload
            if (req.requestBody == null) {
                res.statusCode = 400;
                res.responseBody = Blob.valueOf('Empty payload');
                return;
            }

            String payload = req.requestBody.toString();

            // STEP 2: Retrieve Razorpay signature
            String signature;

            for (String headerName : req.headers.keySet()) {
                if (headerName.equalsIgnoreCase(
                    'X-Razorpay-Signature'
                )) {
                    signature = req.headers.get(headerName);
                    break;
                }
            }

            if (String.isBlank(signature)) {
                res.statusCode = 400;
                res.responseBody =
                    Blob.valueOf('Missing signature');
                return;
            }

            System.debug('Razorpay signature received');

            // STEP 3: Retrieve webhook secret from AWS
            HttpRequest awsReq = new HttpRequest();

            awsReq.setEndpoint(
                'callout:AWS_Secrets_Manager_NC/'
            );

            awsReq.setMethod('POST');

            awsReq.setHeader(
                'Content-Type',
                'application/x-amz-json-1.1'
            );

            awsReq.setHeader(
                'X-Amz-Target',
                'secretsmanager.GetSecretValue'
            );

            awsReq.setBody(JSON.serialize(
                new Map<String, String>{
                    'SecretId' =>
                    'arn:aws:secretsmanager:REGION:ACCOUNT_ID:secret:SECRET_NAME'
                }
            ));

            HttpResponse awsRes = new Http().send(awsReq);

            System.debug(
                'AWS response status: ' +
                awsRes.getStatusCode()
            );

            if (awsRes.getStatusCode() != 200) {
                res.statusCode = 500;
                res.responseBody =
                    Blob.valueOf('Secret retrieval failed');
                return;
            }

            // STEP 4: Read secret from AWS response
            Map<String, Object> awsData =
                (Map<String, Object>) JSON.deserializeUntyped(
                    awsRes.getBody()
                );

            String secretJson =
                (String) awsData.get('SecretString');

            if (String.isBlank(secretJson)) {
                res.statusCode = 500;
                res.responseBody =
                    Blob.valueOf('AWS secret is empty');
                return;
            }

            Map<String, Object> secretData =
                (Map<String, Object>) JSON.deserializeUntyped(
                    secretJson
                );

            String webhookSecret =
                (String) secretData.get('webhook_secret');

            if (String.isBlank(webhookSecret)) {
                res.statusCode = 500;
                res.responseBody =
                    Blob.valueOf('Webhook secret not found');
                return;
            }

            // STEP 5: Verify Razorpay signature
            Blob mac = Crypto.generateMac(
                'HmacSHA256',
                Blob.valueOf(payload),
                Blob.valueOf(webhookSecret)
            );

            String expectedSignature =
                EncodingUtil.convertToHex(mac);

            if (
                expectedSignature.toLowerCase() !=
                signature.toLowerCase()
            ) {
                System.debug(
                    LoggingLevel.ERROR,
                    'Signature verification failed'
                );

                res.statusCode = 400;
                res.responseBody =
                    Blob.valueOf('Invalid signature');
                return;
            }

            System.debug(
                'Razorpay signature verified successfully'
            );

            // STEP 6: Parse webhook event
            Map<String, Object> eventData =
                (Map<String, Object>) JSON.deserializeUntyped(
                    payload
                );

            String eventName =
                (String) eventData.get('event');

            System.debug('Webhook event: ' + eventName);

            Map<String, Object> payloadData =
                (Map<String, Object>) eventData.get('payload');

            if (payloadData == null) {
                res.statusCode = 200;
                res.responseBody =
                    Blob.valueOf('No payload found');
                return;
            }

            // STEP 7: Extract payment link and payment details
            Map<String, Object> linkWrapper =
                (Map<String, Object>)
                payloadData.get('payment_link');

            Map<String, Object> paymentWrapper =
                (Map<String, Object>)
                payloadData.get('payment');

            Map<String, Object> linkEntity =
                linkWrapper == null ? null :
                (Map<String, Object>)
                linkWrapper.get('entity');

            Map<String, Object> paymentEntity =
                paymentWrapper == null ? null :
                (Map<String, Object>)
                paymentWrapper.get('entity');

            String linkId =
                linkEntity == null ? null :
                (String) linkEntity.get('id');

            String paymentId =
                paymentEntity == null ? null :
                (String) paymentEntity.get('id');

            // Extract payment method
            String paymentMethod =
                paymentEntity == null ? null :
                (String) paymentEntity.get('method');

            System.debug(
                'Razorpay payment method: ' + paymentMethod
            );

            if (String.isBlank(linkId)) {
                res.statusCode = 200;
                res.responseBody =
                    Blob.valueOf('Payment link ID not found');
                return;
            }

            // STEP 8: Find Salesforce payment record
            List<Payment_Details__c> records = [
                SELECT Id,
                       Payment_Status__c,
                       Razorpay_Payment_ID__c,
                       Payment_Date__c,
                       Payment_Method__c
                FROM Payment_Details__c
                WHERE Razorpay_Link_ID__c = :linkId
                WITH SYSTEM_MODE
                LIMIT 1
            ];

            if (records.isEmpty()) {
                System.debug(
                    'No Salesforce payment record found'
                );

                res.statusCode = 200;
                res.responseBody =
                    Blob.valueOf('Payment record not found');
                return;
            }

            Payment_Details__c paymentRecord = records[0];

            // STEP 8b: Ignore events that would move a payment backwards
            // (Razorpay retries webhooks, and the expiry backup may already have run).
            // A paid payment never changes; an expired/cancelled payment can only become Paid.
            String currentStatus = paymentRecord.Payment_Status__c;
            Boolean isPaidEvent = eventName == 'payment_link.paid';
            if (currentStatus == 'Paid' ||
                (!isPaidEvent &&
                 (currentStatus == 'Expired' || currentStatus == 'Cancelled'))) {
                res.statusCode = 200;
                res.responseBody =
                    Blob.valueOf('Payment already in final status: ' + currentStatus);
                return;
            }

            // STEP 9: Update payment details
            if (eventName == 'payment_link.paid') {

                paymentRecord.Payment_Status__c = 'Paid';

                paymentRecord.Razorpay_Payment_ID__c =
                    paymentId;

                paymentRecord.Payment_Date__c =
                    System.now();

                // Save payment method automatically
                if (String.isNotBlank(paymentMethod)) {
                    paymentRecord.Payment_Method__c =
                        paymentMethod.toUpperCase();
                }

            } else if (
                eventName == 'payment_link.expired'
            ) {

                paymentRecord.Payment_Status__c = 'Expired';

            } else if (
                eventName == 'payment_link.cancelled'
            ) {

                paymentRecord.Payment_Status__c = 'Cancelled';

            } else {

                res.statusCode = 200;
                res.responseBody =
                    Blob.valueOf('Event ignored');
                return;
            }

            // STEP 10: Save Salesforce record in System Mode
            Database.update(
                paymentRecord,
                AccessLevel.SYSTEM_MODE
            );

            System.debug(
                'Payment record updated successfully: ' +
                paymentRecord.Id
            );

            res.statusCode = 200;
            res.responseBody =
                Blob.valueOf('Webhook processed');

        } catch (Exception e) {

            System.debug(
                LoggingLevel.ERROR,
                'Razorpay webhook error: ' +
                e.getMessage()
            );

            System.debug(
                LoggingLevel.ERROR,
                'Error line: ' + e.getLineNumber()
            );

            res.statusCode = 500;
            res.responseBody =
                Blob.valueOf('Webhook processing failed');
        }
    }
}