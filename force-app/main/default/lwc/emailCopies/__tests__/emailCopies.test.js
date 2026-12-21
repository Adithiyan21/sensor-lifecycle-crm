import { createElement } from 'lwc';
import EmailCopies from 'c/emailCopies';
import getEmails from '@salesforce/apex/EmailCopyController.getEmails';
import getAllEmails from '@salesforce/apex/EmailCopyController.getAllEmails';
import getEmailBody from '@salesforce/apex/EmailCopyController.getEmailBody';

// Navigation mock that remembers the last page reference passed to Navigate
const mockNavigate = jest.fn();
jest.mock(
    'lightning/navigation',
    () => {
        const Navigate = Symbol('Navigate');
        const NavigationMixin = (Base) =>
            class extends Base {
                [Navigate](pageReference) {
                    mockNavigate(pageReference);
                }
            };
        NavigationMixin.Navigate = Navigate;
        return { NavigationMixin };
    },
    { virtual: true }
);

// Apex wires become test adapters we can push data or errors into
jest.mock(
    '@salesforce/apex/EmailCopyController.getEmails',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/EmailCopyController.getAllEmails',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/apex/EmailCopyController.getEmailBody', () => ({ default: jest.fn() }), { virtual: true });

const RECORD_ID = '003000000000001AAA';
const EMAILS = [
    { id: '02s000000000001AAA', subject: 'Welcome', toAddress: 'anu@example.com', sentOn: '2026-12-15T10:00:00.000Z', sent: true },
    { id: '02s000000000002AAA', subject: 'Retry', toAddress: 'anu@example.com', sentOn: '2026-12-14T10:00:00.000Z', sent: false }
];

/** Creates the component (optionally on a record page) and adds it to the document. */
function createComponent(recordId) {
    const element = createElement('c-email-copies', { is: EmailCopies });
    if (recordId) {
        element.recordId = recordId;
    }
    document.body.appendChild(element);
    return element;
}

/** Waits for the component to re-render. */
function flushPromises() {
    return Promise.resolve().then(() => Promise.resolve());
}

describe('c-email-copies', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('renders the list with subject, To, date and Sent / Not sent pills', async () => {
        const element = createComponent(RECORD_ID);
        getEmails.emit(EMAILS);
        await flushPromises();

        const rows = element.shadowRoot.querySelectorAll('.email-row');
        expect(rows.length).toBe(2);
        expect(rows[0].textContent).toContain('Welcome');
        expect(rows[0].textContent).toContain('anu@example.com');
        expect(rows[0].querySelector('lightning-formatted-date-time').value).toBe(EMAILS[0].sentOn);
        expect(rows[0].querySelector('.slds-badge').textContent).toBe('Sent');
        expect(rows[0].querySelector('.slds-theme_success')).not.toBeNull();
        expect(rows[1].querySelector('.slds-badge').textContent).toBe('Not sent');
        expect(rows[1].querySelector('.slds-theme_success')).toBeNull();
        expect(element.shadowRoot.querySelector('lightning-badge[data-id="count"]').label).toBe(2);
        // Record page asks for this record's emails
        expect(getEmails.getLastConfig()).toEqual({ recordId: RECORD_ID });
    });

    it('shows all org emails when there is no recordId', async () => {
        const element = createComponent();
        await flushPromises();
        expect(getAllEmails.getLastConfig()).toEqual({ limitSize: 50 });

        getAllEmails.emit([EMAILS[0]]);
        await flushPromises();
        expect(element.shadowRoot.querySelectorAll('.email-row').length).toBe(1);
    });

    it('shows the empty state', async () => {
        const element = createComponent(RECORD_ID);
        getEmails.emit([]);
        await flushPromises();

        const empty = element.shadowRoot.querySelector('[data-id="empty"]');
        expect(empty.textContent).toBe('No emails yet');
        expect(element.shadowRoot.querySelector('.email-row')).toBeNull();
    });

    it('shows the error state', async () => {
        const element = createComponent(RECORD_ID);
        getEmails.error({ message: 'Insufficient access' });
        await flushPromises();

        const error = element.shadowRoot.querySelector('[data-id="error"]');
        expect(error).not.toBeNull();
        expect(error.textContent).toContain('Insufficient access');
        expect(element.shadowRoot.querySelector('[data-id="empty"]')).toBeNull();
    });

    it('opens the email record on click and on Enter', async () => {
        const element = createComponent(RECORD_ID);
        getEmails.emit(EMAILS);
        await flushPromises();

        const row = element.shadowRoot.querySelector('.email-row');
        row.click();
        expect(mockNavigate).toHaveBeenCalledWith({
            type: 'standard__recordPage',
            attributes: { recordId: EMAILS[0].id, objectApiName: 'EmailMessage', actionName: 'view' }
        });

        row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        expect(mockNavigate).toHaveBeenCalledTimes(2);

        row.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
        expect(mockNavigate).toHaveBeenCalledTimes(2);
    });

    it('previews the email body in a modal and closes it', async () => {
        getEmailBody.mockResolvedValue('<p>Hello Anu</p>');
        const element = createComponent(RECORD_ID);
        getEmails.emit(EMAILS);
        await flushPromises();

        element.shadowRoot.querySelector('lightning-button-icon[title="Preview"]').click();
        await flushPromises();
        await flushPromises();

        expect(getEmailBody).toHaveBeenCalledWith({ emailId: EMAILS[0].id });
        const modal = element.shadowRoot.querySelector('section[role="dialog"]');
        expect(modal).not.toBeNull();
        expect(modal.querySelector('h2').textContent).toBe('Welcome');
        expect(modal.querySelector('lightning-formatted-rich-text').value).toBe('<p>Hello Anu</p>');

        modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flushPromises();
        expect(element.shadowRoot.querySelector('section[role="dialog"]')).toBeNull();
    });

    it('refreshes the list after an error', async () => {
        const element = createComponent(RECORD_ID);
        getEmails.error();
        await flushPromises();
        expect(element.shadowRoot.querySelector('[data-id="error"]').textContent).toContain('internal server error');

        element.shadowRoot.querySelector('lightning-button-icon[title="Refresh"]').click();
        await flushPromises();
        expect(element.shadowRoot.querySelector('lightning-spinner')).toBeNull();
    });

    it('shows a preview error', async () => {
        getEmailBody.mockRejectedValue({ body: { message: 'No access to email' } });
        const element = createComponent(RECORD_ID);
        getEmails.emit(EMAILS);
        await flushPromises();

        element.shadowRoot.querySelector('lightning-button-icon[title="Preview"]').click();
        await flushPromises();
        await flushPromises();

        const modal = element.shadowRoot.querySelector('section[role="dialog"]');
        expect(modal.textContent).toContain('No access to email');
    });
});
