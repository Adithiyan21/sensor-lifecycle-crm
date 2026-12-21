/**
 * Reads the saved email copies (EmailMessage) for the emailCopies LWC.
 * Runs "with sharing" and in user mode, so people only see emails they are allowed to see.
 *
 *   - Contact, Lead or User page -> only emails linked to THAT person (EmailMessageRelation).
 *     Emails of other contacts on the same Account are not shown.
 *   - Case page                   -> emails whose ParentId is the Case
 *   - any other record page       -> emails whose RelatedToId is the record
 *   - no record (tab, app, home)  -> the newest outgoing emails in the org
 */
public with sharing class EmailCopyController {

    // How many emails a record page shows
    private static final Integer RECORD_LIMIT = 20;
    // Default and maximum rows for the standalone tab
    private static final Integer DEFAULT_ALL_LIMIT = 50;
    private static final Integer MAX_ALL_LIMIT = 200;

    // Objects that are people: their emails are found through EmailMessageRelation
    private static final Set<Schema.SObjectType> PERSON_TYPES = new Set<Schema.SObjectType>{
        Contact.SObjectType, Lead.SObjectType, User.SObjectType
    };

    /** One row in the component: only what the list needs. */
    public class EmailRow {
        @AuraEnabled public Id id;
        @AuraEnabled public String subject;
        @AuraEnabled public String toAddress;
        @AuraEnabled public Datetime sentOn;
        @AuraEnabled public Boolean sent;

        /** Copies the fields the component needs from an EmailMessage. */
        public EmailRow(EmailMessage email) {
            id = email.Id;
            subject = String.isBlank(email.Subject) ? '(no subject)' : email.Subject;
            toAddress = email.ToAddress;
            sentOn = email.MessageDate;
            sent = email.Status != EmailCopyService.STATUS_DRAFT;
        }
    }

    /**
     * The newest 20 outgoing emails of one record, newest first.
     * @param recordId the record page's Id (Contact, Case, Account, ...)
     */
    @AuraEnabled(cacheable=true)
    public static List<EmailRow> getEmails(Id recordId) {
        if (recordId == null) {
            return new List<EmailRow>();
        }
        try {
            List<EmailMessage> emails;
            if (PERSON_TYPES.contains(recordId.getSObjectType())) {
                emails = emailsForPerson(recordId);
            } else {
                emails = [
                    SELECT Id, Subject, ToAddress, MessageDate, Status
                    FROM EmailMessage
                    WHERE (RelatedToId = :recordId OR ParentId = :recordId) AND Incoming = false
                    WITH USER_MODE
                    ORDER BY MessageDate DESC NULLS LAST
                    LIMIT :RECORD_LIMIT
                ];
            }
            return toRows(emails);
        } catch (Exception e) {
            throw newAuraError(e);
        }
    }

    /**
     * The newest outgoing emails in the org, for the "Sent Emails" tab.
     * @param limitSize how many rows (1 to 200; blank or 0 means 50)
     */
    @AuraEnabled(cacheable=true)
    public static List<EmailRow> getAllEmails(Integer limitSize) {
        Integer rows = (limitSize == null || limitSize < 1) ? DEFAULT_ALL_LIMIT : Math.min(limitSize, MAX_ALL_LIMIT);
        try {
            return toRows([
                SELECT Id, Subject, ToAddress, MessageDate, Status
                FROM EmailMessage
                WHERE Incoming = false
                WITH USER_MODE
                ORDER BY MessageDate DESC NULLS LAST
                LIMIT :rows
            ]);
        } catch (Exception e) {
            throw newAuraError(e);
        }
    }

    /**
     * The saved body of one email, for the Preview window. HTML if there is one, otherwise the
     * plain text. Returns null if the user cannot see the email.
     */
    @AuraEnabled(cacheable=true)
    public static String getEmailBody(Id emailId) {
        try {
            List<EmailMessage> emails = [
                SELECT HtmlBody, TextBody FROM EmailMessage WHERE Id = :emailId WITH USER_MODE LIMIT 1
            ];
            if (emails.isEmpty()) {
                return null;
            }
            return String.isNotBlank(emails[0].HtmlBody) ? emails[0].HtmlBody : emails[0].TextBody;
        } catch (Exception e) {
            throw newAuraError(e);
        }
    }

    /**
     * Emails sent to one Contact, Lead or User: first find that person's links, then the emails.
     * Only this person's links are read, so other contacts' emails never appear.
     */
    private static List<EmailMessage> emailsForPerson(Id personId) {
        Set<Id> emailIds = new Set<Id>();
        for (EmailMessageRelation link : [
            SELECT EmailMessageId
            FROM EmailMessageRelation
            WHERE RelationId = :personId AND RelationType IN ('ToAddress', 'CcAddress', 'BccAddress')
            WITH USER_MODE
            ORDER BY CreatedDate DESC
            LIMIT 2000
        ]) {
            emailIds.add(link.EmailMessageId);
        }
        if (emailIds.isEmpty()) {
            return new List<EmailMessage>();
        }
        return [
            SELECT Id, Subject, ToAddress, MessageDate, Status
            FROM EmailMessage
            WHERE Id IN :emailIds AND Incoming = false
            WITH USER_MODE
            ORDER BY MessageDate DESC NULLS LAST
            LIMIT :RECORD_LIMIT
        ];
    }

    /** Converts EmailMessage records into rows for the component. */
    private static List<EmailRow> toRows(List<EmailMessage> emails) {
        List<EmailRow> rows = new List<EmailRow>();
        for (EmailMessage email : emails) {
            rows.add(new EmailRow(email));
        }
        return rows;
    }

    /** Wraps any error so the component can show its message. */
    @TestVisible
    private static AuraHandledException newAuraError(Exception e) {
        AuraHandledException error = new AuraHandledException(e.getMessage());
        error.setMessage(e.getMessage());
        return error;
    }
}