/**
 * Saves a copy of every email the org sends as an EmailMessage record, so it can be read later
 * inside Salesforce (see the emailCopies LWC and the "Sent Emails" tab).
 *
 * How to use it in your own Apex:
 *
 *     Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
 *     ... set to, subject, body ...
 *     mail.setSaveAsActivity(false);          // avoid a second, automatic copy
 *     Boolean sent = true;
 *     try {
 *         Messaging.sendEmail(new List<Messaging.SingleEmailMessage>{ mail });
 *     } catch (Exception e) {
 *         sent = false;
 *     }
 *     EmailCopyService.saveCopy(mail, someRecordId, sent);
 *
 * Where the copy is linked:
 *   - Case                  -> EmailMessage.ParentId
 *   - Contact, Lead or User -> an EmailMessageRelation row (RelatedToId cannot point to people)
 *   - any other object      -> EmailMessage.RelatedToId
 *   - setTargetObjectId(Contact/Lead/User) also gets an EmailMessageRelation row, so the email
 *     shows on that person's record page as well.
 *
 * Flows: use the invocable action "Send Email and Save Copy" (sendAndSaveCopy below).
 *
 * "inherited sharing": runs with the caller's sharing. From the LWC or a Flow it runs WITH sharing;
 * from a "without sharing" class (for example the website login, run by the guest user who cannot
 * see Contacts) it can still link the copy to the Contact.
 */
public inherited sharing class EmailCopyService {

    // EmailMessage.Status picklist values
    public static final String STATUS_SENT = '3';
    public static final String STATUS_DRAFT = '5';

    // Replacement text for masked secrets (for example one-time codes)
    public static final String MASK = '******';

    // Objects that are people: they are linked with EmailMessageRelation, not RelatedToId
    private static final Set<Schema.SObjectType> PERSON_TYPES = new Set<Schema.SObjectType>{
        Contact.SObjectType, Lead.SObjectType, User.SObjectType
    };

    // Tests set this to true to simulate a failure while saving the copy
    @TestVisible
    private static Boolean simulateSaveFailure = false;

    // Tests set this to true to use the platform event path without being the guest user
    @TestVisible
    private static Boolean useEventForTest = false;

    // =============================================================== saving a copy

    /**
     * Saves one copy of an email that was just sent (or failed to send).
     * @param message  the email you passed to Messaging.sendEmail
     * @param recordId the record the email is about (Case, Contact, Account, ...); may be null
     * @param sent     true if sendEmail succeeded, false if it failed (copy is saved as Draft)
     * @return null when the copy was saved, otherwise a short error message. Never throws.
     */
    public static String saveCopy(Messaging.SingleEmailMessage message, Id recordId, Boolean sent) {
        return saveCopy(message, recordId, sent, null);
    }

    /**
     * Same as saveCopy above, but replaces each value in valuesToMask with ****** in the saved
     * subject and body, so secrets such as one-time codes are never stored.
     * @return null when the copy was saved, otherwise a short error message. Never throws.
     */
    public static String saveCopy(Messaging.SingleEmailMessage message, Id recordId, Boolean sent, List<String> valuesToMask) {
        List<String> errors = saveCopies(
            new List<Messaging.SingleEmailMessage>{ message },
            new List<Id>{ recordId },
            new List<Boolean>{ sent },
            valuesToMask
        );
        return errors[0];
    }

    /**
     * Bulk version used by saveCopy and by the Flow action. The three lists must be the same size
     * and in the same order. Returns one entry per email: null = saved, text = what went wrong.
     */
    public static List<String> saveCopies(List<Messaging.SingleEmailMessage> messages, List<Id> recordIds,
                                           List<Boolean> sentFlags, List<String> valuesToMask) {
        return saveCopies(messages, recordIds, sentFlags, valuesToMask, true);
    }

    /**
     * Same as above. allowEvent = false always saves directly (used by EmailCopyEventService, so an
     * event is never published again for a copy that came from an event).
     */
    public static List<String> saveCopies(List<Messaging.SingleEmailMessage> messages, List<Id> recordIds,
                                           List<Boolean> sentFlags, List<String> valuesToMask, Boolean allowEvent) {
        List<String> errors = new List<String>();
        try {
            if (simulateSaveFailure) {
                throw new EmailCopyException('Simulated failure');
            }

            // 1. Look up the email address of every setTargetObjectId person in one query per object
            Map<Id, String> targetEmails = findTargetEmails(messages);
            Map<Id, OrgWideEmailAddress> senders = findSenders(messages);

            // 2. Build one EmailMessage per email
            List<EmailMessage> copies = new List<EmailMessage>();
            for (Integer i = 0; i < messages.size(); i++) {
                copies.add(buildCopy(messages[i], recordIds[i], sentFlags[i] == true, targetEmails, senders, valuesToMask));
                errors.add(null);
            }

            // The website guest user is never allowed to create EmailMessage records. Hand the
            // copies to the "Email Copy" platform event instead; EmailCopyTrigger saves them as an internal user.
            if (allowEvent && (UserInfo.getUserType() == 'Guest' || useEventForTest)) {
                return publishCopies(copies, messages, recordIds);
            }

            // 3. Insert them; allOrNone = false so one bad email does not block the others
            List<Database.SaveResult> results = Database.insert(copies, false);

            // 4. Link people (Contact, Lead, User) to the emails that were saved
            List<EmailMessageRelation> links = new List<EmailMessageRelation>();
            for (Integer i = 0; i < results.size(); i++) {
                if (results[i].isSuccess()) {
                    links.addAll(buildPersonLinks(copies[i].Id, messages[i], recordIds[i], targetEmails));
                } else {
                    errors[i] = shortError(results[i].getErrors()[0].getMessage());
                }
            }
            if (!links.isEmpty()) {
                Database.insert(links, false);
            }
        } catch (Exception e) {
            // Never throw: the caller's main process (the email itself) must continue
            errors.clear();
            for (Integer i = 0; i < messages.size(); i++) {
                errors.add(shortError(e.getMessage()));
            }
        }
        return errors;
    }

    /**
     * Publishes one "Email Copy" platform event per copy. EmailCopyTrigger
     * receives them and calls EmailCopyEventService, which saves the EmailMessage.
     * Returns one entry per email: null = published, text = what went wrong.
     */
    private static List<String> publishCopies(List<EmailMessage> copies, List<Messaging.SingleEmailMessage> messages,
                                              List<Id> recordIds) {
        List<Email_Copy__e> events = new List<Email_Copy__e>();
        for (Integer i = 0; i < copies.size(); i++) {
            EmailMessage copy = copies[i];
            Id targetId = messages[i].getTargetObjectId();
            events.add(new Email_Copy__e(
                Subject__c = copy.Subject == null ? null : copy.Subject.abbreviate(255),
                Html_Body__c = copy.HtmlBody,
                Text_Body__c = copy.TextBody,
                To_Address__c = copy.ToAddress == null ? null : copy.ToAddress.abbreviate(255),
                From_Name__c = copy.FromName,
                From_Address__c = copy.FromAddress,
                Record_Id__c = recordIds[i],
                Person_Id__c = (targetId != null && PERSON_TYPES.contains(targetId.getSObjectType())) ? targetId : null,
                Sent__c = copy.Status == STATUS_SENT
            ));
        }
        List<String> errors = new List<String>();
        for (Database.SaveResult result : EventBus.publish(events)) {
            errors.add(result.isSuccess() ? null : shortError(result.getErrors()[0].getMessage()));
        }
        return errors;
    }

    /**
     * Turns one Messaging.SingleEmailMessage into an EmailMessage record (not yet inserted).
     */
    private static EmailMessage buildCopy(Messaging.SingleEmailMessage message, Id recordId, Boolean sent,
                                          Map<Id, String> targetEmails, Map<Id, OrgWideEmailAddress> senders,
                                          List<String> valuesToMask) {
        EmailMessage copy = new EmailMessage();
        copy.Subject = maskValues(message.getSubject(), valuesToMask);

        // Keep both bodies when the email has both (the panel preview prefers the HTML one)
        copy.HtmlBody = maskValues(message.getHtmlBody(), valuesToMask);
        copy.TextBody = maskValues(message.getPlainTextBody(), valuesToMask);

        // Sender: the org-wide address if one was used, otherwise the display name / reply-to,
        // otherwise the running user
        OrgWideEmailAddress sender = senders.get(message.getOrgWideEmailAddressId());
        if (sender != null) {
            copy.FromName = sender.DisplayName;
            copy.FromAddress = sender.Address;
        } else {
            copy.FromName = String.isNotBlank(message.getSenderDisplayName())
                ? message.getSenderDisplayName()
                : UserInfo.getName();
            copy.FromAddress = String.isNotBlank(message.getReplyTo())
                ? message.getReplyTo()
                : UserInfo.getUserEmail();
        }
        copy.ToAddress = buildToAddress(message, targetEmails);
        copy.CcAddress = joinAddresses(message.getCcAddresses());
        copy.BccAddress = joinAddresses(message.getBccAddresses());
        copy.Incoming = false;
        copy.MessageDate = System.now();
        copy.Status = sent ? STATUS_SENT : STATUS_DRAFT;

        // Link to the record: Case uses ParentId, people use EmailMessageRelation (added after
        // insert), every other object uses RelatedToId
        if (recordId != null) {
            Schema.SObjectType recordType = recordId.getSObjectType();
            if (recordType == Case.SObjectType) {
                copy.ParentId = recordId;
            } else if (!PERSON_TYPES.contains(recordType)) {
                copy.RelatedToId = recordId;
            }
        }
        return copy;
    }

    /**
     * Returns the EmailMessageRelation rows that tie a saved email to Contacts, Leads or Users:
     * the recordId (if it is a person) and the setTargetObjectId person. No duplicates.
     */
    private static List<EmailMessageRelation> buildPersonLinks(Id emailMessageId, Messaging.SingleEmailMessage message,
                                                                Id recordId, Map<Id, String> targetEmails) {
        Set<Id> personIds = new Set<Id>();
        if (recordId != null && PERSON_TYPES.contains(recordId.getSObjectType())) {
            personIds.add(recordId);
        }
        Id targetId = message.getTargetObjectId();
        if (targetId != null && PERSON_TYPES.contains(targetId.getSObjectType())) {
            personIds.add(targetId);
        }

        List<EmailMessageRelation> links = new List<EmailMessageRelation>();
        for (Id personId : personIds) {
            links.add(new EmailMessageRelation(
                EmailMessageId = emailMessageId,
                RelationId = personId,
                RelationType = 'ToAddress',
                RelationAddress = targetEmails.get(personId)
            ));
        }
        return links;
    }

    /**
     * Builds the "To" text: the explicit to-addresses plus the email of the setTargetObjectId
     * person (User, Contact or Lead), without repeating the same address.
     */
    private static String buildToAddress(Messaging.SingleEmailMessage message, Map<Id, String> targetEmails) {
        List<String> addresses = new List<String>();
        if (message.getToAddresses() != null) {
            addresses.addAll(message.getToAddresses());
        }
        String targetEmail = targetEmails.get(message.getTargetObjectId());
        if (String.isNotBlank(targetEmail) && !addresses.contains(targetEmail)) {
            addresses.add(targetEmail);
        }
        return joinAddresses(addresses);
    }

    /**
     * Finds the Email of every User, Contact or Lead used with setTargetObjectId.
     * One query per object type, so it is safe in bulk. SYSTEM_MODE so it also works for the
     * website guest user; only the email address is read.
     */
    private static Map<Id, String> findTargetEmails(List<Messaging.SingleEmailMessage> messages) {
        Set<Id> userIds = new Set<Id>();
        Set<Id> contactIds = new Set<Id>();
        Set<Id> leadIds = new Set<Id>();
        for (Messaging.SingleEmailMessage message : messages) {
            Id targetId = message.getTargetObjectId();
            if (targetId == null) {
                continue;
            }
            Schema.SObjectType targetType = targetId.getSObjectType();
            if (targetType == User.SObjectType) {
                userIds.add(targetId);
            } else if (targetType == Contact.SObjectType) {
                contactIds.add(targetId);
            } else if (targetType == Lead.SObjectType) {
                leadIds.add(targetId);
            }
        }

        Map<Id, String> emails = new Map<Id, String>();
        if (!userIds.isEmpty()) {
            for (User u : [SELECT Id, Email FROM User WHERE Id IN :userIds WITH SYSTEM_MODE]) {
                emails.put(u.Id, u.Email);
            }
        }
        if (!contactIds.isEmpty()) {
            for (Contact c : [SELECT Id, Email FROM Contact WHERE Id IN :contactIds WITH SYSTEM_MODE]) {
                emails.put(c.Id, c.Email);
            }
        }
        if (!leadIds.isEmpty()) {
            for (Lead l : [SELECT Id, Email FROM Lead WHERE Id IN :leadIds WITH SYSTEM_MODE]) {
                emails.put(l.Id, l.Email);
            }
        }
        return emails;
    }

    /**
     * Finds the org-wide email addresses (setOrgWideEmailAddressId) used by the emails, in one query.
     */
    private static Map<Id, OrgWideEmailAddress> findSenders(List<Messaging.SingleEmailMessage> messages) {
        Set<Id> senderIds = new Set<Id>();
        for (Messaging.SingleEmailMessage message : messages) {
            if (message.getOrgWideEmailAddressId() != null) {
                senderIds.add(message.getOrgWideEmailAddressId());
            }
        }
        Map<Id, OrgWideEmailAddress> senders = new Map<Id, OrgWideEmailAddress>();
        if (senderIds.isEmpty()) {
            return senders;
        }
        try {
            // SYSTEM_MODE: the website guest user may not read org-wide addresses itself
            senders.putAll([SELECT Id, Address, DisplayName FROM OrgWideEmailAddress WHERE Id IN :senderIds WITH SYSTEM_MODE]);
        } catch (Exception e) {
            // Not fatal: the copy is still saved, with the running user as sender
            System.debug(LoggingLevel.WARN, 'Sender lookup failed: ' + e.getMessage());
        }
        return senders;
    }

    /**
     * Replaces every value in valuesToMask with ****** inside text. Blank values are ignored.
     */
    @TestVisible
    private static String maskValues(String text, List<String> valuesToMask) {
        if (String.isBlank(text) || valuesToMask == null) {
            return text;
        }
        String result = text;
        for (String secret : valuesToMask) {
            if (String.isNotBlank(secret)) {
                result = result.replace(secret, MASK);
            }
        }
        return result;
    }

    /**
     * Joins a list of email addresses into "a@x.com; b@y.com". Returns null for an empty list.
     */
    private static String joinAddresses(List<String> addresses) {
        if (addresses == null || addresses.isEmpty()) {
            return null;
        }
        return String.join(addresses, '; ');
    }

    /**
     * Keeps error messages short so they fit in a Flow variable or a debug line.
     */
    private static String shortError(String detail) {
        return ('Email copy not saved: ' + detail).abbreviate(255);
    }

    // =============================================================== Flow action

    /** Inputs of the "Send Email and Save Copy" Flow action. */
    public class SendRequest {
        @InvocableVariable(label='Record ID' description='Record the email is about. Contact/Lead/User: used as recipient when To Address is blank.')
        public Id recordId;

        @InvocableVariable(label='To Address' description='One or more email addresses, separated by commas or semicolons.')
        public String toAddress;

        @InvocableVariable(label='Subject' description='Ignored when an email template is given.')
        public String subject;

        @InvocableVariable(label='HTML Body' description='Ignored when an email template is given.')
        public String htmlBody;

        @InvocableVariable(label='Email Template API Name' description='Optional. DeveloperName of a Classic or Lightning email template.')
        public String emailTemplateApiName;
    }

    /** Outputs of the "Send Email and Save Copy" Flow action. */
    public class SendResult {
        @InvocableVariable(label='Sent' description='True when Salesforce accepted the email for sending.')
        public Boolean sent;

        @InvocableVariable(label='Copy Saved' description='True when the copy was saved as an EmailMessage.')
        public Boolean copySaved;

        @InvocableVariable(label='Error Message' description='Why sending or saving failed. Blank when everything worked.')
        public String errorMessage;
    }

    /**
     * Flow action: sends each email and saves a copy. Works in bulk (one sendEmail call for all
     * requests). Never throws; problems are returned in Error Message.
     */
    @InvocableMethod(label='Send Email and Save Copy' description='Sends an email and saves a copy as an EmailMessage linked to the record.' category='Email')
    public static List<SendResult> sendAndSaveCopy(List<SendRequest> requests) {
        List<SendResult> results = new List<SendResult>();
        List<Messaging.SingleEmailMessage> messages = new List<Messaging.SingleEmailMessage>();
        List<Id> recordIds = new List<Id>();
        Map<String, Id> templateIds = findTemplateIds(requests);

        // 1. Build one email per request
        for (SendRequest request : requests) {
            SendResult result = new SendResult();
            result.sent = false;
            result.copySaved = false;
            results.add(result);
            try {
                messages.add(buildEmail(request, templateIds));
            } catch (Exception e) {
                // Could not even build the email (for example an unknown template): still save a
                // Draft copy so the attempt is visible, with the reason in errorMessage
                Messaging.SingleEmailMessage failed = new Messaging.SingleEmailMessage();
                failed.setSubject(request.subject);
                failed.setHtmlBody(request.htmlBody);
                if (String.isNotBlank(request.toAddress)) {
                    failed.setToAddresses(splitAddresses(request.toAddress));
                }
                messages.add(failed);
                result.errorMessage = e.getMessage().abbreviate(255);
            }
            recordIds.add(request.recordId);
        }

        // 2. Send all emails that were built without errors, in one call
        List<Integer> sendIndexes = new List<Integer>();
        List<Messaging.SingleEmailMessage> toSend = new List<Messaging.SingleEmailMessage>();
        for (Integer i = 0; i < messages.size(); i++) {
            if (results[i].errorMessage == null) {
                sendIndexes.add(i);
                toSend.add(messages[i]);
            }
        }
        if (!toSend.isEmpty()) {
            try {
                List<Messaging.SendEmailResult> sendResults = Messaging.sendEmail(toSend, false);
                for (Integer j = 0; j < sendResults.size(); j++) {
                    SendResult result = results[sendIndexes[j]];
                    result.sent = sendResults[j].isSuccess();
                    if (!result.sent) {
                        result.errorMessage = sendResults[j].getErrors()[0].getMessage().abbreviate(255);
                    }
                }
            } catch (Exception e) {
                // For example: Deliverability is not "All email", or the daily limit is reached
                for (Integer index : sendIndexes) {
                    results[index].errorMessage = e.getMessage().abbreviate(255);
                }
            }
        }

        // 3. Save the copies (Sent or Draft)
        List<Boolean> sentFlags = new List<Boolean>();
        for (SendResult result : results) {
            sentFlags.add(result.sent);
        }
        List<String> saveErrors = saveCopies(messages, recordIds, sentFlags, null);
        for (Integer i = 0; i < results.size(); i++) {
            results[i].copySaved = saveErrors[i] == null;
            if (saveErrors[i] != null) {
                results[i].errorMessage = results[i].errorMessage == null
                    ? saveErrors[i]
                    : (results[i].errorMessage + ' | ' + saveErrors[i]).abbreviate(255);
            }
        }
        return results;
    }

    /**
     * Builds one email from a Flow request. With a template, the template is rendered first so the
     * saved copy contains the real subject and body.
     */
    private static Messaging.SingleEmailMessage buildEmail(SendRequest request, Map<String, Id> templateIds) {
        Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
        Boolean recordIsPerson = request.recordId != null && PERSON_TYPES.contains(request.recordId.getSObjectType());

        if (String.isNotBlank(request.emailTemplateApiName)) {
            Id templateId = templateIds.get(request.emailTemplateApiName);
            if (templateId == null) {
                throw new EmailCopyException('Email template not found: ' + request.emailTemplateApiName);
            }
            // whoId = the person (for merge fields like {!Contact.FirstName}); whatId = any other record
            Id whoId = recordIsPerson ? request.recordId : null;
            Id whatId = recordIsPerson ? null : request.recordId;
            mail = Messaging.renderStoredEmailTemplate(templateId, whoId, whatId);
        } else {
            mail.setSubject(request.subject);
            mail.setHtmlBody(request.htmlBody);
        }

        if (String.isNotBlank(request.toAddress)) {
            mail.setToAddresses(splitAddresses(request.toAddress));
            mail.setTargetObjectId(null);
        } else if (recordIsPerson) {
            mail.setTargetObjectId(request.recordId);
        } else {
            throw new EmailCopyException('No recipient: give To Address, or a Contact, Lead or User Record ID.');
        }

        // We save our own copy, so stop Salesforce from logging a second one
        mail.setSaveAsActivity(false);
        mail.setTreatTargetObjectAsRecipient(true);
        return mail;
    }

    /**
     * Looks up the Ids of all email templates named in the requests, in one query.
     */
    private static Map<String, Id> findTemplateIds(List<SendRequest> requests) {
        Set<String> names = new Set<String>();
        for (SendRequest request : requests) {
            if (String.isNotBlank(request.emailTemplateApiName)) {
                names.add(request.emailTemplateApiName);
            }
        }
        Map<String, Id> templateIds = new Map<String, Id>();
        if (!names.isEmpty()) {
            for (EmailTemplate template : [SELECT Id, DeveloperName FROM EmailTemplate WHERE DeveloperName IN :names]) {
                templateIds.put(template.DeveloperName, template.Id);
            }
        }
        return templateIds;
    }

    /**
     * Splits "a@x.com, b@y.com; c@z.com" into a clean list of addresses.
     */
    private static List<String> splitAddresses(String text) {
        List<String> addresses = new List<String>();
        for (String part : text.split('[,;]')) {
            if (String.isNotBlank(part)) {
                addresses.add(part.trim());
            }
        }
        return addresses;
    }

    /** Error type used inside this class. */
    public class EmailCopyException extends Exception {}
}