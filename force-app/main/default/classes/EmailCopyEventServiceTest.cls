/**
 * Tests for EmailCopyEventService: an Email Copy event becomes an EmailMessage linked to its
 * record and to the person it was sent to.
 */
@IsTest
private class EmailCopyEventServiceTest {

    /** One Customer Account with one Contact. */
    @TestSetup
    static void setup() {
        Schema.RecordTypeInfo customer = Account.SObjectType.getDescribe().getRecordTypeInfosByDeveloperName().get('Customer');
        Account acc = new Account(Name = 'Event Account', RecordTypeId = customer == null ? null : customer.getRecordTypeId());
        insert acc;
        insert new Contact(LastName = 'Event Person', Email = 'event@example.com', AccountId = acc.Id);
    }

    /** Builds one wrapped event, like the Flow passes it. */
    private static EmailCopyEventService.Request request(Email_Copy__e copyEvent) {
        EmailCopyEventService.Request r = new EmailCopyEventService.Request();
        r.copyEvent = copyEvent;
        return r;
    }

    @IsTest
    static void eventIsSavedOnContact() {
        Contact c = [SELECT Id FROM Contact LIMIT 1];
        Email_Copy__e copyEvent = new Email_Copy__e(
            Subject__c = 'Your login code: 123456', Html_Body__c = '<p>123456</p>', Text_Body__c = 'Code 123456',
            To_Address__c = 'event@example.com', From_Name__c = 'Portal', From_Address__c = 'portal@example.com',
            Record_Id__c = c.Id, Sent__c = true
        );

        Test.startTest();
        EmailCopyEventService.saveFromEvents(new List<EmailCopyEventService.Request>{ request(copyEvent) });
        Test.stopTest();

        EmailMessage copy = [SELECT Id, Subject, HtmlBody, ToAddress, FromName, FromAddress, Status
                             FROM EmailMessage WHERE Subject = 'Your login code: 123456'];
        Assert.areEqual('<p>123456</p>', copy.HtmlBody, 'Full body is kept');
        Assert.areEqual('event@example.com', copy.ToAddress);
        Assert.areEqual('Portal', copy.FromName);
        Assert.areEqual('portal@example.com', copy.FromAddress);
        Assert.areEqual(EmailCopyService.STATUS_SENT, copy.Status);
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :copy.Id AND RelationId = :c.Id]);
    }

    @IsTest
    static void targetPersonIsLinkedAndBadIdsIgnored() {
        Contact c = [SELECT Id FROM Contact LIMIT 1];
        Email_Copy__e copyEvent = new Email_Copy__e(
            Subject__c = 'Target mail', Text_Body__c = 'Hi', Person_Id__c = c.Id,
            Record_Id__c = 'not-an-id', Sent__c = false
        );

        Test.startTest();
        EmailCopyEventService.saveFromEvents(new List<EmailCopyEventService.Request>{ request(copyEvent) });
        Test.stopTest();

        EmailMessage copy = [SELECT Id, ToAddress, Status, TextBody FROM EmailMessage WHERE Subject = 'Target mail'];
        Assert.areEqual('event@example.com', copy.ToAddress, 'Target contact email is used as To');
        Assert.areEqual(EmailCopyService.STATUS_DRAFT, copy.Status);
        Assert.areEqual('Hi', copy.TextBody);
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :copy.Id AND RelationId = :c.Id]);
        Assert.isNull(EmailCopyEventService.toId(''), 'Blank text = no Id');
    }

    @IsTest
    static void publishedEventIsSavedByTrigger() {
        Contact c = [SELECT Id FROM Contact LIMIT 1];
        Test.startTest();
        EventBus.publish(new Email_Copy__e(Subject__c = 'Trigger mail', Html_Body__c = '<p>Hi</p>', Record_Id__c = c.Id, Sent__c = true,
            From_Name__c = 'Portal', From_Address__c = 'portal@example.com', To_Address__c = 'event@example.com'));
        Test.stopTest(); // delivers the event to EmailCopyTrigger

        EmailMessage copy = [SELECT Id FROM EmailMessage WHERE Subject = 'Trigger mail'];
        Assert.areEqual(1, [SELECT COUNT() FROM EmailMessageRelation WHERE EmailMessageId = :copy.Id AND RelationId = :c.Id]);
    }

    @IsTest
    static void saveErrorsAreOnlyLogged() {
        EmailCopyService.simulateSaveFailure = true;
        Email_Copy__e copyEvent = new Email_Copy__e(Subject__c = 'Broken event mail', Sent__c = true);
        Test.startTest();
        EmailCopyEventService.saveFromEvents(new List<EmailCopyEventService.Request>{ request(copyEvent) });
        Test.stopTest();
        Assert.areEqual(0, [SELECT COUNT() FROM EmailMessage WHERE Subject = 'Broken event mail'], 'Nothing saved, nothing thrown');
    }
}