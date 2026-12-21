// Brand mark (public/images/sensora-logo.png, trimmed + resized to sensora-logo-header.*) + wordmark.
import { publicUrl } from '../lib/base.js'
export default function Logo({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <picture className="shrink-0">
        <source srcSet={publicUrl('/images/sensora-logo-header.webp')} type="image/webp" />
        <img
          src={publicUrl('/images/sensora-logo-header.png')}
          alt=""
          width="72"
          height="48"
          className="h-10 w-auto object-contain sm:h-11"
          decoding="async"
        />
      </picture>
      <span className={`font-display text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
        Sensora<span className={light ? 'text-sky' : 'text-primary'}> Technologies</span>
      </span>
    </span>
  )
}
