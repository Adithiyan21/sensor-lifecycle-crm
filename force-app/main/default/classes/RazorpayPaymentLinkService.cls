public class RazorpayPaymentLinkService {

    // How long a payment link stays valid.
    public static final Integer LINK_VALIDITY_MINUTES = 15;
    // Razorpay rejects an expiry that is not at least 15 minutes ahead when it
    // receives the request, so 30 seconds are added for network delay.
    public static final Integer LINK_BUFFER_SECONDS = 30;

    public class Request {
        @InvocableVariable(required=true)
        public Id paymentDetailId;
    }

    @InvocableMethod(label='Generate Razorpay Payment Link')
    public static void generatePaymentLink(List<Request> requests) {

        Set<Id> paymentIds = new Set<Id>();

        for (Request req : requests) {
            if (req.paymentDetailId != null) {
                paymentIds.add(req.paymentDetailId);
            }
        }

        if (!paymentIds.isEmpty()) {
            System.enqueueJob(new PaymentLinkQueueable(paymentIds));
        }
    }
    // Turns a Razorpay error response into a clear, professional reason.
    public static String describeRazorpayError(HttpResponse res) {
        String detail;
        try {
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
            Map<String, Object> err = (Map<String, Object>) body.get('error');
            if (err != null) {
                detail = (String) err.get('description');
            }
        } catch (Exception ignored) {
            detail = null;
        }
        String reason = 'Razorpay could not generate the payment link';
        if (String.isNotBlank(detail)) {
            reason += ': ' + detail.removeEnd('.') + '.';
        } else {
            reason += ' (error code ' + res.getStatusCode() + '). Please try again or contact the administrator.';
        }
        return reason;
    }


    public class PaymentLinkQueueable
        implements Queueable, Database.AllowsCallouts {

        private Set<Id> paymentIds;

        public PaymentLinkQueueable(Set<Id> paymentIds) {
            this.paymentIds = paymentIds;
        }

        public void execute(QueueableContext context) {

            List<Payment_Details__c> recordsToUpdate =
                new List<Payment_Details__c>();

            List<Payment_Details__c> payments = [
                SELECT Id, Name, Amount__c, CurrencyIsoCode,
                       Customer_Name__c, Email__c, Customer_Phone__c,
                       Payment_Status__c, Payment_Link__c,
                       Razorpay_Link_ID__c, Link_Expiry_Date__c,
                       Payment_Failure_Reason__c
                FROM Payment_Details__c
                WHERE Id IN :paymentIds
            ];

            Http http = new Http();

            for (Payment_Details__c payment : payments) {

                // Prevent creating another link for the same record.
                if (!String.isBlank(payment.Payment_Link__c) ||
                    !String.isBlank(payment.Razorpay_Link_ID__c)) {
                    continue;
                }

                try {
                    if (payment.Amount__c == null ||
                        payment.Amount__c <= 0) {
                        throw new CalloutException(
                            'The payment link could not be generated because the payment amount is zero or missing.'
                        );
                    }

                    if (String.isBlank(payment.Email__c)) {
                        throw new CalloutException(
                            'The payment link could not be generated because the customer email address is missing.'
                        );
                    }

                    if (payment.CurrencyIsoCode != 'INR') {
                        throw new CalloutException(
                            'The payment link could not be generated because only payments in INR are supported.'
                        );
                    }

                    // Razorpay expects INR in paise.
                    Long amountInPaise =
                        (payment.Amount__c * 100).longValue();

                    Map<String, Object> customer =
                        new Map<String, Object>{
                            'name' => payment.Customer_Name__c,
                            'email' => payment.Email__c
                        };

                    if (!String.isBlank(payment.Customer_Phone__c)) {
                        customer.put(
                            'contact',
                            payment.Customer_Phone__c
                        );
                    }

                    Map<String, Object> requestBody =
                        new Map<String, Object>{
                            'amount' => amountInPaise,
                            'currency' => 'INR',
                            'reference_id' => String.valueOf(payment.Id),
                            'description' =>
                                'Sensora payment for ' + payment.Name,
                            'customer' => customer,
                            'notify' => new Map<String, Object>{
                                'email' => false,
                                'sms' => false
                            },
                            'reminder_enable' => false
                        };

                    // Every link expires exactly 15 minutes after it is created
                    // (Razorpay does not accept less than 15 minutes) unless a later
                    // expiry was already set on the record.
                    Datetime minimumExpiry = System.now().addMinutes(LINK_VALIDITY_MINUTES);
                    if (payment.Link_Expiry_Date__c == null ||
                        payment.Link_Expiry_Date__c <= minimumExpiry) {
                        payment.Link_Expiry_Date__c =
                            System.now().addMinutes(LINK_VALIDITY_MINUTES).addSeconds(LINK_BUFFER_SECONDS);
                    }

                    Long expiryTimestamp =
                        payment.Link_Expiry_Date__c.getTime() / 1000;

                    requestBody.put('expire_by', expiryTimestamp);

                    HttpRequest req = new HttpRequest();
                    req.setEndpoint(
                        'callout:razorpayAPI/v1/payment_links'
                    );
                    req.setMethod('POST');
                    req.setHeader(
                        'Content-Type',
                        'application/json'
                    );
                    req.setBody(JSON.serialize(requestBody));
                    req.setTimeout(30000);

                    HttpResponse res = http.send(req);

                    if (res.getStatusCode() == 200 ||
                        res.getStatusCode() == 201) {

                        Map<String, Object> responseData =
                            (Map<String, Object>) JSON.deserializeUntyped(
                                res.getBody()
                            );

                        String linkId =
                            (String) responseData.get('id');

                        String shortUrl =
                            (String) responseData.get('short_url');

                        if (String.isBlank(linkId) ||
                            String.isBlank(shortUrl)) {
                            throw new CalloutException(
                                'Razorpay did not return a valid payment link. Please try again.'
                            );
                        }

                        payment.Razorpay_Link_ID__c = linkId;
payment.Payment_Link__c = shortUrl;
payment.Payment_Link_Generated_At__c = System.now();
payment.Payment_Status__c = 'Link Generated';
payment.Payment_Failure_Reason__c = null;

                    } else {
                        payment.Payment_Status__c = 'Failed';
                        payment.Payment_Failure_Reason__c =
                            describeRazorpayError(res);
                    }

                } catch (Exception e) {
                    payment.Payment_Status__c = 'Failed';
                    payment.Payment_Failure_Reason__c = (e instanceof CalloutException && !e.getMessage().startsWith('Unable') && !e.getMessage().startsWith('Read timed'))
                        ? e.getMessage()
                        : 'The payment link could not be generated because the payment service could not be reached. Please try again in a few minutes.';
                }

                if (payment.Payment_Failure_Reason__c != null &&
                    payment.Payment_Failure_Reason__c.length() > 255) {
                    payment.Payment_Failure_Reason__c =
                        payment.Payment_Failure_Reason__c.substring(0, 255);
                }

                recordsToUpdate.add(payment);
            }

            if (!recordsToUpdate.isEmpty()) {
                update recordsToUpdate;
            }
        }
    }
}