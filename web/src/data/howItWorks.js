import { BellRing, ClipboardCheck, MessageSquareText, MonitorDot, RefreshCcw, Wrench } from 'lucide-react'

// "How it works" lifecycle. The section lays out 2–8 steps automatically —
// add or remove entries here. `slot` is a photo slot from src/data/images.json.
export const HOW_IT_WORKS_STEPS = [
  { icon: MessageSquareText, title: 'Enquiry', slot: 'dealer', text: 'Send a quote request or call us. It reaches the sales rep for your state straight away.' },
  { icon: ClipboardCheck, title: 'Quote & Approval', slot: 'industry-hotel', text: 'Your rep visits or calls, recommends the right sensors and shares a quote for approval.' },
  { icon: Wrench, title: 'Installation', slot: 'step-install', text: 'Certified technicians install and test every sensor and register its serial number.' },
  { icon: MonitorDot, title: 'Live Monitoring', slot: 'step-monitor', text: 'Each sensor reports its status. You see readings, alerts and health in one place.' },
  { icon: BellRing, title: 'Expiry Alert', slot: 'industry-coldstorage', text: 'Every sensor has a rated validity. We alert you well before it lapses.' },
  { icon: RefreshCcw, title: 'Renew or Replace', slot: 'industry-factory', text: 'Renew in time or replace with the latest model — your protection never gaps.' },
]

export const MAX_STEPS = 8
