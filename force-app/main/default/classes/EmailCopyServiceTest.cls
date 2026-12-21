/**
 * Tests for EmailCopyService: where copies are linked, Sent vs Draft status, user/contact targets,
 * masking, the "never throws" promise, and the "Send Email and Save Copy" Flow action.
 */
@IsTest
private class EmailCopyServiceTest {

    /** Creates one Account, two Contacts, one Case and one Lead used by the tests. */
    @TestSetup
    static void setup() {
        // A Customer account may have only one contact (org validation rule), so one account each
        Account acc = new Account(Name = 'Email Copy Account', RecordTypeId = customerRecordTypeId());
        Account second = new Account(Name = 'Email Copy Second', RecordTypeId = customerRecordTypeId());
        insert new List<Account>{ acc, second };
        insert new List<Contact>{
            new Contact(FirstName = 'Anu', LastName = 'Priya', Email = 'anu@example.com', AccountId = acc.Id),
            new Contact(FirstName = 'Bala', LastName = 'Murugan', Email = 'bala@example.com', AccountId = second.Id)
        };
        insert new Case(Subject = 'Email copy case', Status = 'New', AccountId = acc.Id);
        insert new Lead(LastName = 'Lead Person', Company = 'Lead Co', Email = 'lead@example.com', MobilePhone = '9000000001');
    }

    /** Returns the Customer Account record type Id if it exists (null otherwise). */
    private static Id customerRecordTypeId() {
        Schema.RecordTypeInfo info = Account.SObjectType.getDescribe().getRecordTypeInfosByDeveloperName().get('Customer');
        return info == null ? null : info.getRecordTypeId();
    }

    /** Builds a simple HTML email to one address. */
    private static Messaging.SingleEmailMessage newMail(String subject) {
        Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
        mail.setToAddresses(new List<String>{ 'someone@example.com' });
        mail.setSubject(subject);
        mail.setHtmlBody('<p>Hello</p>');
        return mail;
    }

    /** Returns the only saved copy with this subject. */
    private static EmailMessage copyWithSubject(String subject) {
        return [
            SELECT Id, ParentId, RelatedToId, Status, Incoming, ToAddress, HtmlBody, TextBody,
                   FromAddress, FromName, MessageDate
            FROM EmailMessage WHERE Subject = :subject
        ];
    }

    @IsTest
    static void caseUsesParentId() {
        Case c = [SELECT Id FROM Case LIMIT 1];
        Test.startTest();
        String error = EmailCopyService.saveCopy(newMail('Case mail'), c.Id, true);
        Test.stopTest();

        Assert.isNull(error, 'Copy should save without error');
        EmailMessage copy = copyWithSubject('Case mail');
        Assert.areEqual(c.Id, copy.ParentId, 'Case emails use ParentId');
        Assert.areEqual(EmailCopyService.STATUS_SENT, copy.Status, 'Sent email has Status 3');
        Assert.isFalse(copy.Incoming, 'Copy is outgoing');
        Assert.areEqual('someone@example.com', copy.ToAddress);
        Assert.areEqual('<p>Hello</p>', copy.HtmlBody);
        Assert.areEqual(UserInfo.getUserEmail(), copy.FromAddress);
        Assert.areEqual(UserInfo.getName(), copy.FromName);
        Assert.isNotNull(copy.MessageDate);
    }

    @IsTest
    static void otherObjectUsesRelatedToId() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
        mail.setToAddresses(new List<String>{ 'a@example.com', 'b@example.com' });
        mail.setCcAddresses(new List<String>{ 'cc@example.com' });
        mail.setSubject('Account mail');
        mail.setPlainTextBody('Plain body');
        mail.setSenderDisplayName('Sales Team');
        mail.setReplyTo('sales@example.com');

        Test.startTest();
        String error = EmailCopyService.saveCopy(mail, acc.Id, true);
        Test.stopTest();

        Assert.isNull(error);
        EmailMessage copy = copyWithSubject('Account mail');
        Assert.areEqual(acc.Id, copy.RelatedToId, 'Non-Case records use RelatedToId');
        Assert.isNull(copy.ParentId);
        Assert.areEqual('a@example.com; b@example.com', copy.ToAddress);
        Assert.areEqual('Plain body', copy.TextBody, 'Falls back to the plain-text body');
        Assert.areEqual('Sales Team', copy.FromName);
        Assert.areEqual('sales@example.com', copy.FromAddress);
    }

    @IsTest
    static void contactRecordIsLinkedByRelation() {
        Contact anu = [SELECT Id FROM Contact WHERE Email = 'anu@example.com'];
        Test.startTest();
        String error = EmailCopyService.saveCopy(newMail('Contact mail'), anu.Id, true);
        Test.stopTest();

        Assert.isNull(error);
        EmailMessage copy = copyWithSubject('Contact mail');
        Assert.isNull(copy.RelatedToId, 'Contacts cannot be RelatedToId');
        List<EmailMessageRelation> links = [
            SELECT RelationId, RelationType FROM EmailMessageRelation
            WHERE EmailMessageId = :copy.Id AND RelationId = :anu.Id
        ];
        Assert.areEqual(1, links.size(), 'Exactly one link to the contact');
        Assert.areEqual('ToAddress', links[0].RelationType);
    }

    @IsTest
    static void failedSendIsSavedAsDraft() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        Test.startTest();
        String error = EmailCopyService.saveCopy(newMail('Failed mail'), acc.Id, false);
        Test.stopTest();

        Assert.isNull(error);
        Assert.areEqual(EmailCopyService.STATUS_DRAFT, copyWithSubject('Failed mail').Status, 'Failed send = Draft (5)');
    }

    @IsTest
    static void userTargetResolvesToUserEmail() {
        Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
        mail.setTargetObjectId(UserInfo.getUserId());
        mail.setSubject('User mail');
        mail.setHtmlBody('<p>Hi</p>');

        Test.startTest();
        String error = EmailCopyService.saveCopy(mail, null, true);
        Test.stopTest();

        Assert.isNull(error);
        EmailMessage copy = copyWithSubject('User mail');
        Assert.areEqual(UserInfo.getUserEmail(), copy.ToAddress, 'To = the target user email');
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :copy.Id AND RelationId = :UserInfo.getUserId()]);
    }

    @IsTest
    static void contactAndLeadTargetsAreLinked() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        Contact bala = [SELECT Id FROM Contact WHERE Email = 'bala@example.com'];
        Lead lead = [SELECT Id FROM Lead LIMIT 1];

        Messaging.SingleEmailMessage toContact = new Messaging.SingleEmailMessage();
        toContact.setTargetObjectId(bala.Id);
        toContact.setSubject('Target contact mail');
        toContact.setHtmlBody('<p>Hi</p>');
        Messaging.SingleEmailMessage toLead = new Messaging.SingleEmailMessage();
        toLead.setTargetObjectId(lead.Id);
        toLead.setSubject('Target lead mail');
        toLead.setHtmlBody('<p>Hi</p>');

        Test.startTest();
        Assert.isNull(EmailCopyService.saveCopy(toContact, acc.Id, true));
        Assert.isNull(EmailCopyService.saveCopy(toLead, null, true));
        Test.stopTest();

        EmailMessage contactCopy = copyWithSubject('Target contact mail');
        Assert.areEqual('bala@example.com', contactCopy.ToAddress);
        Assert.areEqual(acc.Id, contactCopy.RelatedToId, 'Still linked to the Account record');
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :contactCopy.Id AND RelationId = :bala.Id]);
        Assert.areEqual('lead@example.com', copyWithSubject('Target lead mail').ToAddress);
    }

    @IsTest
    static void orgWideSenderIsUsedAsFrom() {
        List<OrgWideEmailAddress> senders = [SELECT Id, Address, DisplayName FROM OrgWideEmailAddress LIMIT 1];
        if (senders.isEmpty()) {
            return; // the org has no org-wide address to test with
        }
        Messaging.SingleEmailMessage mail = newMail('Org wide mail');
        mail.setOrgWideEmailAddressId(senders[0].Id);

        Test.startTest();
        Assert.isNull(EmailCopyService.saveCopy(mail, null, true));
        Test.stopTest();

        EmailMessage copy = copyWithSubject('Org wide mail');
        Assert.areEqual(senders[0].Address, copy.FromAddress);
        Assert.areEqual(senders[0].DisplayName, copy.FromName);
    }

    @IsTest
    static void guestUserCanSaveCopyOnContact() {
        // The website login runs as the site guest user, who cannot see Contacts or org-wide addresses
        List<User> guests = [SELECT Id FROM User WHERE UserType = 'Guest' AND IsActive = true AND Name = 'Website Site Guest User' LIMIT 1];
        if (guests.isEmpty()) {
            return; // no website guest user in this org
        }
        Contact anu = [SELECT Id FROM Contact WHERE Email = 'anu@example.com'];
        List<OrgWideEmailAddress> senders = [SELECT Id FROM OrgWideEmailAddress LIMIT 1];
        Messaging.SingleEmailMessage mail = newMail('Guest mail');
        if (!senders.isEmpty()) {
            mail.setOrgWideEmailAddressId(senders[0].Id);
        }

        // The guest user needs the Website Email Copy permission set to publish the event
        PermissionSet ps = [SELECT Id FROM PermissionSet WHERE Name = 'Website_Email_Copy'];
        if ([SELECT COUNT() FROM PermissionSetAssignment WHERE AssigneeId = :guests[0].Id AND PermissionSetId = :ps.Id] == 0) {
            System.runAs(new User(Id = UserInfo.getUserId())) {
                insert new PermissionSetAssignment(AssigneeId = guests[0].Id, PermissionSetId = ps.Id);
            }
        }

        String error;
        Test.startTest();
        System.runAs(guests[0]) {
            error = EmailCopyService.saveCopy(mail, anu.Id, true);
        }
        Test.stopTest();

        // The guest cannot save EmailMessage itself; it must hand the copy over as an Email Copy
        // event without error. (Saving the event is tested in eventPathSavesCopyThroughTrigger.)
        Assert.isNull(error, 'Guest user must be able to hand over the copy: ' + error);
        Assert.areEqual(0, [SELECT COUNT() FROM Portal_Log__c WHERE Event__c = 'EMAIL_COPY_FAILED'], 'No copy failure');
    }

    @IsTest
    static void eventPathSavesCopyThroughTrigger() {
        Contact anu = [SELECT Id FROM Contact WHERE Email = 'anu@example.com'];
        EmailCopyService.useEventForTest = true;

        Test.startTest();
        String error = EmailCopyService.saveCopy(newMail('Event mail'), anu.Id, false);
        Assert.areEqual(0, [SELECT COUNT() FROM EmailMessage WHERE Subject = 'Event mail'], 'Not saved directly');
        Test.stopTest(); // delivers the platform event to EmailCopyTrigger

        Assert.isNull(error);
        EmailMessage copy = copyWithSubject('Event mail');
        Assert.areEqual(EmailCopyService.STATUS_DRAFT, copy.Status, 'Failed send stays Draft');
        Assert.areEqual('<p>Hello</p>', copy.HtmlBody);
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :copy.Id AND RelationId = :anu.Id]);
    }

    @IsTest
    static void sensitiveValuesAreMasked() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        Messaging.SingleEmailMessage mail = newMail('Your code 482913');
        mail.setHtmlBody('<p>Your login code is 482913</p>');

        Test.startTest();
        String error = EmailCopyService.saveCopy(mail, acc.Id, true, new List<String>{ '482913', '' });
        Test.stopTest();

        Assert.isNull(error);
        EmailMessage copy = copyWithSubject('Your code ******');
        Assert.areEqual('<p>Your login code is ******</p>', copy.HtmlBody, 'The code is never stored');
        Assert.isNull(EmailCopyService.maskValues(null, new List<String>{ 'x' }), 'Blank text stays blank');
    }

    @IsTest
    static void saveErrorDoesNotThrow() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        EmailCopyService.simulateSaveFailure = true;
        String error;
        Test.startTest();
        try {
            error = EmailCopyService.saveCopy(newMail('Broken mail'), acc.Id, true);
        } catch (Exception e) {
            Assert.fail('saveCopy must never throw: ' + e.getMessage());
        }
        Test.stopTest();

        Assert.isNotNull(error, 'A short message is returned instead');
        Assert.isTrue(error.startsWith('Email copy not saved'), error);
        Assert.areEqual(0, [SELECT COUNT() FROM EmailMessage WHERE Subject = 'Broken mail']);
    }

    @IsTest
    static void flowActionSendsAndSavesCopies() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        Contact anu = [SELECT Id FROM Contact WHERE Email = 'anu@example.com'];

        EmailCopyService.SendRequest toAddress = new EmailCopyService.SendRequest();
        toAddress.recordId = acc.Id;
        toAddress.toAddress = 'one@example.com, two@example.com';
        toAddress.subject = 'Flow mail';
        toAddress.htmlBody = '<p>From flow</p>';

        EmailCopyService.SendRequest toContact = new EmailCopyService.SendRequest();
        toContact.recordId = anu.Id;
        toContact.subject = 'Flow contact mail';
        toContact.htmlBody = '<p>Hi Anu</p>';

        Test.startTest();
        List<EmailCopyService.SendResult> results = EmailCopyService.sendAndSaveCopy(
            new List<EmailCopyService.SendRequest>{ toAddress, toContact }
        );
        Test.stopTest();

        Assert.areEqual(2, results.size());
        for (EmailCopyService.SendResult result : results) {
            Assert.isTrue(result.copySaved, 'Copy saved whether or not sending worked: ' + result.errorMessage);
        }
        // The saved status follows the real send result (sending may be blocked by Deliverability)
        EmailMessage first = copyWithSubject('Flow mail');
        Assert.areEqual(results[0].sent ? EmailCopyService.STATUS_SENT : EmailCopyService.STATUS_DRAFT, first.Status);
        Assert.areEqual('one@example.com; two@example.com', first.ToAddress);
        Assert.areEqual(acc.Id, first.RelatedToId);

        EmailMessage second = copyWithSubject('Flow contact mail');
        Assert.areEqual('anu@example.com', second.ToAddress, 'Contact used as recipient');
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :second.Id AND RelationId = :anu.Id]);
    }

    @IsTest
    static void flowActionWithTemplate() {
        Contact anu = [SELECT Id FROM Contact WHERE Email = 'anu@example.com'];
        // Email templates are setup objects: create them as the running user to avoid mixed DML
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert new EmailTemplate(
                Name = 'Email Copy Test Template', DeveloperName = 'Email_Copy_Test_Template',
                TemplateType = 'text', FolderId = UserInfo.getUserId(), IsActive = true,
                Subject = 'Template subject', Body = 'Template body'
            );
        }
        EmailCopyService.SendRequest request = new EmailCopyService.SendRequest();
        request.recordId = anu.Id;
        request.emailTemplateApiName = 'Email_Copy_Test_Template';

        Test.startTest();
        EmailCopyService.SendResult result = EmailCopyService.sendAndSaveCopy(
            new List<EmailCopyService.SendRequest>{ request }
        )[0];
        Test.stopTest();

        Assert.isTrue(result.copySaved, 'Copy saved: ' + result.errorMessage);
        EmailMessage copy = copyWithSubject('Template subject');
        Assert.isTrue(copy.TextBody.contains('Template body'), 'Rendered template body is saved');
    }

    @IsTest
    static void flowActionReportsBadInput() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Email Copy Account'];
        EmailCopyService.SendRequest noRecipient = new EmailCopyService.SendRequest();
        noRecipient.recordId = acc.Id;
        noRecipient.subject = 'No recipient mail';
        noRecipient.htmlBody = '<p>x</p>';

        EmailCopyService.SendRequest badTemplate = new EmailCopyService.SendRequest();
        badTemplate.toAddress = 'x@example.com';
        badTemplate.subject = 'Bad template mail';
        badTemplate.emailTemplateApiName = 'Does_Not_Exist';

        Test.startTest();
        List<EmailCopyService.SendResult> results = EmailCopyService.sendAndSaveCopy(
            new List<EmailCopyService.SendRequest>{ noRecipient, badTemplate }
        );
        Test.stopTest();

        Assert.isFalse(results[0].sent);
        Assert.isTrue(results[0].errorMessage.contains('No recipient'), results[0].errorMessage);
        Assert.isFalse(results[1].sent);
        Assert.isTrue(results[1].errorMessage.contains('Does_Not_Exist'), results[1].errorMessage);
        Assert.areEqual(EmailCopyService.STATUS_DRAFT, copyWithSubject('No recipient mail').Status, 'Attempt kept as Draft');
        Assert.areEqual(EmailCopyService.STATUS_DRAFT, copyWithSubject('Bad template mail').Status, 'Attempt kept as Draft');
    }

    @IsTest
    static void flowActionSaveFailureIsReported() {
        EmailCopyService.simulateSaveFailure = true;
        EmailCopyService.SendRequest request = new EmailCopyService.SendRequest();
        request.toAddress = 'x@example.com';
        request.subject = 'Unsaved flow mail';
        request.htmlBody = '<p>x</p>';

        Test.startTest();
        EmailCopyService.SendResult result = EmailCopyService.sendAndSaveCopy(
            new List<EmailCopyService.SendRequest>{ request }
        )[0];
        Test.stopTest();

        Assert.isFalse(result.copySaved);
        Assert.isTrue(result.errorMessage.contains('Email copy not saved'), result.errorMessage);
    }
}