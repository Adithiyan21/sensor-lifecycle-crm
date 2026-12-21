/**
 * Saves email copies that arrive as "Email Copy" platform events.
 *
 * Why: the website guest user (customer portal login) is not allowed to create EmailMessage
 * records. EmailCopyService publishes an Email_Copy__e event instead. EmailCopyTrigger receives
 * the events as an internal user (PlatformEventSubscriberConfig "Email Copy Subscriber") and calls
 * saveEvents, which saves the copy exactly like EmailCopyService.saveCopy would.
 */
public with sharing class EmailCopyEventService {

    /** Input of the Flow action: the platform event record ($Record in the Flow). */
    public class Request {
        @InvocableVariable(label='Email Copy Event' description='The Email Copy platform event ($Record).' required=true)
        public Email_Copy__e copyEvent;
    }

    /**
     * Flow action: turns each event back into an email and saves it as an EmailMessage.
     * Never throws; problems are written to the debug log.
     */
    @InvocableMethod(label='Save Email Copy From Event' description='Saves an Email Copy platform event as an EmailMessage linked to its record.' category='Email')
    public static void saveFromEvents(List<Request> requests) {
        List<Email_Copy__e> events = new List<Email_Copy__e>();
        for (Request request : requests) {
            events.add(request.copyEvent);
        }
        saveEvents(events);
    }

    /**
     * Called by EmailCopyTrigger: turns each event back into an email and saves it as an
     * EmailMessage. Never throws; problems are written to the debug log.
     */
    public static void saveEvents(List<Email_Copy__e> events) {
        List<Messaging.SingleEmailMessage> messages = new List<Messaging.SingleEmailMessage>();
        List<Id> recordIds = new List<Id>();
        List<Boolean> sentFlags = new List<Boolean>();

        for (Email_Copy__e copyEvent : events) {
            messages.add(toMessage(copyEvent));
            recordIds.add(toId(copyEvent.Record_Id__c));
            sentFlags.add(copyEvent.Sent__c == true);
        }

        List<String> errors = EmailCopyService.saveCopies(messages, recordIds, sentFlags, null, false);
        for (String error : errors) {
            if (error != null) {
                System.debug(LoggingLevel.ERROR, error);
            }
        }
    }

    /**
     * Rebuilds the email from the event fields so EmailCopyService can save it.
     * (The email is not sent again; it is only used to build the copy.)
     */
    @TestVisible
    private static Messaging.SingleEmailMessage toMessage(Email_Copy__e copyEvent) {
        Messaging.SingleEmailMessage message = new Messaging.SingleEmailMessage();
        message.setSubject(copyEvent.Subject__c);
        if (String.isNotBlank(copyEvent.Html_Body__c)) {
            message.setHtmlBody(copyEvent.Html_Body__c);
        }
        if (String.isNotBlank(copyEvent.Text_Body__c)) {
            message.setPlainTextBody(copyEvent.Text_Body__c);
        }
        if (String.isNotBlank(copyEvent.To_Address__c)) {
            message.setToAddresses(copyEvent.To_Address__c.split(';\\s*'));
        }
        // Sender as it was on the original email
        if (String.isNotBlank(copyEvent.From_Name__c)) {
            message.setSenderDisplayName(copyEvent.From_Name__c);
        }
        if (String.isNotBlank(copyEvent.From_Address__c)) {
            message.setReplyTo(copyEvent.From_Address__c);
        }
        // The person the email went to, so the copy is linked to their record too
        Id personId = toId(copyEvent.Person_Id__c);
        if (personId != null) {
            message.setTargetObjectId(personId);
        }
        return message;
    }

    /** Converts text to an Id; returns null for blank or invalid text. */
    @TestVisible
    private static Id toId(String value) {
        if (String.isBlank(value)) {
            return null;
        }
        try {
            return Id.valueOf(value);
        } catch (Exception e) {
            return null;
        }
    }
}