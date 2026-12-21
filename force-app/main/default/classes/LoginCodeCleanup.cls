/** Daily cleanup: deletes login codes and portal sessions that expired (or were revoked) more than 1 day ago. */
public with sharing class LoginCodeCleanup implements Schedulable {
    public static final String JOB_NAME = 'Login Code Cleanup';
    public static final String CRON_DAILY_2AM = '0 0 2 * * ?';

    public void execute(SchedulableContext ctx) {
        run();
    }

    public static void run() {
        Datetime cutoff = System.now().addDays(-1);
        Database.delete([SELECT Id FROM Login_Code__c WHERE Expires_At__c < :cutoff WITH SYSTEM_MODE LIMIT 5000], AccessLevel.SYSTEM_MODE);
        Database.delete([SELECT Id FROM Portal_Session__c
                WHERE Expires_At__c < :cutoff OR (Revoked__c = true AND LastModifiedDate < :cutoff) WITH SYSTEM_MODE LIMIT 5000], AccessLevel.SYSTEM_MODE);
    }

    public static Id scheduleDaily() {
        return System.schedule(JOB_NAME, CRON_DAILY_2AM, new LoginCodeCleanup());
    }
}
