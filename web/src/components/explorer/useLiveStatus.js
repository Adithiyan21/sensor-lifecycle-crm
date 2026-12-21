import { useEffect, useState } from 'react'

// Demo telemetry for the selected sensor — ticks once a second. Not real device data.

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

function reading(family, tick, seed) {
  const wobble = Math.sin(tick * 0.7 + seed) * 0.5 + Math.sin(tick * 0.23 + seed * 2) * 0.5
  switch (family) {
    case 'Temperature':
      return `${(3.6 + wobble * 0.6).toFixed(1)} °C`
    case 'Pressure':
      return `${(2.4 + wobble * 0.08).toFixed(2)} bar`
    case 'Gas Leak':
      return `${Math.max(0, Math.round(6 + wobble * 3))} ppm LPG`
    case 'Car Parking': {
      const s = 14 * 60 + 32 + tick
      return `Occupied ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
    }
    case 'Door':
      return `Closed · ${42 + Math.floor(tick / 7)} opens today`
    case 'Motion':
      return `Last motion ${tick % 9}s ago`
    default:
      return ''
  }
}

export function useLiveStatus(product, sensorId, active) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!active) return undefined
    setTick(0)
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [active, sensorId])

  if (!product) return null
  const seed = hash(sensorId) % 97
  const expiresInDays = Math.max(12, product.validityMonths * 30 - (seed * 3) % 200)
  return {
    health: 'Healthy',
    reading: reading(product.family, tick, seed),
    expiresInDays,
  }
}
