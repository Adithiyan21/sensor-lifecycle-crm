import { motion } from 'framer-motion'

/*
 * A technician on a motorbike (inline SVG, faces right). All movement comes from motion values:
 *   wheelSpin – wheel rotation in degrees (tied to distance travelled)
 *   lean      – forward lean while moving (deg)
 *   bob       – small vertical bounce (px)
 *   speed     – 0..1, fades the speed lines in
 */
const NAVY = '#0b2545'
const BLUE = '#1769e0'

function Wheel({ cx, cy, spin }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="9" fill="#fff" stroke={NAVY} strokeWidth="3.6" />
      <motion.g style={{ rotate: spin, transformBox: 'fill-box', transformOrigin: 'center' }}>
        {/* transparent disc so the group's box is the whole wheel → rotates around the axle */}
        <circle cx={cx} cy={cy} r="7" fill="transparent" />
        {[0, 60, 120].map((a) => (
          <line
            key={a}
            x1={cx - 6.2 * Math.cos((a * Math.PI) / 180)}
            y1={cy - 6.2 * Math.sin((a * Math.PI) / 180)}
            x2={cx + 6.2 * Math.cos((a * Math.PI) / 180)}
            y2={cy + 6.2 * Math.sin((a * Math.PI) / 180)}
            stroke="#94a3b8"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        ))}
      </motion.g>
      <circle cx={cx} cy={cy} r="2.4" fill={NAVY} />
    </g>
  )
}

export default function BikeRider({ wheelSpin, lean, bob, speed, facing, className = '' }) {
  return (
    <motion.div className={`will-change-transform ${className}`} style={{ scaleX: facing }}>
      <motion.div className="relative will-change-transform" style={{ y: bob, rotate: lean, transformOrigin: '30% 100%' }}>
        {/* speed lines behind the bike */}
        <motion.div className="absolute -left-8 top-4 flex flex-col gap-1.5" style={{ opacity: speed }} aria-hidden="true">
          <span className="h-0.5 w-6 rounded-full bg-primary/60" />
          <span className="ml-2 h-0.5 w-4 rounded-full bg-primary/40" />
          <span className="h-0.5 w-5 rounded-full bg-primary/50" />
        </motion.div>

        <svg viewBox="0 0 72 46" className="h-auto w-[64px] drop-shadow-[0_6px_6px_rgba(11,37,69,0.18)] sm:w-[96px]" aria-hidden="true">
          {/* rider */}
          <path d="M31 21 L36 10" stroke={NAVY} strokeWidth="5" strokeLinecap="round" />
          <path d="M36 12 L48 16" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
          <path d="M31 22 L37 30 L35 36" stroke={NAVY} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="37.5" cy="6" r="5.2" fill={BLUE} />
          <path d="M39 4.5 h4.2" stroke="#e0edff" strokeWidth="2" strokeLinecap="round" />
          {/* toolbox on the back (technician on the way to install) */}
          <rect x="7" y="17" width="11" height="8" rx="1.6" fill="#f1f7fe" stroke={NAVY} strokeWidth="1.6" />
          <path d="M10 17 v-1.6 h5 v1.6" stroke={NAVY} strokeWidth="1.4" fill="none" />

          {/* frame + fork */}
          <path d="M16 36 L24 26 L44 26" stroke={NAVY} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M49 16 L56 36" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
          {/* body / tank in brand blue */}
          <path d="M21 31 Q23 22 32 22 L45 22 Q50 22 50 27 L45 32 Z" fill={BLUE} />
          <path d="M33 23.5 L44 23.5" stroke="#e0edff" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
          {/* seat */}
          <rect x="22" y="19" width="13" height="4" rx="2" fill={NAVY} />
          {/* engine + exhaust */}
          <rect x="29" y="30" width="9" height="6" rx="1.5" fill="#64748b" />
          <path d="M28 36 L14 38" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
          {/* handlebar + headlight */}
          <path d="M48 16 L53 13" stroke={NAVY} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="54.5" cy="21" r="2.6" fill="#fff" stroke={BLUE} strokeWidth="1.6" />

          <Wheel cx={16} cy={36} spin={wheelSpin} />
          <Wheel cx={56} cy={36} spin={wheelSpin} />
        </svg>
      </motion.div>
    </motion.div>
  )
}
