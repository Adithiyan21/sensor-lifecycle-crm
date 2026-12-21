import { useState } from 'react'
import { ImageIcon } from 'lucide-react'
import { getImage } from '../lib/images.js'
import { publicUrl } from '../lib/base.js'

/**
 * A photo from src/data/images.json (slot → chosen Pexels option).
 * Rounded, lazy, blurred placeholder while loading, responsive srcset.
 * If the slot hasn't been fetched yet, shows a blueprint-style stand-in so layouts still hold.
 */
export default function Photo({
  slot,
  alt,
  className = '',
  imgClassName = '',
  sizes = '100vw',
  priority = false,
  rounded = 'rounded-2xl',
  zoom = false,
}) {
  const img = getImage(slot)
  const [loaded, setLoaded] = useState(false)
  // callers may position it absolutely (background photos); otherwise it anchors its own children
  const pos = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative'

  if (!img) {
    return (
      <div
        className={`blueprint ${pos} flex items-center justify-center overflow-hidden bg-mist ${rounded} ${className}`}
        role="img"
        aria-label={alt ?? slot}
      >
        <div className="flex flex-col items-center gap-1 rounded-xl bg-white/80 px-3 py-2 text-center text-[11px] text-slate-500">
          <ImageIcon className="h-5 w-5 text-primary/60" aria-hidden="true" />
          <span className="font-mono">{slot}</span>
        </div>
      </div>
    )
  }

  const srcSet = img.srcset?.map((s) => `${publicUrl(s.file)} ${s.w}w`).join(', ')

  return (
    <div
      className={`${pos} overflow-hidden bg-mist ${rounded} ${className}`}
      style={{ backgroundImage: `url(${img.placeholder})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
    >
      <img
        src={publicUrl(img.file)}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt ?? img.alt}
        width={img.width}
        height={img.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover transition-[opacity,transform] duration-700 ${loaded ? 'opacity-100' : 'opacity-0'} ${
          zoom ? 'group-hover:scale-110 group-hover:duration-[2500ms]' : ''
        } ${imgClassName}`}
      />
    </div>
  )
}
