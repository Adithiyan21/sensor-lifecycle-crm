import Photo from '../Photo.jsx'
import { SCENES, SCENE_ORDER } from './sceneConfig.js'

/** The three scene choosers (replace the old tabs). No three.js import — shared with the photo fallback. */
export default function SceneCards({ active, onChange }) {
  return (
    <div role="tablist" aria-label="Scenes" className="grid gap-3 sm:grid-cols-3">
      {SCENE_ORDER.map((id) => {
        const s = SCENES[id]
        const on = active === id
        return (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={`group flex items-center gap-3 rounded-2xl border bg-white p-2.5 pr-4 text-left transition-all ${
              on ? 'border-primary shadow-[0_0_0_4px_rgba(23,105,224,0.12)]' : 'border-line hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md'
            }`}
          >
            <Photo slot={s.photo} alt="" className="h-16 w-20 shrink-0" rounded="rounded-xl" sizes="80px" zoom />
            <span className="min-w-0">
              <span className={`block font-display text-base font-semibold ${on ? 'text-primary' : 'text-navy'}`}>{s.label}</span>
              <span className="block truncate text-xs text-body">{s.subtitle}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
