import { LightningElement } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import CS100_ART from '@salesforce/resourceUrl/SensoraCS100';
import DS100_ART from '@salesforce/resourceUrl/SensoraDS100';
import GL100_ART from '@salesforce/resourceUrl/SensoraGL100';
import MS100_ART from '@salesforce/resourceUrl/SensoraMS100';
import PS300_ART from '@salesforce/resourceUrl/SensoraPS300';
import TS200_ART from '@salesforce/resourceUrl/SensoraTS200';
import SENSORA_BANNER from '@salesforce/resourceUrl/SensoraMovingWaves';
import searchCustomerAccounts from '@salesforce/apex/SensoraSalesHomeController.searchCustomerAccounts';
import getAccountSummary from '@salesforce/apex/SensoraSalesHomeController.getAccountSummary';
import getSpotlightProducts from '@salesforce/apex/SensoraSalesHomeController.getSpotlightProducts';

const artworkByCode = {
    CS100: CS100_ART,
    DS100: DS100_ART,
    GL100: GL100_ART,
    MS100: MS100_ART,
    PS300: PS300_ART,
    TS200: TS200_ART
};

const money = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
});

export default class SensoraSalesWorkspace extends NavigationMixin(LightningElement) {
    bannerUrl = SENSORA_BANNER;
    products = [];
    activeProductIndex = 0;
    searchTerm = '';
    suggestions = [];
    accountSummary;
    celebrationOrder;
    isLoadingProducts = true;
    isSearching = false;
    isLoadingSummary = false;
    hasSearched = false;
    suggestionsOpen = false;
    showCelebration = false;
    searchError = '';
    summaryError = '';
    searchTimer;
    carouselTimer;

    connectedCallback() {
        this.loadSpotlightProducts();
    }

    disconnectedCallback() {
        clearTimeout(this.searchTimer);
        clearInterval(this.carouselTimer);
    }

    async loadSpotlightProducts() {
        try {
            const catalogProducts = await getSpotlightProducts();
            this.products = (catalogProducts || []).map((product) => ({
                ...product,
                imageUrl: artworkByCode[product.productCode] || CS100_ART,
                imageAlt: `${product.name} product illustration`
            }));
            this.activeProductIndex = 0;
            const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            if (!reduceMotion && this.products.length > 1) {
                this.carouselTimer = setInterval(() => this.nextProduct(), 6500);
            }
        } catch (error) {
            this.products = [];
        } finally {
            this.isLoadingProducts = false;
        }
    }

    get activeProduct() {
        return this.products[this.activeProductIndex] || {
            name: this.isLoadingProducts ? 'Loading featured sensors…' : 'Sensora sensor range',
            family: 'SENSOR FAMILIES',
            productCode: 'SENSORA',
            imageUrl: CS100_ART,
            imageAlt: 'Sensora sensor product illustration'
        };
    }

    get carouselPosition() {
        return String(this.products.length ? this.activeProductIndex + 1 : 0).padStart(2, '0');
    }

    get carouselTotal() {
        return String(this.products.length).padStart(2, '0');
    }

    get carouselDots() {
        return this.products.map((product, index) => ({
            productCode: product.productCode,
            index,
            label: `Show ${product.name}`,
            isActive: index === this.activeProductIndex,
            cssClass: index === this.activeProductIndex ? 'carousel-dot active' : 'carousel-dot'
        }));
    }

    get showSuggestions() {
        return this.suggestionsOpen && this.suggestions.length > 0;
    }

    get showNoMatches() {
        return this.suggestionsOpen && this.hasSearched && !this.isSearching && this.suggestions.length === 0 && !this.searchError;
    }

    get hasPurchases() {
        return Boolean(this.accountSummary?.confirmedOrders?.length);
    }

    get hasContacts() {
        return Boolean(this.accountSummary?.contacts?.length);
    }

    get hasSensors() {
        return Boolean(this.accountSummary?.sensors?.length);
    }

    get contactCount() {
        return this.accountSummary?.contacts?.length || 0;
    }

    get orderCount() {
        return this.accountSummary?.confirmedOrders?.length || 0;
    }

    get sensorCount() {
        return this.accountSummary?.sensors?.length || 0;
    }

    get billingAddress() {
        if (!this.accountSummary) {
            return '';
        }
        return [
            this.accountSummary.billingStreet,
            this.accountSummary.billingCity,
            this.accountSummary.billingState,
            this.accountSummary.billingPostalCode,
            this.accountSummary.billingCountry
        ].filter(Boolean).join(', ');
    }

    get formattedRevenue() {
        return this.accountSummary?.annualRevenue == null ? '' : money.format(this.accountSummary.annualRevenue);
    }

    previousProduct() {
        if (this.products.length < 2) {
            return;
        }
        this.activeProductIndex = (this.activeProductIndex - 1 + this.products.length) % this.products.length;
    }

    nextProduct() {
        if (this.products.length < 2) {
            return;
        }
        this.activeProductIndex = (this.activeProductIndex + 1) % this.products.length;
    }

    selectProduct(event) {
        this.activeProductIndex = Number(event.currentTarget.dataset.index);
    }

    openProduct() {
        const productId = this.activeProduct?.productId;
        if (!productId) {
            return;
        }
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: { recordId: productId, objectApiName: 'Product2', actionName: 'view' }
        });
    }

    handleSearchInput(event) {
        this.searchTerm = event.target.value || '';
        this.searchError = '';
        this.summaryError = '';
        this.accountSummary = undefined;
        this.suggestions = [];
        this.hasSearched = false;
        this.suggestionsOpen = true;
        clearTimeout(this.searchTimer);

        if (this.searchTerm.trim().length < 2) {
            this.isSearching = false;
            return;
        }

        this.isSearching = true;
        this.searchTimer = setTimeout(() => this.runSearch(), 220);
    }

    handleSearchFocus() {
        if (this.searchTerm.trim().length >= 2) {
            this.suggestionsOpen = true;
        }
    }

    handleSearchKeydown(event) {
        if (event.key === 'Escape') {
            this.suggestionsOpen = false;
        } else if (event.key === 'ArrowDown' && this.showSuggestions) {
            event.preventDefault();
            this.template.querySelector('.suggestion')?.focus();
        }
    }

    async runSearch() {
        const requestedTerm = this.searchTerm.trim();
        try {
            const matches = await searchCustomerAccounts({ searchTerm: requestedTerm });
            if (requestedTerm !== this.searchTerm.trim()) {
                return;
            }
            this.suggestions = (matches || []).map((account) => ({
                ...account,
                initials: (account.accountName || 'A')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part.charAt(0))
                    .join('')
                    .toUpperCase()
            }));
            this.hasSearched = true;
            this.searchError = '';
        } catch (error) {
            this.suggestions = [];
            this.searchError = error?.body?.message || 'Account search is temporarily unavailable.';
        } finally {
            if (requestedTerm === this.searchTerm.trim()) {
                this.isSearching = false;
            }
        }
    }

    async selectAccount(event) {
        const accountId = event.currentTarget.dataset.id;
        const selected = this.suggestions.find((account) => account.accountId === accountId);
        if (!selected) {
            return;
        }

        this.searchTerm = selected.accountName;
        this.suggestionsOpen = false;
        this.suggestions = [];
        this.accountSummary = undefined;
        this.summaryError = '';
        this.isLoadingSummary = true;
        try {
            const summary = await getAccountSummary({ accountId });
            this.accountSummary = {
                ...summary,
                contacts: (summary?.contacts || []).map((contact) => ({
                    ...contact,
                    initials: (contact.name || 'C').split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase(),
                    bestPhone: contact.mobilePhone || contact.phone || ''
                })),
                confirmedOrders: (summary?.confirmedOrders || []).map((order) => ({
                    ...order,
                    formattedAmount: money.format(order.totalAmount || 0)
                }))
            };
        } catch (error) {
            this.summaryError = error?.body?.message || 'Account details are temporarily unavailable.';
        } finally {
            this.isLoadingSummary = false;
        }
    }

    clearAccount() {
        clearTimeout(this.searchTimer);
        this.searchTerm = '';
        this.suggestions = [];
        this.accountSummary = undefined;
        this.celebrationOrder = undefined;
        this.searchError = '';
        this.summaryError = '';
        this.isSearching = false;
        this.suggestionsOpen = false;
        this.hasSearched = false;
    }

    openAccount() {
        if (!this.accountSummary?.accountId) {
            return;
        }
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: { recordId: this.accountSummary.accountId, objectApiName: 'Account', actionName: 'view' }
        });
    }

    celebratePurchase(event) {
        const orderId = event.currentTarget.dataset.orderId;
        this.celebrationOrder = this.accountSummary?.confirmedOrders?.find((order) => order.orderId === orderId);
        if (this.celebrationOrder) {
            this.showCelebration = true;
        }
    }

    closeCelebration() {
        this.showCelebration = false;
        this.celebrationOrder = undefined;
    }
}