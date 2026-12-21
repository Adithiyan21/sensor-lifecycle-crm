import { useState } from 'react'
import { validate } from './validation.js'

// Holds form values; errors appear after the first submit attempt and then update live.
export function useValidatedForm(initial, rules) {
  const [values, setValues] = useState(initial)
  const [attempted, setAttempted] = useState(false)
  const errors = attempted ? validate(values, rules) : {}

  const set = (field, value) => setValues((prev) => ({ ...prev, [field]: value }))

  const bind = (field) => ({
    value: values[field],
    onChange: (e) => set(field, e.target.value),
    error: errors[field],
  })

  const runValidation = () => {
    setAttempted(true)
    const first = Object.keys(validate(values, rules))[0]
    if (first) {
      const el = document.getElementById(first) || document.querySelector(`[id^="${first}-"]`)
      el?.focus()
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    return !first
  }

  return { values, set, bind, errors, runValidation }
}
