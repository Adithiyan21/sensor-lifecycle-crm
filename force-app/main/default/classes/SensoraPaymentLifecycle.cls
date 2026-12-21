/**
 * Payment link lifecycle for Sensora orders.
 *
 * One invocable entry point, called by flows with an "action":
 *   CREATE_LINK     - Generate Payment Link button on Order (recordId = Order Id)
 *   STATUS_CHANGED  - Payment status changed to Paid / Expired / Cancelled (recordId = Payment Id)
 *   EXPIRY_CHECK    - backup check 2 minutes after Link Expiry Date (recordId = Payment Id)
 *   RETURN_CHECK    - 15 days after an order was cancelled (recordId = Order Id)
 *
 * Rules:
 *   - An order gets at most 3 payment links. Every expired or cancelled link uses one attempt.
 *   - Paid            -> Order is activated (existing flows then create the sensors).
 *   - Attempt 1 or 2  -> rep gets a notification and a Task, customer gets an email.
 *   - Attempt 3       -> Order Cancelled (reason Payment Not Received), Opportunity Closed Lost
 *                        (No Response), rep notified, customer emailed, "bring back" Task due in 15 days.
 *   - 15 days later   -> if no new Opportunity and no active sensors, Account becomes Inactive.
 */
public without sharing class SensoraPaymentLifecycle {

    public static final Integer MAX_ATTEMPTS = 3;
    public static final Integer RETURN_WINDOW_DAYS = 15;
    public static final String STATUS_CANCELLED = 'Cancelled';
    public static final String CANCEL_REASON = 'Payment Not Received';
    public static final String SENDER_ADDRESS = 'noreply@example.com';
    public static final String NOTIFICATION_TYPE = 'Payment_Link_Alert';

    public class Request {
        @InvocableVariable(label='Record Id' required=true)
        public Id recordId;
        @InvocableVariable(label='Action' description='CREATE_LINK, STATUS_CHANGED, EXPIRY_CHECK or RETURN_CHECK' required=true)
        public String action;
    }

    public class Result {
        @InvocableVariable(label='Success')
        public Boolean success = true;
        @InvocableVariable(label='Message')
        public String message;
    }

    @InvocableMethod(label='Sensora Payment Lifecycle' description='Payment link button, expiry, cancellation and return checks for Orders.')
    public static List<Result> run(List<Request> requests) {
        List<Result> results = new List<Result>();
        Map<String, Set<Id>> idsByAction = new Map<String, Set<Id>>();
        for (Request req : requests) {
            Result res = new Result();
            results.add(res);
            if (req.action == 'CREATE_LINK') {
                try {
                    res.message = createPaymentForOrder(req.recordId);
                } catch (LifecycleException e) {
                    res.success = false;
                    res.message = e.getMessage();
                }
                continue;
            }
            if (!idsByAction.containsKey(req.action)) {
                idsByAction.put(req.action, new Set<Id>());
            }
            idsByAction.get(req.action).add(req.recordId);
        }
        if (idsByAction.containsKey('EXPIRY_CHECK')) {
            expireOverdueLinks(idsByAction.get('EXPIRY_CHECK'));
        }
        if (idsByAction.containsKey('STATUS_CHANGED')) {
            // Never let follow-up work undo the payment status itself
            // (the Razorpay webhook must always be able to save Paid/Expired).
            Savepoint sp = Database.setSavepoint();
            try {
                handleStatusChanges(idsByAction.get('STATUS_CHANGED'));
            } catch (Exception e) {
                Database.rollback(sp);
                System.debug(LoggingLevel.ERROR, 'Payment follow-up failed: ' + e.getMessage()
                    + ' at line ' + e.getLineNumber());
                notifyFollowUpFailure(idsByAction.get('STATUS_CHANGED'), e.getMessage());
            }
        }
        if (idsByAction.containsKey('RETURN_CHECK')) {
            closeAccountsNotReturned(idsByAction.get('RETURN_CHECK'));
        }
        return results;
    }

    public class LifecycleException extends Exception {}

    // ------------------------------------------------------------------
    // CREATE_LINK: Generate Payment Link button
    // ------------------------------------------------------------------
    public static String createPaymentForOrder(Id orderId) {
        Order ord = [
            SELECT Id, OrderNumber, Status, TotalAmount, AccountId, Account.Name, Account.Phone,
                   BillToContactId, BillToContact.FirstName, BillToContact.LastName,
                   BillToContact.Email, BillToContact.MobilePhone, BillToContact.Phone
            FROM Order WHERE Id = :orderId
            FOR UPDATE // two quick clicks can't both create a link
        ];
        Integer attempts = paymentCount(ord.Id);

        if (ord.Status == STATUS_CANCELLED) {
            throw new LifecycleException('A payment link cannot be generated because this order has been cancelled. '
                + 'If the customer wishes to proceed, please create a new Opportunity and Quote.');
        }
        if (attempts >= MAX_ATTEMPTS) {
            throw new LifecycleException('A payment link cannot be generated. The maximum of ' + MAX_ATTEMPTS
                + ' payment links has already been used for this order.');
        }
        if (ord.Status != 'Draft') {
            throw new LifecycleException('A payment link can only be generated for an order in Draft status. '
                + 'This order is currently ' + ord.Status + '.');
        }
        if (ord.TotalAmount == null || ord.TotalAmount <= 0) {
            throw new LifecycleException('A payment link cannot be generated because the order has no products. '
                + 'Please add the order products and try again.');
        }
        if (ord.BillToContactId == null || String.isBlank(ord.BillToContact.Email)) {
            throw new LifecycleException('A payment link cannot be generated because the order has no Bill To '
                + 'contact with an email address. Please update the order and try again.');
        }

        Datetime now = System.now();
        for (Payment_Details__c p : [
            SELECT Id, Name, Payment_Status__c, Link_Expiry_Date__c, Payment_Link_Generated_At__c,
                   Payment_Link__c, CreatedDate
            FROM Payment_Details__c
            WHERE Order__c = :orderId
        ]) {
            String status = p.Payment_Status__c;
            if (status == 'Paid') {
                throw new LifecycleException('Payment has already been received for this order (' + p.Name
                    + '). A new payment link is not required.');
            }
            // Link requested but Razorpay has not answered yet
            if (String.isBlank(status) && String.isBlank(p.Payment_Link__c)
                && p.CreatedDate > now.addMinutes(-2)) {
                throw new LifecycleException('A payment link is already being generated (' + p.Name
                    + '). Please wait a moment and refresh the page.');
            }
            if (status == 'Link Generated') {
                Datetime expiry = p.Link_Expiry_Date__c;
                if (expiry == null) {
                    // links created before expiry dates existed: treat as open for 15 minutes
                    Datetime generated = p.Payment_Link_Generated_At__c != null
                        ? p.Payment_Link_Generated_At__c : p.CreatedDate;
                    expiry = generated.addMinutes(RazorpayPaymentLinkService.LINK_VALIDITY_MINUTES);
                }
                if (expiry > now) {
                    throw new LifecycleException('An active payment link (' + p.Name + ') has already been sent '
                        + 'to the customer and is valid until ' + expiry.format('dd MMM yyyy, h:mm a', 'Asia/Kolkata')
                        + ' IST. A new link can be generated after it expires.');
                }
            }
        }

        String customerName = String.join(new List<String>{
            String.isBlank(ord.BillToContact.FirstName) ? '' : ord.BillToContact.FirstName,
            ord.BillToContact.LastName }, ' ').trim();
        String phone = String.isNotBlank(ord.BillToContact.MobilePhone) ? ord.BillToContact.MobilePhone
            : String.isNotBlank(ord.BillToContact.Phone) ? ord.BillToContact.Phone : ord.Account.Phone;

        Payment_Details__c payment = new Payment_Details__c(
            Account__c = ord.AccountId,
            Order__c = ord.Id,
            Amount__c = Math.ceil(ord.TotalAmount),
            Customer_Name__c = customerName.left(60),
            Customer_Phone__c = phone,
            Email__c = ord.BillToContact.Email
            // Payment Status stays blank until Razorpay answers: Link Generated or Failed
        );
        insert payment;

        return 'Payment link attempt ' + (attempts + 1) + ' of ' + MAX_ATTEMPTS
            + ' has been requested. The Razorpay payment link will be emailed to ' + ord.BillToContact.Email
            + ' shortly and will remain valid for 15 minutes.';
    }

    // ------------------------------------------------------------------
    // EXPIRY_CHECK: backup in case Razorpay's expired webhook never arrives
    // ------------------------------------------------------------------
    public static void expireOverdueLinks(Set<Id> paymentIds) {
        List<Payment_Details__c> toExpire = new List<Payment_Details__c>();
        for (Payment_Details__c p : [
            SELECT Id FROM Payment_Details__c
            WHERE Id IN :paymentIds
            AND Payment_Status__c = 'Link Generated'
            AND Link_Expiry_Date__c != null
            AND Link_Expiry_Date__c <= :System.now()
        ]) {
            toExpire.add(new Payment_Details__c(Id = p.Id, Payment_Status__c = 'Expired'));
        }
        if (!toExpire.isEmpty()) {
            update toExpire; // fires the status-change flow, which calls handleStatusChanges
        }
    }

    // ------------------------------------------------------------------
    // STATUS_CHANGED: Paid / Expired / Cancelled
    // ------------------------------------------------------------------
    public static void handleStatusChanges(Set<Id> paymentIds) {
        List<Payment_Details__c> payments = [
            SELECT Id, Name, Payment_Status__c, Email__c, Customer_Name__c, Order__c, Payment_Failure_Reason__c,
                   Order__r.Id, Order__r.OrderNumber, Order__r.Status, Order__r.OwnerId,
                   Order__r.OpportunityId, Order__r.AccountId,
                   Order__r.BillToContactId
            FROM Payment_Details__c
            WHERE Id IN :paymentIds AND Order__c != null
        ];

        Map<Id, Order> ordersToActivate = new Map<Id, Order>();
        Map<Id, Order> ordersToUpdate = new Map<Id, Order>();
        Map<Id, Opportunity> oppsToClose = new Map<Id, Opportunity>();
        List<Task> tasks = new List<Task>();
        List<Messaging.SingleEmailMessage> emails = new List<Messaging.SingleEmailMessage>();
        List<NotificationItem> notes = new List<NotificationItem>();
        Map<Id, Integer> countByOrder = paymentCounts(payments);
        Set<Id> handledOrders = new Set<Id>();

        for (Payment_Details__c p : payments) {
            Order ord = p.Order__r;

            if (p.Payment_Status__c == 'Paid') {
                if (ord.Status == 'Draft') {
                    ordersToActivate.put(ord.Id, new Order(Id = ord.Id, Status = 'Activated'));
                } else {
                    // Paid after the order was cancelled, or a second payment on an activated order
                    String situation = ord.Status == STATUS_CANCELLED
                        ? 'after the order was cancelled'
                        : 'on an order that is already ' + ord.Status;
                    tasks.add(newTask(ord, 'Review payment ' + p.Name + ' received ' + situation,
                        'Payment ' + p.Name + ' was received ' + situation + '. Please review it: '
                        + 'arrange a refund through Razorpay, or create a new Opportunity and Quote '
                        + 'if the customer wishes to proceed.', Date.today(), 'High'));
                    notes.add(new NotificationItem(ord.OwnerId, ord.Id,
                        'Payment received for Order ' + ord.OrderNumber + ' requires review',
                        'Payment ' + p.Name + ' was received ' + situation + '. Please review and take action.'));
                }
                continue;
            }

            if (p.Payment_Status__c != 'Expired' && p.Payment_Status__c != 'Cancelled'
                && p.Payment_Status__c != 'Failed') {
                continue;
            }
            if (ord.Status != 'Draft' || handledOrders.contains(ord.Id)) {
                continue; // already cancelled or activated, or handled in this batch
            }
            handledOrders.add(ord.Id);

            // Every payment record uses one of the 3 links allowed per order
            Integer attempts = countByOrder.containsKey(ord.Id) ? countByOrder.get(ord.Id) : 1;

            if (p.Payment_Status__c == 'Failed') {
                String reason = String.isBlank(p.Payment_Failure_Reason__c)
                    ? 'No reason was provided.' : p.Payment_Failure_Reason__c;
                if (attempts < MAX_ATTEMPTS) {
                    notes.add(new NotificationItem(ord.OwnerId, ord.Id,
                        'Payment link could not be generated: Order ' + ord.OrderNumber,
                        'Attempt ' + attempts + ' of ' + MAX_ATTEMPTS + '. ' + reason
                        + ' Please review the order details and click Generate Payment Link again.'));
                    tasks.add(newTask(ord, 'Payment link attempt ' + attempts + ' of ' + MAX_ATTEMPTS
                        + ' could not be generated - Order ' + ord.OrderNumber,
                        'Payment ' + p.Name + ': ' + reason + '\n' + (MAX_ATTEMPTS - attempts)
                        + ' payment link(s) remaining for this order. Please correct the issue and click Generate Payment Link again.',
                        Date.today(), 'High'));
                    continue;
                }
            }
            String what = p.Payment_Status__c == 'Expired' ? 'expired'
                : p.Payment_Status__c == 'Cancelled' ? 'was cancelled' : 'could not be generated';

            if (attempts < MAX_ATTEMPTS) {
                notes.add(new NotificationItem(ord.OwnerId, ord.Id,
                    'Payment link ' + what + ': Order ' + ord.OrderNumber,
                    'Attempt ' + attempts + ' of ' + MAX_ATTEMPTS + ' (' + p.Name + ') ' + what
                    + '. Please contact the customer and click Generate Payment Link to share a new link.'));
                tasks.add(newTask(ord, 'Payment link attempt ' + attempts + ' of ' + MAX_ATTEMPTS + ' ' + what
                    + ' - send a new link', 'Payment ' + p.Name + ' ' + what + ' without payment. Please contact the customer, then click Generate Payment Link on the order. '
                    + (MAX_ATTEMPTS - attempts) + ' payment link(s) remaining before the order is cancelled.', Date.today(), 'High'));
                emails.add(customerEmail(p,
                    'Sensora - Your payment link for Order ' + ord.OrderNumber + ' is no longer valid',
                    'Dear ' + nameOf(p) + ',\n\nThe payment link for your Sensora order ' + ord.OrderNumber
                    + ' ' + (p.Payment_Status__c == 'Expired' ? 'has expired' : 'has been cancelled')
                    + '. Your sales representative will contact you and share a new payment link shortly.\n\n'
                    + 'Regards,\nTeam Sensora'));
            } else {
                Order upd = new Order(Id = ord.Id, Status = STATUS_CANCELLED);
                upd.put('CnclReason', CANCEL_REASON);
                ordersToUpdate.put(ord.Id, upd);
                if (ord.OpportunityId != null) {
                    oppsToClose.put(ord.OpportunityId, new Opportunity(Id = ord.OpportunityId,
                        StageName = 'Closed Lost', Loss_Reason__c = 'No Response'));
                }
                notes.add(new NotificationItem(ord.OwnerId, ord.Id,
                    'Order ' + ord.OrderNumber + ' cancelled: payment not received',
                    'All ' + MAX_ATTEMPTS + ' payment links for this order have been used without payment. The order is cancelled and the opportunity is Closed Lost. Try to bring the customer back within '
                    + RETURN_WINDOW_DAYS + ' days.'));
                tasks.add(newTask(ord, 'Bring back customer - Order ' + ord.OrderNumber + ' cancelled (payment not received)',
                    'The order was cancelled because all ' + MAX_ATTEMPTS + ' payment links were used without payment. Please contact the customer. '
                    + 'If they want to go ahead, create a new Opportunity and Quote. If no new Opportunity is created within '
                    + RETURN_WINDOW_DAYS + ' days, the account will be set to Inactive automatically.',
                    Date.today().addDays(RETURN_WINDOW_DAYS), 'High'));
                emails.add(customerEmail(p,
                    'Sensora - Order ' + ord.OrderNumber + ' has been cancelled',
                    'Dear ' + nameOf(p) + ',\n\nAs we have not received payment for your Sensora order ' + ord.OrderNumber
                    + ' within the validity of the payment links shared with you, the order has been cancelled.\n\n'
                    + 'If you would still like to proceed, please reply to this email or contact your sales representative, '
                    + 'and we will be glad to prepare a fresh quotation for you.\n\n'
                    + 'Regards,\nTeam Sensora'));
            }
        }

        // Activate paid orders one by one so one failure (e.g. a missing installation address)
        // does not stop the others; the rep gets a task to fix it.
        if (!ordersToActivate.isEmpty()) {
            List<Order> toActivate = ordersToActivate.values();
            Database.SaveResult[] srs = Database.update(toActivate, false);
            Map<Id, Order> owners = new Map<Id, Order>([
                SELECT Id, OrderNumber, OwnerId, BillToContactId FROM Order WHERE Id IN :ordersToActivate.keySet()
            ]);
            for (Integer i = 0; i < srs.size(); i++) {
                if (!srs[i].isSuccess()) {
                    Order o = owners.get(toActivate[i].Id);
                    String err = srs[i].getErrors().isEmpty() ? '' : srs[i].getErrors()[0].getMessage();
                    tasks.add(newTask(o, 'Order ' + o.OrderNumber + ' is paid but could not be activated',
                        'Payment has been received, but the order could not be activated automatically. Reason: ' + err
                        + '\nPlease resolve the issue and activate the order manually.', Date.today(), 'High'));
                    notes.add(new NotificationItem(o.OwnerId, o.Id, 'Paid order ' + o.OrderNumber + ' needs attention',
                        'Payment has been received, but the order could not be activated automatically. Reason: ' + err));
                }
            }
        }

        if (!ordersToUpdate.isEmpty()) {
            update ordersToUpdate.values();
        }
        if (!oppsToClose.isEmpty()) {
            Database.SaveResult[] srs = Database.update(oppsToClose.values(), false);
            for (Database.SaveResult sr : srs) {
                if (!sr.isSuccess()) {
                    System.debug(LoggingLevel.ERROR, 'Could not close opportunity ' + sr.getId() + ': ' + sr.getErrors());
                }
            }
        }
        if (!tasks.isEmpty()) {
            insert tasks;
        }
        sendNotifications(notes);
        sendEmails(emails);
    }

    // ------------------------------------------------------------------
    // RETURN_CHECK: 15 days after cancellation
    // ------------------------------------------------------------------
    public static void closeAccountsNotReturned(Set<Id> orderIds) {
        List<Order> orders = [
            SELECT Id, OrderNumber, Status, AccountId, OwnerId, LastModifiedDate
            FROM Order WHERE Id IN :orderIds AND Status = :STATUS_CANCELLED AND AccountId != null
        ];
        if (orders.isEmpty()) {
            return;
        }
        Set<Id> accountIds = new Set<Id>();
        for (Order o : orders) {
            accountIds.add(o.AccountId);
        }
        Datetime windowStart = System.now().addDays(-RETURN_WINDOW_DAYS).addHours(-1);

        Set<Id> returned = new Set<Id>();
        for (Opportunity opp : [
            SELECT AccountId FROM Opportunity
            WHERE AccountId IN :accountIds AND CreatedDate >= :windowStart
        ]) {
            returned.add(opp.AccountId);
        }
        for (Asset a : [
            SELECT AccountId FROM Asset
            WHERE AccountId IN :accountIds AND Status IN ('Purchased', 'Installed', 'Expiring')
        ]) {
            returned.add(a.AccountId); // still has live sensors: keep the account active
        }
        for (Order o : [
            SELECT AccountId FROM Order
            WHERE AccountId IN :accountIds AND Status IN ('Draft', 'Activated') AND CreatedDate >= :windowStart
        ]) {
            returned.add(o.AccountId);
        }

        Map<Id, Account> accounts = new Map<Id, Account>();
        List<NotificationItem> notes = new List<NotificationItem>();
        Map<Id, Account> current = new Map<Id, Account>([
            SELECT Id, Name, Status__c FROM Account WHERE Id IN :accountIds
        ]);
        for (Order o : orders) {
            Account acc = current.get(o.AccountId);
            if (acc == null || returned.contains(o.AccountId) || acc.Status__c == 'Inactive'
                || accounts.containsKey(o.AccountId)) {
                continue;
            }
            accounts.put(acc.Id, new Account(Id = acc.Id, Status__c = 'Inactive',
                Closed_Date__c = Date.today(), Closed_Reason__c = CANCEL_REASON));
            notes.add(new NotificationItem(o.OwnerId, acc.Id, 'Account ' + acc.Name + ' set to Inactive',
                'The customer did not come back within ' + RETURN_WINDOW_DAYS + ' days of order ' + o.OrderNumber
                + ' being cancelled, so the account was closed (reason: ' + CANCEL_REASON + ').'));
        }
        if (!accounts.isEmpty()) {
            update accounts.values();
        }
        sendNotifications(notes);
    }

    // ------------------------------------------------------------------
    // Safety net: expire every overdue link (used by SensoraPaymentExpirySweep)
    // ------------------------------------------------------------------
    public static Integer expireAllOverdueLinks() {
        Map<Id, Payment_Details__c> overdue = new Map<Id, Payment_Details__c>([
            SELECT Id FROM Payment_Details__c
            WHERE Payment_Status__c = 'Link Generated'
            AND Link_Expiry_Date__c != null
            AND Link_Expiry_Date__c <= :System.now()
            LIMIT 200
        ]);
        if (!overdue.isEmpty()) {
            expireOverdueLinks(overdue.keySet());
        }
        return overdue.size();
    }

    // Follow-up work failed: the payment status is kept, and the owner is told what to check.
    private static void notifyFollowUpFailure(Set<Id> paymentIds, String error) {
        List<NotificationItem> notes = new List<NotificationItem>();
        for (Payment_Details__c p : [
            SELECT Id, Name, Payment_Status__c, Order__r.OwnerId, Order__r.OrderNumber
            FROM Payment_Details__c WHERE Id IN :paymentIds AND Order__c != null
        ]) {
            notes.add(new NotificationItem(p.Order__r.OwnerId, p.Id,
                'Payment ' + p.Name + ' requires manual review',
                'Payment ' + p.Name + ' for Order ' + p.Order__r.OrderNumber + ' changed to ' + p.Payment_Status__c
                + ', but the related order updates could not be completed automatically. '
                + 'Please review the order. Details: ' + error));
        }
        sendNotifications(notes);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------
    private static Integer paymentCount(Id orderId) {
        return [SELECT COUNT() FROM Payment_Details__c WHERE Order__c = :orderId];
    }

    private static Map<Id, Integer> paymentCounts(List<Payment_Details__c> payments) {
        Set<Id> orderIds = new Set<Id>();
        for (Payment_Details__c p : payments) {
            orderIds.add(p.Order__c);
        }
        Map<Id, Integer> counts = new Map<Id, Integer>();
        for (AggregateResult ar : [
            SELECT Order__c o, COUNT(Id) c FROM Payment_Details__c WHERE Order__c IN :orderIds GROUP BY Order__c
        ]) {
            counts.put((Id) ar.get('o'), (Integer) ar.get('c'));
        }
        return counts;
    }

    private static String nameOf(Payment_Details__c p) {
        return String.isBlank(p.Customer_Name__c) ? 'Customer' : p.Customer_Name__c;
    }

    private static Task newTask(Order ord, String subject, String description, Date due, String priority) {
        return new Task(
            OwnerId = ord.OwnerId,
            WhatId = ord.Id,
            WhoId = ord.BillToContactId,
            Subject = subject.left(255),
            Description = description,
            ActivityDate = due,
            Priority = priority,
            Status = 'Not Started'
        );
    }

    private static Messaging.SingleEmailMessage customerEmail(Payment_Details__c p, String subject, String body) {
        if (String.isBlank(p.Email__c)) {
            return null;
        }
        Messaging.SingleEmailMessage m = new Messaging.SingleEmailMessage();
        m.setToAddresses(new List<String>{ p.Email__c });
        m.setSubject(subject);
        m.setPlainTextBody(body);
        m.setWhatId(p.Id);
        m.setSaveAsActivity(false);
        return m;
    }

    private static void sendEmails(List<Messaging.SingleEmailMessage> emails) {
        List<Messaging.SingleEmailMessage> toSend = new List<Messaging.SingleEmailMessage>();
        for (Messaging.SingleEmailMessage m : emails) {
            if (m != null) {
                toSend.add(m);
            }
        }
        if (toSend.isEmpty()) {
            return;
        }
        List<OrgWideEmailAddress> owea = [SELECT Id FROM OrgWideEmailAddress WHERE Address = :SENDER_ADDRESS LIMIT 1];
        for (Messaging.SingleEmailMessage m : toSend) {
            if (!owea.isEmpty()) {
                m.setOrgWideEmailAddressId(owea[0].Id);
            }
        }
        try {
            Messaging.sendEmail(toSend, false);
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, 'Customer email failed: ' + e.getMessage());
        }
    }

    private class NotificationItem {
        Id userId;
        Id targetId;
        String title;
        String body;
        NotificationItem(Id userId, Id targetId, String title, String body) {
            this.userId = userId;
            this.targetId = targetId;
            this.title = title;
            this.body = body;
        }
    }

    private static void sendNotifications(List<NotificationItem> items) {
        if (items.isEmpty()) {
            return;
        }
        List<CustomNotificationType> types = [
            SELECT Id FROM CustomNotificationType WHERE DeveloperName = :NOTIFICATION_TYPE LIMIT 1
        ];
        if (types.isEmpty()) {
            return;
        }
        for (NotificationItem item : items) {
            if (item.userId == null || String.valueOf(item.userId).startsWith('00G')) {
                continue; // owner is a queue
            }
            try {
                Messaging.CustomNotification n = new Messaging.CustomNotification();
                n.setNotificationTypeId(types[0].Id);
                n.setTitle(item.title.left(250));
                n.setBody(item.body.left(750));
                n.setTargetId(item.targetId);
                n.send(new Set<String>{ String.valueOf(item.userId) });
            } catch (Exception e) {
                System.debug(LoggingLevel.ERROR, 'Notification failed: ' + e.getMessage());
            }
        }
    }
}