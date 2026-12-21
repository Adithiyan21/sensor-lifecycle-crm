// Label for every pricing call-to-action (nav, buttons, quote page heading). The URL stays /get-a-quote.
export const CTA_LABEL = 'Enquiry Now'

// Public contact details shown on the site (Contact page, footer).
const MAP_QUERY = 'Balamurugan Gardens, 1st Main Road, Thoraipakkam, Chennai 600097, Tamil Nadu'

export const COMPANY = {
  name: 'Sensora Technologies',
  phone: '+91 80726 08649',
  phoneHref: 'tel:+918072608649',
  email: 'info@example.com',
  address: ['Balamurugan Gardens, 1st Main Road', 'Thoraipakkam', 'Chennai – 600097, Tamil Nadu'],
  hours: 'Mon – Sat, 9:30 AM – 6:30 PM',
  map: {
    label: 'Thoraipakkam, Chennai',
    // keyless Google Maps embed + links (no API key needed)
    embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&z=16&output=embed`,
    openUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(MAP_QUERY)}`,
  },
}

export const SERVICE_AREAS = [
  { state: 'Tamil Nadu', cities: ['Chennai', 'Coimbatore', 'Madurai'] },
  { state: 'Kerala', cities: ['Kochi', 'Thiruvananthapuram'] },
]
