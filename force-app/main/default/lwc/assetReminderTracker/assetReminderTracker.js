import { LightningElement, api, wire } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';

import FIELD_15 from '@salesforce/schema/Asset.X15_Day_Reminder_Sent__c';
import FIELD_10 from '@salesforce/schema/Asset.X10_Day_Reminder_Sent__c';
import FIELD_7 from '@salesforce/schema/Asset.X7_Day_Reminder_Sent__c';
import FIELD_5 from '@salesforce/schema/Asset.X5_Day_Reminder_Sent__c';
import FIELD_3 from '@salesforce/schema/Asset.X3_Day_Reminder_Sent__c';
import FIELD_1 from '@salesforce/schema/Asset.X1_Day_Reminder_Sent__c';

const FIELDS = [
    FIELD_15,
    FIELD_10,
    FIELD_7,
    FIELD_5,
    FIELD_3,
    FIELD_1
];

export default class AssetReminderTracker extends LightningElement {

    @api recordId;

    reminderValues = {};

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredAsset({ error, data }) {

        if (data) {
            this.reminderValues = {
                15: data.fields.X15_Day_Reminder_Sent__c.value,
                10: data.fields.X10_Day_Reminder_Sent__c.value,
                7: data.fields.X7_Day_Reminder_Sent__c.value,
                5: data.fields.X5_Day_Reminder_Sent__c.value,
                3: data.fields.X3_Day_Reminder_Sent__c.value,
                1: data.fields.X1_Day_Reminder_Sent__c.value
            };
        } else if (error) {
            console.error('Error loading Asset reminders:', error);
        }
    }

    get reminders() {

        const milestones = [15, 10, 7, 5, 3, 1];

        return milestones.map((day, index) => {

            const completed = this.reminderValues[day] === true;

            return {
                day,
                label: `${day} ${day === 1 ? 'Day' : 'Days'}`,
                completed,
                isLast: index === milestones.length - 1,

                circleClass: completed
                    ? 'circle completed'
                    : 'circle pending',

                connectorClass: completed
                    ? 'connector completed'
                    : 'connector',

                status: completed ? 'Completed' : 'Pending',

                statusClass: completed
                    ? 'status completed-text'
                    : 'status pending-text'
            };
        });
    }
}