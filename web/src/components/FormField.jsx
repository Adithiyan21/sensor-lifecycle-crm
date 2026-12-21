// Reusable labelled form controls with accessible error messages.
// Each control posts natively (it has a `name`), so the form can submit straight to Web-to-Lead.

function Wrapper({ id, label, required, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy">
        {label}
        {required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const describedBy = (id, error, hint) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined)

export function TextField({ id, label, required, error, hint, className, ...props }) {
  return (
    <Wrapper id={id} label={label} required={required} error={error} hint={hint} className={className}>
      <input
        id={id}
        className={`input ${error ? 'input-error' : ''}`}
        aria-invalid={!!error}
        aria-required={required}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </Wrapper>
  )
}

export function SelectField({ id, label, required, error, hint, options, placeholder = 'Select…', className, multiple = false, ...props }) {
  return (
    <Wrapper id={id} label={label} required={required} error={error} hint={hint} className={className}>
      <select
        id={id}
        className={`input ${error ? 'input-error' : ''}`}
        aria-invalid={!!error}
        aria-required={required}
        aria-describedby={describedBy(id, error, hint)}
        multiple={multiple}
        {...props}
      >
        {!multiple && <option value="">{placeholder}</option>}
        {options.map((option) => {
          const value = typeof option === 'string' ? option : option.value
          const label = typeof option === 'string' ? option : option.label
          return <option key={value} value={value}>{label}</option>
        })}
      </select>
    </Wrapper>
  )
}

export function TextAreaField({ id, label, required, error, hint, className, ...props }) {
  return (
    <Wrapper id={id} label={label} required={required} error={error} hint={hint} className={className}>
      <textarea
        id={id}
        rows={4}
        className={`input ${error ? 'input-error' : ''}`}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </Wrapper>
  )
}

export function CheckboxGroup({ id, label, name, options, value, onChange, required, error, className = '' }) {
  const toggle = (opt) =>
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt])
  return (
    <fieldset
      className={className}
      aria-invalid={!!error}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className="mb-1.5 block text-sm font-medium text-navy">
        {label}
        {required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}
      </legend>
      <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${error ? 'rounded-md ring-1 ring-red-500 p-2' : ''}`}>
        {options.map((opt) => {
          const optId = `${id}-${opt.replace(/\s+/g, '-').toLowerCase()}`
          const checked = value.includes(opt)
          return (
            <label
              key={opt}
              htmlFor={optId}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                checked ? 'border-primary bg-sky font-medium text-navy' : 'border-line hover:border-primary/50'
              }`}
            >
              <input
                id={optId}
                type="checkbox"
                name={name}
                value={opt}
                checked={checked}
                onChange={() => toggle(opt)}
                className="h-4 w-4 accent-[#1769e0]"
              />
              {opt}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
