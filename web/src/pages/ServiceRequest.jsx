import ServiceRequestForm from '../components/ServiceRequestForm.jsx'
import { usePageMeta } from '../lib/usePageMeta.js'

export default function ServiceRequest() {
  usePageMeta('Raise a Service Request', 'Submit a product service request to Sensora Technologies.')
  return <ServiceRequestForm />
}
