/**
 * Saves "Email Copy" platform events as EmailMessage records.
 * Runs as an internal user (see PlatformEventSubscriberConfig "Email Copy Subscriber"), because the
 * website guest user who publishes these events is not allowed to save EmailMessage records.
 * All logic is in EmailCopyEventService.
 */
trigger EmailCopyTrigger on Email_Copy__e (after insert) {
    EmailCopyEventService.saveEvents(Trigger.new);
}