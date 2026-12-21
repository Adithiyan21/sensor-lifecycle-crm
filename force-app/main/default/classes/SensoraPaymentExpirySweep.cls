/**
 * Safety net for payment link expiry. Runs every 15 minutes and marks any
 * Link Generated payment whose Link Expiry Date has passed as Expired, in case
 * both the Razorpay webhook and the flow's scheduled path were missed.
 *
 * Schedule (run once, as an admin, in Anonymous Apex):
 *   SensoraPaymentExpirySweep.scheduleEvery15Minutes();
 */
public without sharing class SensoraPaymentExpirySweep implements Schedulable {

    public void execute(SchedulableContext ctx) {
        SensoraPaymentLifecycle.expireAllOverdueLinks();
    }

    public static void scheduleEvery15Minutes() {
        for (Integer minute : new List<Integer>{ 0, 15, 30, 45 }) {
            String name = 'Sensora Payment Expiry Sweep :' + String.valueOf(minute).leftPad(2, '0');
            if ([SELECT COUNT() FROM CronTrigger WHERE CronJobDetail.Name = :name] == 0) {
                System.schedule(name, '0 ' + minute + ' * * * ?', new SensoraPaymentExpirySweep());
            }
        }
    }
}