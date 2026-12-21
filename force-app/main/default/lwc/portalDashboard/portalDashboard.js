import { LightningElement, api } from 'lwc';
import { formatDate, expiryLabel, daysUntil, pillClass } from 'c/portalUtils';

const ACTIVITY_ICONS = { asset: 'utility:pulse', order: 'utility:cart', case: 'utility:case' };

export default class PortalDashboard extends LightningElement {
    @api data;

    get stats() {
        const d = this.data?.dashboard || {};
        const windowDays = this.data?.expiringWindowDays || 30;
        return [
            { id: 'total', label: 'Registered sensors', value: d.totalAssets || 0, hint: 'All sensors on your account', icon: 'utility:pulse', section: 'assets', cls: 'stat stat-blue' },
            { id: 'active', label: 'Active sensors', value: d.activeAssets || 0, hint: 'Installed or renewed', icon: 'utility:success', section: 'assets', cls: 'stat stat-green' },
            { id: 'expiring', label: 'Expiring soon', value: d.expiringSoon || 0, hint: `Within the next ${windowDays} days`, icon: 'utility:clock', section: 'assets', cls: d.expiringSoon ? 'stat stat-amber' : 'stat stat-sky' },
            { id: 'open', label: 'Open service requests', value: d.openCases || 0, hint: 'Being handled by our team', icon: 'utility:case', section: 'service', cls: 'stat stat-navy' }
        ];
    }

    get expiring() {
        const windowDays = this.data?.expiringWindowDays || 30;
        return (this.data?.assets || [])
            .filter((a) => {
                const days = daysUntil(a.expiryDate);
                return days !== null && days >= 0 && days <= windowDays && a.status !== 'Expired' && a.status !== 'Cancelled';
            })
            .slice(0, 5)
            .map((a) => ({
                id: a.id,
                title: a.productName || a.name,
                serial: a.serialNumber || a.name,
                expires: formatDate(a.expiryDate),
                left: expiryLabel(a.expiryDate)
            }));
    }
    get hasExpiring() { return this.expiring.length > 0; }

    get activity() {
        return (this.data?.dashboard?.activity || []).map((a, i) => ({
            key: `${a.kind}-${i}`,
            icon: ACTIVITY_ICONS[a.kind] || 'utility:info',
            title: a.title,
            detail: a.detail,
            when: formatDate(a.occurredOn),
            section: a.section,
            dotCls: `dot dot-${a.kind}`
        }));
    }
    get hasActivity() { return this.activity.length > 0; }

    get recentCases() {
        return (this.data?.cases || []).filter((c) => !c.isClosed).slice(0, 3).map((c) => ({
            id: c.id,
            caseNumber: c.caseNumber,
            subject: c.subject,
            status: c.status,
            pill: pillClass(c.status)
        }));
    }
    get hasRecentCases() { return this.recentCases.length > 0; }

    navigate(section, assetId) {
        this.dispatchEvent(new CustomEvent('navigate', { detail: { section, assetId } }));
    }
    handleStat(event) { this.navigate(event.currentTarget.dataset.section); }
    handleActivity(event) { this.navigate(event.currentTarget.dataset.section); }
    handleRaise() { this.navigate('service'); }
    handleAllAssets() { this.navigate('assets'); }
    handleAllCases() { this.navigate('service'); }
}
