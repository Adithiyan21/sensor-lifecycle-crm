// Shared helpers for the customer portal components.

const TONES = {
    success: ['installed', 'renewed', 'activated', 'paid', 'completed', 'active', 'online'],
    warning: ['purchased', 'draft', 'pending', 'in progress', 'working', 'on hold', 'waiting for customer', 'response received'],
    danger: ['expired', 'cancelled', 'canceled', 'escalated', 'cannot complete', 'inactive'],
    info: ['new', 'in dealer stock']
};

/** Visual tone for a status value: success | warning | danger | info | neutral. */
export function toneOf(status) {
    const s = (status || '').toLowerCase();
    for (const [tone, values] of Object.entries(TONES)) {
        if (values.includes(s)) return tone;
    }
    return 'neutral';
}

export function pillClass(status) {
    return `pill pill-${toneOf(status)}`;
}

/** Apex Date values arrive as "YYYY-MM-DD"; parse them as local dates so they never shift by a day. */
export function toDate(value) {
    if (!value) return null;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [y, m, d] = value.split('-').map(Number);
        return new Date(y, m - 1, d);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(value) {
    const d = toDate(value);
    return d ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(d) : '—';
}

export function formatMoney(amount, currency) {
    if (amount === null || amount === undefined) return '—';
    try {
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: currency || 'INR', maximumFractionDigits: 2 }).format(amount);
    } catch (e) {
        return String(amount);
    }
}

/** Whole days from today until the given date (negative when in the past). */
export function daysUntil(value) {
    const d = toDate(value);
    if (!d) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((d.getTime() - today.getTime()) / 86400000);
}

export function expiryLabel(value) {
    const days = daysUntil(value);
    if (days === null) return '';
    if (days < 0) return `Expired ${Math.abs(days)} day${days === -1 ? '' : 's'} ago`;
    if (days === 0) return 'Expires today';
    return `${days} day${days === 1 ? '' : 's'} left`;
}

/** Readable message from an Apex / LDS error. */
export function reduceError(error) {
    if (!error) return 'Something went wrong.';
    if (Array.isArray(error.body)) return error.body.map((e) => e.message).join(', ');
    if (error.body && typeof error.body.message === 'string') return error.body.message;
    if (typeof error.message === 'string') return error.message;
    return 'Something went wrong. Please try again.';
}
