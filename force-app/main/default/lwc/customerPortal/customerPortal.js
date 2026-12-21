import { LightningElement, api } from 'lwc';
import getPortalData from '@salesforce/apex/CustomerPortalController.getPortalData';
import { reduceError } from 'c/portalUtils';

const SECTIONS = [
    { id: 'dashboard', label: 'Dashboard', icon: 'utility:home', blurb: 'Overview of your sensors and requests' },
    { id: 'assets', label: 'My Assets', icon: 'utility:pulse', blurb: 'Sensors registered to your account' },
    { id: 'orders', label: 'Purchase History', icon: 'utility:cart', blurb: 'Your orders and purchased products' },
    { id: 'service', label: 'Service Requests', icon: 'utility:case', blurb: 'Raise and track support for your sensors' },
    { id: 'profile', label: 'My Profile', icon: 'utility:user', blurb: 'Your contact and account details' }
];

export default class CustomerPortal extends LightningElement {
    @api brandName = 'Sensora Technologies';
    @api supportPhone = '+91 80726 08649';
    @api supportEmail = 'support@example.com';

    data;
    error;
    loading = true;
    refreshing = false;
    active = 'dashboard';
    preselectAssetId;

    connectedCallback() {
        this.load(false);
    }

    async load(silent) {
        if (silent) this.refreshing = true;
        else this.loading = true;
        this.error = undefined;
        try {
            this.data = await getPortalData();
        } catch (e) {
            this.error = reduceError(e);
        } finally {
            this.loading = false;
            this.refreshing = false;
        }
    }

    get nav() {
        const open = this.data?.dashboard?.openCases;
        return SECTIONS.map((s) => {
            const current = s.id === this.active;
            return {
                ...s,
                cls: current ? 'nav-item is-active' : 'nav-item',
                ariaCurrent: current ? 'page' : null,
                badge: s.id === 'service' && open ? open : null
            };
        });
    }

    get section() {
        return SECTIONS.find((s) => s.id === this.active) || SECTIONS[0];
    }
    get isDashboard() { return this.active === 'dashboard'; }
    get isAssets() { return this.active === 'assets'; }
    get isOrders() { return this.active === 'orders'; }
    get isService() { return this.active === 'service'; }
    get isProfile() { return this.active === 'profile'; }

    get greeting() {
        const name = this.data?.customer?.firstName || this.data?.customer?.contactName;
        const hour = new Date().getHours();
        const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
        return name ? `${part}, ${name}` : part;
    }
    get accountName() { return this.data?.customer?.accountName; }
    get initials() {
        const n = this.data?.customer?.contactName || this.accountName || '';
        return n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '•';
    }
    get brandInitial() { return (this.brandName || 'S').trim().charAt(0).toUpperCase(); }
    get phoneHref() { return `tel:${(this.supportPhone || '').replace(/\s+/g, '')}`; }
    get mailHref() { return `mailto:${this.supportEmail || ''}`; }

    handleNav(event) {
        this.go(event.currentTarget.dataset.id);
    }

    /** From child sections: { section, assetId? } */
    handleNavigate(event) {
        this.go(event.detail.section, event.detail.assetId);
    }

    handleRequestCreated() {
        this.load(true);
    }

    handleRetry() {
        this.load(false);
    }

    go(section, assetId) {
        this.active = section;
        this.preselectAssetId = assetId;
        const main = this.template.querySelector('main');
        if (main && main.scrollIntoView) main.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
}
