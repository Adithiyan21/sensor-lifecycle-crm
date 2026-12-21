import { useSearchParams } from 'react-router'
import FormLayout from '../components/FormLayout.jsx'
import { HERO_SLIDES } from '../components/home/HeroBackground.jsx'
import { CTA_LABEL } from '../config/site.js'
import { PRODUCT_COPY } from '../data/productCopy.js'
import { familyOf, getProduct, inr, productPhoto } from '../lib/catalogue.js'
import Photo from '../components/Photo.jsx'
import W2LForm from '../components/W2LForm.jsx'
import { TextField, SelectField, TextAreaField, CheckboxGroup } from '../components/FormField.jsx'
import { useValidatedForm } from '../lib/useValidatedForm.js'
import { usePageMeta } from '../lib/usePageMeta.js'
import { EMAIL_RE, MOBILE_RE, required } from '../lib/validation.js'
import {
  FIELD_IDS,
  LEAD_RECORD_TYPES,
  QUOTE_SENSOR_INTEREST,
  QUOTE_STATE_CODE_BY_NAME,
  STATES,
  TERRITORIES_BY_STATE,
} from '../config/salesforce.js'

const RULES = {
  firstName: [[required, 'Enter your first name.']],
  lastName: [[required, 'Enter your last name.']],
  company: [[required, 'Enter your company name.']],
  email: [
    [required, 'Enter your email address.'],
    [(v) => EMAIL_RE.test(v.trim()), 'Enter a valid email address, like name@example.com.'],
  ],
  mobile: [
    [required, 'Enter your mobile number.'],
    [(v) => MOBILE_RE.test(v.trim()), 'Mobile number must be exactly 10 digits.'],
  ],
  state: [[required, 'Select your state.']],
  city: [[required, 'Enter your city.']],
  sensors: [[required, 'Select at least one sensor.']],
  quantity: [
    [required, 'Enter the quantity you need.'],
    [(v) => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) > 0, 'Quantity must be a positive whole number.'],
  ],
}

export default function GetAQuote() {
  usePageMeta(
    CTA_LABEL,
    'Get your price for Sensora smart sensors. Your local sales rep in Tamil Nadu or Kerala will call you within 1 working day.',
  )
  const [params] = useSearchParams()
  // ?product=<CODE> (catalogue) — or the older ?sensor=<Sensor Interest value>
  const product = getProduct(params.get('product'))
  const family = product ? familyOf(product.code) : null
  // pre-tick only the 6 Salesforce Sensor Interest values; new families use the Message line instead
  const requestedSensor = family ? family.leadSensorInterest : params.get('sensor')
  const preselected = QUOTE_SENSOR_INTEREST.includes(requestedSensor) ? requestedSensor : ''
  const productMessage = product ? `Interested in ${product.code} – ${product.name}` : ''

  // Pre-fill from Customer Login "not found" (?name=&phone=&email=)
  const preName = (params.get('name') || '').trim().split(/\s+/)
  const form = useValidatedForm(
    {
      firstName: preName.length > 1 ? preName.slice(0, -1).join(' ') : preName[0] || '',
      lastName: preName.length > 1 ? preName[preName.length - 1] : '',
      company: '',
      email: (params.get('email') || '').trim(),
      mobile: (params.get('phone') || '').replace(/\D/g, '').slice(-10),
      city: '',
      state: '',
      sensors: preselected ? [preselected] : [],
      quantity: '',
      message: productMessage,
    },
    RULES,
  )
  const { bind, values, set, errors } = form
  const cityOptions = values.state
    ? TERRITORIES_BY_STATE[values.state] ?? []
    : Object.values(TERRITORIES_BY_STATE).flat()

  return (
    <>
      <FormLayout
        photoSlot={PRODUCT_COPY[preselected]?.photo ?? 'sensor-parking'}
        photoAlt="Sensora sensor"
        eyebrow="Enquire Now"
        title="Enquire About Our Sensors"
        intro="Tell us what you need. Our team will get in touch with you."
        points={['A call within 1 working day from your state rep', 'Certified installation and testing on site', 'Serial-number tracking and expiry reminders']}
        slides={HERO_SLIDES}
      >
        <h2 className="text-xl font-bold">Your details</h2>
        <p className="mt-1 text-sm">Fields marked * are required.</p>
        {product && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-sky bg-mist p-3">
            <Photo slot={productPhoto(product.code)} alt="" className="h-12 w-20 shrink-0" rounded="rounded-lg" sizes="80px" />
            <p className="text-sm">
              Pricing for <span className="font-semibold text-navy">{product.code} – {product.name}</span>
              <span className="block text-xs">{family?.name} · from ₹{inr(product.standardPrice)} + GST</span>
            </p>
          </div>
        )}
        <div className="mt-6">
            <W2LForm
              recordType={LEAD_RECORD_TYPES.customer}
              returnType="customer"
              onValidate={form.runValidation}
              submitLabel="Submit Enquiry"
              debug={false}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField id="firstName" name="first_name" label="First Name" required autoComplete="given-name" maxLength={40} {...bind('firstName')} />
                <TextField id="lastName" name="last_name" label="Last Name" required autoComplete="family-name" maxLength={80} {...bind('lastName')} />
                <TextField id="company" name="company" label="Company" required autoComplete="organization" maxLength={40} className="sm:col-span-2" {...bind('company')} />
                <TextField id="email" name="email" type="email" label="Email" required autoComplete="email" maxLength={80} {...bind('email')} />
                <TextField
                  id="mobile"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  label="Mobile"
                  required
                  autoComplete="tel-national"
                  maxLength={10}
                  hint="Enter 10 digits, without a country code."
                  {...bind('mobile')}
                  onChange={(e) => set('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))}
                />
                <SelectField
                  id="state"
                  required
                  label="State/Province"
                  options={STATES}
                  placeholder="--None--"
                  {...bind('state')}
                  onChange={(e) => {
                    const nextState = e.target.value
                    set('state', nextState)
                    if (!(TERRITORIES_BY_STATE[nextState] ?? []).includes(values.city)) set('city', '')
                  }}
                />
                <input type="hidden" name="state" value={QUOTE_STATE_CODE_BY_NAME[values.state] ?? ''} />
                <SelectField
                  id="city"
                  name="city"
                  label="City"
                  required
                  options={cityOptions}
                  placeholder="Select a city"
                  hint={values.state ? `Showing cities in ${values.state}.` : 'Choose a state to narrow the city list.'}
                  autoComplete="address-level2"
                  {...bind('city')}
                />
              </div>

              <CheckboxGroup
                id="sensors"
                name={FIELD_IDS.sensorInterest}
                label="Sensor Interest"
                required
                options={QUOTE_SENSOR_INTEREST}
                value={values.sensors}
                onChange={(selected) => set('sensors', selected)}
                error={errors.sensors}
              />

              <TextField
                id="quantity"
                name={FIELD_IDS.quantityRequired}
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                label="Quantity Required"
                required
                className="sm:max-w-xs"
                {...bind('quantity')}
              />

              <TextAreaField
                id="message"
                name="description"
                label="Message"
                placeholder="Site details, timelines, anything else we should know"
                {...bind('message')}
              />
            </W2LForm>
        </div>
      </FormLayout>
    </>
  )
}
