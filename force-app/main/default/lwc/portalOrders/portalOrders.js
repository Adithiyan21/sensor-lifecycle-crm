import { LightningElement, api } from 'lwc';
import { formatDate, formatMoney, pillClass } from 'c/portalUtils';

export default class PortalOrders extends LightningElement {
    @api data;
    collapsed = new Set();

    get orders() {
        return (this.data?.orders || []).map((o) => {
            const open = !this.collapsed.has(o.id);
            const lines = (o.lines || []).map((l, i) => ({
                key: `${o.id}-${i}`,
                product: l.productName || 'Product',
                code: l.productCode,
                quantity: l.quantity ?? '—',
                unit: formatMoney(l.unitPrice, o.currencyCode),
                total: formatMoney(l.totalPrice, o.currencyCode)
            }));
            const count = lines.length;
            return {
                ...o,
                title: o.orderNumber ? `Order ${o.orderNumber}` : 'Order',
                date: formatDate(o.orderDate),
                total: formatMoney(o.totalAmount, o.currencyCode),
                pill: pillClass(o.status),
                statusLabel: o.status || '—',
                hasPayment: !!o.paymentStatus,
                paymentPill: pillClass(o.paymentStatus),
                lines,
                hasLines: count > 0,
                itemsLabel: `${count} product${count === 1 ? '' : 's'}`,
                open,
                ariaExpanded: open ? 'true' : 'false',
                panelId: `lines-${o.id}`,
                chevron: open ? 'utility:chevronup' : 'utility:chevrondown'
            };
        });
    }
    get hasOrders() { return this.orders.length > 0; }

    get summary() {
        const orders = this.data?.orders || [];
        const products = orders.reduce((n, o) => n + (o.lines || []).reduce((q, l) => q + (Number(l.quantity) || 0), 0), 0);
        return { orders: orders.length, products };
    }

    handleToggle(event) {
        const id = event.currentTarget.dataset.id;
        const next = new Set(this.collapsed);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        this.collapsed = next;
    }
}
