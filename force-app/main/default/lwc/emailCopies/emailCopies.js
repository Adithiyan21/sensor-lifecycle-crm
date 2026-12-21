import { LightningElement, api, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { refreshApex } from '@salesforce/apex';
import getEmails from '@salesforce/apex/EmailCopyController.getEmails';
import getAllEmails from '@salesforce/apex/EmailCopyController.getAllEmails';
import getEmailBody from '@salesforce/apex/EmailCopyController.getEmailBody';

/**
 * "Emails sent" panel.
 * - On a record page (recordId is set): shows that record's saved email copies.
 *   On a Contact page this is only the emails sent to that Contact.
 * - Anywhere else (App Page, Home Page, "Sent Emails" tab): shows the newest emails in the org.
 * Click a row to open the email record; click the eye icon to preview the body.
 */
export default class EmailCopies extends NavigationMixin(LightningElement) {
    /** Set automatically by Salesforce on record pages. */
    @api recordId;

    /** How many emails to show when there is no record (App/Home page or tab). */
    @api maxRows = 50;

    /** Used only when there is no recordId; while undefined, the getAllEmails wire does not run. */
    allEmailsLimit;

    emails = [];
    errorMessage;
    isLoading = true;
    wiredResult; // kept so the Refresh button can reload the same wire

    // Preview window state
    isPreviewOpen = false;
    isPreviewLoading = false;
    previewSubject;
    previewBody;
    previewError;

    /**
     * Runs when the component is added to the page. With no recordId we switch to "all emails"
     * mode by giving the getAllEmails wire its limit.
     */
    connectedCallback() {
        if (!this.recordId) {
            const size = parseInt(this.maxRows, 10);
            this.allEmailsLimit = size > 0 ? size : 50;
        }
    }

    /** Record mode: emails of this record. Runs only when recordId has a value. */
    @wire(getEmails, { recordId: '$recordId' })
    wiredRecordEmails(result) {
        this.handleResult(result);
    }

    /** Tab / App / Home mode: newest emails in the org. Runs only when allEmailsLimit has a value. */
    @wire(getAllEmails, { limitSize: '$allEmailsLimit' })
    wiredAllEmails(result) {
        this.handleResult(result);
    }

    /**
     * Stores the data or the error coming back from either wire. Ignores the first empty call
     * that a wire makes before it has any data.
     */
    handleResult(result) {
        const { data, error } = result;
        if (data === undefined && error === undefined) {
            return;
        }
        this.wiredResult = result;
        this.isLoading = false;
        if (data) {
            this.emails = data.map((email) => ({
                ...email,
                subject: email.subject || '(no subject)',
                statusLabel: email.sent ? 'Sent' : 'Not sent',
                statusClass: email.sent ? 'slds-badge slds-theme_success' : 'slds-badge',
                ariaLabel: `Open email: ${email.subject || '(no subject)'}`
            }));
            this.errorMessage = undefined;
        } else {
            this.emails = [];
            this.errorMessage = this.readError(error);
        }
    }

    /** Turns an Apex/LDS error into one readable sentence. */
    readError(error) {
        if (error && error.body && error.body.message) {
            return error.body.message;
        }
        if (error && error.message) {
            return error.message;
        }
        return 'Unknown error';
    }

    /** Number shown in the badge next to the title. */
    get count() {
        return this.emails.length;
    }

    /** True when loading is done, there is no error and there are emails to show. */
    get hasEmails() {
        return !this.isLoading && !this.errorMessage && this.emails.length > 0;
    }

    /** True when loading is done, there is no error and the list is empty. */
    get isEmpty() {
        return !this.isLoading && !this.errorMessage && this.emails.length === 0;
    }

    /** Reloads the list from the server (bypasses the browser cache). */
    handleRefresh() {
        if (this.wiredResult) {
            this.isLoading = true;
            refreshApex(this.wiredResult).finally(() => {
                this.isLoading = false;
            });
        }
    }

    /** Row click: open the EmailMessage record page so the full email can be read. */
    handleOpen(event) {
        const emailId = event.currentTarget.dataset.id;
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: {
                recordId: emailId,
                objectApiName: 'EmailMessage',
                actionName: 'view'
            }
        });
    }

    /** Keyboard support for rows: Enter or Space opens the email, like a click. */
    handleRowKeydown(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.handleOpen(event);
        }
    }

    /** Preview button: load the saved body and show it in a modal window. */
    async handlePreview(event) {
        const emailId = event.currentTarget.dataset.id;
        const email = this.emails.find((row) => row.id === emailId);
        this.previewSubject = email ? email.subject : '';
        this.previewBody = undefined;
        this.previewError = undefined;
        this.isPreviewOpen = true;
        this.isPreviewLoading = true;
        try {
            const body = await getEmailBody({ emailId });
            this.previewBody = body || '<p>(empty body)</p>';
        } catch (error) {
            this.previewError = this.readError(error);
        } finally {
            this.isPreviewLoading = false;
        }
    }

    /** Close button / Escape key: hide the preview window. */
    closePreview() {
        this.isPreviewOpen = false;
    }

    /** Escape closes the preview window. */
    handleModalKeydown(event) {
        if (event.key === 'Escape') {
            this.closePreview();
        }
    }
}