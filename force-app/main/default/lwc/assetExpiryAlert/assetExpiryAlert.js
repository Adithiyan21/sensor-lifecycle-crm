import { LightningElement, api, wire } from 'lwc';

import { getRecord, getFieldValue } from 'lightning/uiRecordApi';

import USAGE_END_DATE from '@salesforce/schema/Asset.UsageEndDate';
import DAYS_TO_EXPIRY from '@salesforce/schema/Asset.Days_to_Expiry__c';

const FIELDS = [
    USAGE_END_DATE,
    DAYS_TO_EXPIRY
];

export default class AssetExpiryAlert extends LightningElement {

    @api recordId;

    expiryDate;
    daysToExpiry;

    timer;

    days = '00';
    hours = '00';
    minutes = '00';
    seconds = '00';

    status = 'Loading';

    message = 'Loading expiry information...';

    @wire(getRecord, {
        recordId: '$recordId',
        fields: FIELDS
    })
    wiredAsset({ data, error }) {

        if (data) {

            this.expiryDate = getFieldValue(data, USAGE_END_DATE);

            this.daysToExpiry = getFieldValue(data, DAYS_TO_EXPIRY);

            if (this.timer) {
                clearInterval(this.timer);
                this.timer = null;
            }

            if (!this.expiryDate) {

                this.status = 'Unavailable';

                this.message = 'Expiry date is not available.';

                this.resetCountdown();

                return;
            }

            this.updateCountdown();

            if (this.status !== 'Expired') {

                this.timer = setInterval(() => {

                    this.updateCountdown();

                }, 1000);

            }

        } else if (error) {

            this.status = 'Unavailable';

            this.message = 'Unable to load asset expiry information.';

        }
    }

    updateCountdown() {

        const expiry = new Date(
            this.expiryDate + 'T23:59:59'
        ).getTime();

        const remaining = expiry - Date.now();

        if (remaining <= 0) {

            this.resetCountdown();

            this.status = 'Expired';

            this.message = 'This asset has expired. Contact the customer.';

            if (this.timer) {
                clearInterval(this.timer);
                this.timer = null;
            }

            return;
        }

        const totalSeconds = Math.floor(remaining / 1000);

        this.days = String(
            Math.floor(totalSeconds / 86400)
        ).padStart(2, '0');

        this.hours = String(
            Math.floor((totalSeconds % 86400) / 3600)
        ).padStart(2, '0');

        this.minutes = String(
            Math.floor((totalSeconds % 3600) / 60)
        ).padStart(2, '0');

        this.seconds = String(
            totalSeconds % 60
        ).padStart(2, '0');

        if (remaining <= 30 * 86400000) {

            this.status = 'Warning';

            this.message =
                'Expiry is approaching! Contact the customer for renewal.';

        } else {

            this.status = 'Active';

            this.message =
                'Asset is active. No immediate action required.';

        }
    }

    resetCountdown() {

        this.days = '00';
        this.hours = '00';
        this.minutes = '00';
        this.seconds = '00';

    }

    get isExpired() {
        return this.status === 'Expired';
    }

    get isWarning() {
        return this.status === 'Warning';
    }

    get isActive() {
        return this.status === 'Active';
    }

    get statusClass() {

        if (this.isExpired) {
            return 'status expired';
        }

        if (this.isWarning) {
            return 'status warning';
        }

        if (this.isActive) {
            return 'status active';
        }

        return 'status unavailable';
    }

    get messageClass() {

        if (this.isExpired) {
            return 'message expired-message';
        }

        if (this.isWarning) {
            return 'message warning-message';
        }

        if (this.isActive) {
            return 'message active-message';
        }

        return 'message unavailable-message';
    }

    get alertTitle() {

        if (this.isExpired) {
            return 'EXPIRED';
        }

        if (this.isWarning) {
            return 'WARNING';
        }

        if (this.isActive) {
            return 'ACTIVE';
        }

        return 'EXPIRY INFORMATION';
    }

    disconnectedCallback() {

        if (this.timer) {

            clearInterval(this.timer);

            this.timer = null;

        }
    }
}