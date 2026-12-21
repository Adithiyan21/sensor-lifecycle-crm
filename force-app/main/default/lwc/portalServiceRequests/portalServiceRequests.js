import { LightningElement, api } from 'lwc';
import createServiceRequest from '@salesforce/apex/CustomerPortalController.createServiceRequest';
import { formatDate, pillClass, reduceError } from 'c/portalUtils';

const ENDED = ['Expired', 'Cancelled'];
const VIEWS = [
    { id: 'open', label: 'Open' },
    { id: 'closed', label: 'Closed' },
    { id: 'all', label: 'All' }
];

export default class PortalServiceRequests extends LightningElement {
    @api data;

    assetId;
    category;
    subject = '';
    description = '';
    submitting = false;
    formError;
    success;
    view = 'open';

    @api
    get preselectAssetId() {
        return this._preselect;
    }
    set preselectAssetId(value) {
        this._preselect = value;
        if (value) {
            this.assetId = value;
            this.success = undefined;
        }
    }

    // ----- form options

    get assetOptions() {
        return (this.data?.assets || [])
            .filter((a) => !ENDED.includes(a.status))
            .map((a) => ({
                label: `${a.productName || a.name} · ${a.serialNumber || a.name}`,
                value: a.id
            }));
    }
    get hasAssets() { return this.assetOptions.length > 0; }

    get categoryOptions() {
        return (this.data?.categories || []).map((c) => ({ label: c.label, value: c.value }));
    }

    get selectedAsset() {
        const a = (this.data?.assets || []).find((x) => x.id === this.assetId);
        if (!a) return null;
        return {
            product: a.productName || a.name,
            serial: a.serialNumber || '—',
            status: a.status || '—',
            pill: pillClass(a.status),
            expires: formatDate(a.expiryDate)
        };
    }

    get subjectCount() { return `${this.subject.length}/255`; }
    get submitLabel() { return this.submitting ? 'Submitting…' : 'Submit request'; }

    // ----- request list

    get views() {
        const cases = this.data?.cases || [];
        const counts = {
            open: cases.filter((c) => !c.isClosed).length,
            closed: cases.filter((c) => c.isClosed).length,
            all: cases.length
        };
        return VIEWS.map((v) => ({
            ...v,
            text: `${v.label} (${counts[v.id]})`,
            cls: v.id === this.view ? 'chip is-active' : 'chip',
            pressed: v.id === this.view ? 'true' : 'false'
        }));
    }

    get requests() {
        return (this.data?.cases || [])
            .filter((c) => (this.view === 'open' ? !c.isClosed : this.view === 'closed' ? c.isClosed : true))
            .map((c) => ({
                ...c,
                subjectText: c.subject || '(No subject)',
                created: formatDate(c.createdDate),
                updated: formatDate(c.lastModifiedDate),
                pill: pillClass(c.status),
                assetText: [c.productName || c.assetName, c.serialNumber].filter(Boolean).join(' · ') || 'No sensor linked',
                hasVisit: !!c.workOrderStatus,
                visitPill: pillClass(c.workOrderStatus)
            }));
    }
    get hasRequests() { return this.requests.length > 0; }
    get hasAnyCase() { return (this.data?.cases || []).length > 0; }

    // ----- handlers

    handleAsset(event) { this.assetId = event.detail.value; }
    handleCategory(event) { this.category = event.detail.value; }
    handleSubject(event) { this.subject = event.target.value || ''; }
    handleDescription(event) { this.description = event.target.value || ''; }
    handleView(event) { this.view = event.currentTarget.dataset.id; }

    async handleSubmit(event) {
        event.preventDefault();
        this.formError = undefined;
        this.success = undefined;

        const fields = [...this.template.querySelectorAll('lightning-combobox, lightning-input, lightning-textarea')];
        const valid = fields.reduce((ok, f) => f.reportValidity() && ok, true);
        if (!valid) return;

        this.submitting = true;
        try {
            // Only the selected asset Id and typed text are sent; the server verifies ownership and sets Account/Contact.
            const result = await createServiceRequest({
                assetId: this.assetId,
                category: this.category,
                subject: this.subject.trim(),
                description: this.description.trim()
            });
            this.success = result?.caseNumber ? `Request ${result.caseNumber} submitted. Our team will be in touch shortly.` : 'Your request was submitted.';
            this.subject = '';
            this.description = '';
            this.category = undefined;
            this.assetId = undefined;
            this.view = 'open';
            this.dispatchEvent(new CustomEvent('requestcreated'));
        } catch (e) {
            this.formError = reduceError(e);
        } finally {
            this.submitting = false;
        }
    }
}
