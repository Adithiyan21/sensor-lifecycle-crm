# Sensora Technologies – Sensor Lifecycle CRM (Salesforce POC)

A proof of concept for a sensor manufacturer that sells directly and through dealers.
It tracks every sensor from enquiry to sale, installation, renewal and repair, using Salesforce
(Sales Cloud, Service Cloud, Field Service and Agentforce) together with a public React website.

> All data, names and addresses in this repository are placeholders for demonstration.

## What it covers

| Area | What is built |
|---|---|
| Leads | Web-to-Lead forms on the website, assignment rules, auto-response emails |
| Sales | Opportunity → Quote (approval above ₹50,000) → Order, activated only when paid |
| Payments | Razorpay payment links and a signed webhook (`RazorpayWebhookHandler`) |
| Assets | One Asset per sensor, install and expiry dates, expiry reminders and a reminder tracker |
| Field Service | Installation and repair Work Orders and Service Appointments |
| Renewals | Renewal Case before expiry, Renew (new Opportunity) or Cancel outcome |
| Dealers | Dealer accounts, dealer stock and recording a dealer sale |
| Customer portal | Passwordless email-code login on the website with a sensors dashboard |
| Email copies | Sent emails saved on the Contact record (`emailCopies` LWC, Sent Emails tab) |

## Repository layout

```
force-app/main/default   Salesforce metadata (Apex, LWC, flows, objects, layouts, pages, permission sets)
web/                     Public website (React + Vite + Tailwind)
config/                  Scratch org definition
```

## Getting started

### Salesforce
1. Install the [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli).
2. Authorise your own org: `sf org login web --alias my-org`
3. Replace the placeholders (`@example.com` addresses, `00D000000000000` org ID,
   `your-org` hosts, AWS secret ARN) with values from your org.
4. Validate, then deploy:
   ```
   sf project deploy start --source-dir force-app --target-org my-org --dry-run
   sf project deploy start --source-dir force-app --target-org my-org
   ```

### Website
```
cd web
cp .env.example .env      # fill in your own values
npm install
npm run dev               # local development
npm run build:salesforce  # build into the Salesforce UI bundle
```

## Tests
- Apex: `sf apex run test --target-org my-org --code-coverage --result-format human`
- LWC Jest: `npm install && npm run test:unit`

## Notes
- Secrets (Razorpay keys, webhook secret, WhatsApp token) are never stored in this repository.
  They live in Salesforce Named/External Credentials or AWS Secrets Manager.
- Users, licences, org-wide email addresses and site publishing are set up manually in the org.
