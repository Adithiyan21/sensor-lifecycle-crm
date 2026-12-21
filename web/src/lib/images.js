import data from '../data/images.json'

/** The photo chosen for a slot (see images.json → slots[slot].chosen), or null if not fetched yet. */
export function getImage(slot) {
  const s = data.slots?.[slot]
  if (!s?.options?.length) return null
  return s.options[(s.chosen ?? 1) - 1] ?? s.options[0]
}

export const imageSlots = () => Object.entries(data.slots ?? {})

/** Unique photographers for the images actually in use (chosen options). */
export function usedPhotoCredits() {
  return imageSlots()
    .map(([slot]) => ({ slot, ...getImage(slot) }))
    .filter((i) => i.photographer)
}
