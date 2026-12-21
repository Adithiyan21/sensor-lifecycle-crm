import { LightningElement, api } from 'lwc';

const dash = (v) => (v === null || v === undefined || v === '' ? '—' : v);

export default class PortalProfile extends LightningElement {
    @api data;
    @api supportPhone;
    @api supportEmail;

    get c() {
        return this.data?.customer || {};
    }
    get initials() {
        const n = this.c.contactName || this.c.accountName || '';
        return n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '•';
    }
    get displayName() { return this.c.contactName || 'Customer'; }
    get subtitle() {
        return [this.c.title, this.c.accountName].filter(Boolean).join(' · ');
    }

    get contactRows() {
        return [
            { key: 'name', label: 'Full name', value: dash(this.c.contactName) },
            { key: 'title', label: 'Title', value: dash(this.c.title) },
            { key: 'email', label: 'Email', value: dash(this.c.email) },
            { key: 'phone', label: 'Phone', value: dash(this.c.phone) },
            { key: 'mobile', label: 'Mobile', value: dash(this.c.mobile) },
            { key: 'address', label: 'Mailing address', value: dash(this.c.mailingAddress) }
        ];
    }
    get accountRows() {
        return [
            { key: 'name', label: 'Account name', value: dash(this.c.accountName) },
            { key: 'type', label: 'Account type', value: dash(this.c.accountType) },
            { key: 'status', label: 'Status', value: dash(this.c.accountStatus) },
            { key: 'phone', label: 'Phone', value: dash(this.c.accountPhone) },
            { key: 'gst', label: 'GST number', value: dash(this.c.gstNumber) },
            { key: 'address', label: 'Billing address', value: dash(this.c.billingAddress) }
        ];
    }
    get phoneHref() { return `tel:${(this.supportPhone || '').replace(/\s+/g, '')}`; }
    get mailHref() { return `mailto:${this.supportEmail || ''}`; }
}
