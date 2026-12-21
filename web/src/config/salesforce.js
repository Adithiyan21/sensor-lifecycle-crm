// Web-to-Lead / Web-to-Case configuration for the Sensora org (Org ID 00D000000000000AAA).
// IDs differ per org: regenerate these when moving orgs (Tooling API: CustomField where TableEnumOrId = 'Lead').
import { BASE_PATH } from '../lib/base.js'

export const ORG_ID = '00D000000000000AAA'
// This org is a SANDBOX: Web-to-Lead / Web-to-Case must post to the sandbox's own My Domain.
// webto.salesforce.com (production only) and test.salesforce.com accept the post but never create the record.
// When moving to production, switch this to https://webto.salesforce.com.
const SALESFORCE_FORMS_HOST = 'https://your-org.sandbox.my.salesforce.com'
export const W2L_URL = `${SALESFORCE_FORMS_HOST}/servlet/servlet.WebToLead?encoding=UTF-8&orgId=${ORG_ID}`
export const W2C_URL = `${SALESFORCE_FORMS_HOST}/servlet/servlet.WebToCase?encoding=UTF-8&orgId=${ORG_ID}`
const configuredHttpsSiteUrl = (import.meta.env.VITE_SITE_URL || '').startsWith('https://')
  ? import.meta.env.VITE_SITE_URL.replace(/\/$/, '')
  : 'https://www.sensora.com'
// Use the host the visitor opened (including a public HTTPS preview or the Salesforce site, with its
// path prefix) for Salesforce return URLs.
export const SITE_URL = window.location.protocol === 'https:'
  ? `${window.location.origin}${BASE_PATH}`.replace(/\/$/, '')
  : configuredHttpsSiteUrl
export const DEBUG_EMAIL = import.meta.env.VITE_W2L_DEBUG_EMAIL || ''

// Leads use Customer and Dealer record types for queue assignment.
// Web-to-Lead only applies a record type sent as the 15-character ID (the 18-character ID is ignored).
export const LEAD_RECORD_TYPES = { customer: '012C4000001fG1p', dealer: '012C4000001fG3R' }

// D4 / SEN-93: customer forms send Web, the dealer form sends Dealer Enquiry.
export const LEAD_SOURCE = 'Web'
export const DEALER_LEAD_SOURCE = 'Dealer Enquiry'

// 15-character Lead custom field IDs in the Sensora org (Web-to-Lead expects the 15-character form).
export const FIELD_IDS = {
  sensorInterest: '00NC4000004yGNl', // Sensor_Interest__c
  quantityRequired: '00NC4000004yGaf', // Quantity_Required__c
  gstNumber: '00NC4000004yEHb', // GST_Number__c
}

// Web-to-Case: Case record type and 15-character Case custom field IDs.
export const CASE_RECORD_TYPE = '012C4000001fVaL' // Service
export const CASE_FIELD_IDS = {
  state: '00NC40000057PIA', // State__c (Tamil Nadu, Kerala)
  city: '00NC40000057PI9', // City__c (Chennai, Coimbatore, Madurai, Kochi, Thiruvananthapuram)
}

// Picklist values — must match Salesforce exactly, including case (global value set Sensor_Family).
export const SENSOR_INTEREST = ['Temperature', 'Pressure', 'Gas Leak', 'Car Parking', 'Door', 'Motion']
export const QUOTE_SENSOR_INTEREST = SENSOR_INTEREST
export const CUSTOMER_TYPES = ['Individual', 'Business', 'Corporate']
export const STATES = ['Tamil Nadu', 'Kerala']
// State/Country picklists are not enabled in the org, so the plain-text state is sent (Tamil Nadu / Kerala only).
export const DEALER_STATE_OPTIONS = STATES.map((s) => ({ label: s, value: s }))
export const QUOTE_STATE_CODE_BY_NAME = { 'Tamil Nadu': 'Tamil Nadu', Kerala: 'Kerala' }
export const TERRITORIES_BY_STATE = {
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
  Kerala: ['Kochi', 'Thiruvananthapuram'],
}

export const returnUrl = (type) => `${SITE_URL}/thank-you?type=${encodeURIComponent(type)}`

// Web-to-Case (SEN-15): Request Type posts to Case.Type; the Case Routing assignment rule sends
// Service to "Case Queue - Service" and Renewal to "Case Queue - Renewal".
// Web-to-Lead: the Lead Assignment Rule sends the Dealer record type to "Lead Queue - Dealer" and
// customer enquiries to "Lead Queue - Tamil Nadu" / "Lead Queue - Kerala" by State.
