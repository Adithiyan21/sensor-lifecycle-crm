import { BriefcaseBusiness, FileText, MapPin, UserRound } from 'lucide-react'
import W2LForm from './W2LForm.jsx'
import { CheckboxGroup, SelectField, TextAreaField, TextField } from './FormField.jsx'
import { useValidatedForm } from '../lib/useValidatedForm.js'
import { EMAIL_RE, GSTIN_RE, required } from '../lib/validation.js'
import { DEALER_LEAD_SOURCE, DEALER_STATE_OPTIONS, FIELD_IDS, LEAD_RECORD_TYPES, QUOTE_SENSOR_INTEREST, TERRITORIES_BY_STATE } from '../config/salesforce.js'

const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/

const RULES = {
  firstName: [[required, 'Enter your first name.']],
  lastName: [[required, 'Enter your last name.']],
  email: [
    [required, 'Enter your email address.'],
    [(value) => EMAIL_RE.test(value.trim()), 'Enter a valid email address, like name@example.com.'],
  ],
  mobile: [
    [required, 'Enter your mobile number.'],
    [(value) => INDIAN_MOBILE_RE.test(value.trim()), 'Enter a valid 10-digit Indian mobile number.'],
  ],
  company: [[required, 'Enter your company or business name.']],
  state: [[required, 'Select your state.']],
  city: [[required, 'Select your city.']],
  gst: [
    [required, 'Enter your GST number.'],
    [(value) => GSTIN_RE.test(value.trim()), 'Enter a valid 15-character GSTIN, like 33ABCDE1234F1Z5.'],
  ],
  sensors: [[required, 'Select at least one sensor interest.']],
  quantity: [
    [required, 'Enter the quantity required.'],
    [(value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0, 'Enter a positive whole number.'],
  ],
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3 border-b border-line pb-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span>
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="mt-0.5 block text-sm text-body">{description}</span>
      </span>
    </div>
  )
}

export default function DealerEnquiryForm() {
  const form = useValidatedForm(
    {
      firstName: '',
      lastName: '',
      email: '',
      mobile: '',
      company: '',
      state: '',
      city: '',
      gst: '',
      sensors: [],
      quantity: '',
      description: '',
    },
    RULES,
  )
  const { bind, values, set, errors } = form

  return (
    <>
      <h2 className="text-xl font-bold">Dealer application</h2>
      <p className="mt-1 text-sm">Share your details and our dealer team will follow up with you.</p>

      <div className="mt-6">
        <W2LForm
          recordType={LEAD_RECORD_TYPES.dealer}
          returnType="dealer"
          leadSource={DEALER_LEAD_SOURCE}
          onValidate={form.runValidation}
          submitLabel="Submit Dealer Application"
          debug={false}
        >
          <section aria-labelledby="dealer-personal-heading">
            <SectionHeading icon={UserRound} title="Personal Information" description="Your contact details." />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="firstName" name="first_name" label="First Name" required autoComplete="given-name" maxLength={40} {...bind('firstName')} />
              <TextField id="lastName" name="last_name" label="Last Name" required autoComplete="family-name" maxLength={80} {...bind('lastName')} />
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
                onChange={(event) => set('mobile', event.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </div>
          </section>

          <section aria-labelledby="dealer-location-heading">
            <SectionHeading icon={MapPin} title="Business Location" description="Where you operate and the region you want to serve." />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="company"
                name="company"
                label="Company / Business Name"
                required
                autoComplete="organization"
                maxLength={40}
                hint="Enter your business name so we can review your dealer application."
                className="sm:col-span-2"
                {...bind('company')}
              />
              {/* State controls City: only the cities of the selected state are offered */}
              <SelectField
                id="state"
                name="state"
                label="State"
                required
                placeholder="Select a state"
                options={DEALER_STATE_OPTIONS}
                {...bind('state')}
                onChange={(event) => {
                  const state = event.target.value
                  set('state', state)
                  if (!(TERRITORIES_BY_STATE[state] ?? []).includes(values.city)) set('city', '')
                }}
              />
              <SelectField
                id="city"
                name="city"
                label="City"
                required
                placeholder={values.state ? 'Select a city' : 'Select a state first'}
                disabled={!values.state}
                options={TERRITORIES_BY_STATE[values.state] ?? []}
                {...bind('city')}
              />
              <TextField
                id="gst"
                name={FIELD_IDS.gstNumber}
                label="GST Number"
                required
                maxLength={25}
                autoCapitalize="characters"
                spellCheck={false}
                hint="Enter a valid 15-character GSTIN, e.g. 33ABCDE1234F1Z5."
                className="font-mono"
                {...bind('gst')}
                onChange={(event) => set('gst', event.target.value.toUpperCase().replace(/\s/g, ''))}
              />
              
            </div>
          </section>

          <section aria-labelledby="dealer-interest-heading">
            <SectionHeading icon={BriefcaseBusiness} title="Business Interests" description="Tell us which products interest you and your expected quantity." />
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
              className="mt-5 sm:max-w-xs"
              {...bind('quantity')}
            />
          </section>

          <section aria-labelledby="dealer-additional-heading">
            <SectionHeading icon={FileText} title="Additional Information" description="Anything else you would like our team to know." />
            <TextAreaField
              id="description"
              name="description"
              label="Description"
              placeholder="Tell us about your business or plans for your region."
              {...bind('description')}
            />
          </section>
        </W2LForm>
      </div>
    </>
  )
}
