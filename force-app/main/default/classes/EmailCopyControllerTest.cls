/**
 * Tests for EmailCopyController: each record only sees its own emails (newest first), a Contact
 * only sees emails linked to that Contact, getAllEmails respects the limit, and the preview body.
 */
@IsTest
private class EmailCopyControllerTest {

    /** Two Accounts, two Contacts on the  and one Case, each with its own emails. */
    @TestSetup
    static void setup() {
        Schema.RecordTypeInfo customer = Account.SObjectType.getDescribe().getRecordTypeInfosByDeveloperName().get('Customer');
        Id rtId = customer == null ? null : customer.getRecordTypeId();
        Account acc = new Account(Name = 'Reader Account', RecordTypeId = rtId);
        Account other = new Account(Name = 'Other Account', RecordTypeId = rtId);
        insert new List<Account>{ acc, other };
        Contact anu = new Contact(LastName = 'Anu', Email = 'anu@example.com', AccountId = acc.Id);
        // A Customer account may have only one contact (org validation rule)
        Contact bala = new Contact(LastName = 'Bala', Email = 'bala@example.com', AccountId = other.Id);
        insert new List<Contact>{ anu, bala };
        Case c = new Case(Subject = 'Reader case', Status = 'New', AccountId = acc.Id);
        insert c;

        Datetime now = System.now();
        List<EmailMessage> emails = new List<EmailMessage>{
            email('Account old', now.addDays(-2), EmailCopyService.STATUS_SENT, acc.Id, null),
            email('Account new', now.addDays(-1), EmailCopyService.STATUS_DRAFT, acc.Id, null),
            email('Other account', now, EmailCopyService.STATUS_SENT, other.Id, null),
            email('Case mail', now, EmailCopyService.STATUS_SENT, null, c.Id),
            email('To Anu', now.addHours(-1), EmailCopyService.STATUS_SENT, null, null),
            email('To Bala', now, EmailCopyService.STATUS_SENT, null, null)
        };
        EmailMessage incoming = email('Incoming', now, '0', acc.Id, null);
        incoming.Incoming = true;
        emails.add(incoming);
        insert emails;

        insert new List<EmailMessageRelation>{
            new EmailMessageRelation(EmailMessageId = emails[4].Id, RelationId = anu.Id, RelationType = 'ToAddress'),
            new EmailMessageRelation(EmailMessageId = emails[5].Id, RelationId = bala.Id, RelationType = 'ToAddress')
        };
    }

    /** Builds one outgoing EmailMessage (not inserted). */
    private static EmailMessage email(String subject, Datetime sentOn, String status, Id relatedToId, Id parentId) {
        return new EmailMessage(
            Subject = subject, HtmlBody = '<p>' + subject + '</p>', ToAddress = 'to@example.com',
            FromAddress = 'from@example.com', Incoming = false, MessageDate = sentOn, Status = status,
            RelatedToId = relatedToId, ParentId = parentId
        );
    }

    @IsTest
    static void recordSeesOnlyItsOwnEmailsNewestFirst() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Reader Account'];
        Test.startTest();
        List<EmailCopyController.EmailRow> rows = EmailCopyController.getEmails(acc.Id);
        Test.stopTest();

        Assert.areEqual(2, rows.size(), 'Only this account\'s outgoing emails');
        Assert.areEqual('Account new', rows[0].subject, 'Newest first');
        Assert.areEqual('Account old', rows[1].subject);
        Assert.isFalse(rows[0].sent, 'Draft (5) = not sent');
        Assert.isTrue(rows[1].sent);
        Assert.areEqual('to@example.com', rows[1].toAddress);
        Assert.isNotNull(rows[1].sentOn);
    }

    @IsTest
    static void caseSeesEmailsByParentId() {
        Case c = [SELECT Id FROM Case LIMIT 1];
        List<EmailCopyController.EmailRow> rows = EmailCopyController.getEmails(c.Id);
        Assert.areEqual(1, rows.size());
        Assert.areEqual('Case mail', rows[0].subject);
    }

    @IsTest
    static void contactSeesOnlyItsOwnEmails() {
        Contact anu = [SELECT Id FROM Contact WHERE LastName = 'Anu'];
        Contact bala = [SELECT Id FROM Contact WHERE LastName = 'Bala'];

        List<EmailCopyController.EmailRow> anuRows = EmailCopyController.getEmails(anu.Id);
        List<EmailCopyController.EmailRow> balaRows = EmailCopyController.getEmails(bala.Id);

        Assert.areEqual(1, anuRows.size(), 'Anu does not see Bala\'s email');
        Assert.areEqual('To Anu', anuRows[0].subject);
        Assert.areEqual(1, balaRows.size(), 'Bala does not see Anu\'s email');
        Assert.areEqual('To Bala', balaRows[0].subject);
    }

    @IsTest
    static void contactWithoutEmailsIsEmpty() {
        Account acc = new Account(Name = 'Lonely Account', RecordTypeId = [SELECT RecordTypeId FROM Account LIMIT 1].RecordTypeId);
        insert acc;
        Contact lonely = new Contact(LastName = 'Nobody', AccountId = acc.Id);
        insert lonely;
        Assert.areEqual(0, EmailCopyController.getEmails(lonely.Id).size());
        Assert.areEqual(0, EmailCopyController.getEmails(null).size(), 'No record = empty list');
    }

    @IsTest
    static void getAllEmailsRespectsLimit() {
        Assert.areEqual(2, EmailCopyController.getAllEmails(2).size(), 'Limit is respected');
        List<EmailCopyController.EmailRow> all = EmailCopyController.getAllEmails(null);
        Assert.areEqual(6, all.size(), 'Default limit returns every outgoing email, no incoming');
        for (Integer i = 1; i < all.size(); i++) {
            Assert.isTrue(all[i - 1].sentOn >= all[i].sentOn, 'Newest first');
        }
        Assert.areEqual(6, EmailCopyController.getAllEmails(5000).size(), 'Large limits are capped, not an error');
    }

    @IsTest
    static void getEmailBodyReturnsHtml() {
        EmailMessage caseMail = [SELECT Id FROM EmailMessage WHERE Subject = 'Case mail'];
        Assert.areEqual('<p>Case mail</p>', EmailCopyController.getEmailBody(caseMail.Id));

        EmailMessage textOnly = new EmailMessage(Subject = 'Text only', TextBody = 'Plain', Incoming = false, Status = '3');
        insert textOnly;
        Assert.areEqual('Plain', EmailCopyController.getEmailBody(textOnly.Id), 'Falls back to text body');

        delete textOnly;
        Assert.isNull(EmailCopyController.getEmailBody(textOnly.Id), 'Unknown email = null');
    }

    @IsTest
    static void errorsAreWrappedForTheComponent() {
        AuraHandledException error = EmailCopyController.newAuraError(new DmlException('Boom'));
        Assert.areEqual('Boom', error.getMessage(), 'The real message reaches the component');
        Assert.areEqual('(no subject)', new EmailCopyController.EmailRow(new EmailMessage(Status = '3')).subject);
    }
}