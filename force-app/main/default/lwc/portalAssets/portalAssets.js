import { LightningElement, api } from 'lwc';
import { formatDate, expiryLabel, daysUntil, pillClass } from 'c/portalUtils';

const FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'expiring', label: 'Expiring soon' },
    { id: 'ended', label: 'Expired / cancelled' }
];
const ACTIVE = ['Installed', 'Renewed'];
const ENDED = ['Expired', 'Cancelled'];

export default class PortalAssets extends LightningElement {
    @api data;
    query = '';
    filter = 'all';
    expandedId;

    get windowDays() {
        return this.data?.expiringWindowDays || 30;
    }

    get filters() {
        return FILTERS.map((f) => ({
            ...f,
            cls: f.id === this.filter ? 'chip is-active' : 'chip',
            pressed: f.id === this.filter ? 'true' : 'false'
        }));
    }

    isExpiring(a) {
        const days = daysUntil(a.expiryDate);
        return days !== null && days >= 0 && days <= this.windowDays && !ENDED.includes(a.status);
    }

    get rows() {
        const q = this.query.trim().toLowerCase();
        return (this.data?.assets || [])
            .filter((a) => {
                if (this.filter === 'active' && !ACTIVE.includes(a.status)) return false;
                if (this.filter === 'ended' && !ENDED.includes(a.status)) return false;
                if (this.filter === 'expiring' && !this.isExpiring(a)) return false;
                if (!q) return true;
                return [a.productName, a.serialNumber, a.name, a.productCode, a.productFamily]
                    .some((v) => (v || '').toLowerCase().includes(q));
            })
            .map((a) => {
                const expanded = a.id === this.expandedId;
                const expiring = this.isExpiring(a);
                return {
                    ...a,
                    title: a.productName || a.name,
                    serial: a.serialNumber || '—',
                    installed: formatDate(a.installDate),
                    purchased: formatDate(a.purchaseDate),
                    expires: formatDate(a.expiryDate),
                    left: a.expiryDate && !ENDED.includes(a.status) ? expiryLabel(a.expiryDate) : '',
                    leftCls: expiring ? 'cell-sub due-soon' : 'cell-sub',
                    pill: pillClass(a.status),
                    statusLabel: a.status || 'Unknown',
                    expanded,
                    ariaExpanded: expanded ? 'true' : 'false',
                    toggleLabel: expanded ? 'Hide details' : 'Details',
                    detailId: `detail-${a.id}`,
                    canRequest: !ENDED.includes(a.status)
                };
            });
    }

    get hasAssets() { return (this.data?.assets || []).length > 0; }
    get hasRows() { return this.rows.length > 0; }
    get countLabel() {
        const total = (this.data?.assets || []).length;
        const shown = this.rows.length;
        return shown === total ? `${total} sensor${total === 1 ? '' : 's'}` : `${shown} of ${total} sensors`;
    }

    handleSearch(event) { this.query = event.target.value || ''; }
    handleFilter(event) { this.filter = event.currentTarget.dataset.id; }
    handleToggle(event) {
        const id = event.currentTarget.dataset.id;
        this.expandedId = this.expandedId === id ? undefined : id;
    }
    handleRequest(event) {
        this.dispatchEvent(new CustomEvent('navigate', { detail: { section: 'service', assetId: event.currentTarget.dataset.id } }));
    }
}
