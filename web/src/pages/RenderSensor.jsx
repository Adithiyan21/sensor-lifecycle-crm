import { Suspense, useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { LazyModelViewer } from '../components/three/lazy.js'

// Internal (not in nav, noindex): a still studio render of one sensor model, used to make
// product images where no suitable stock photo exists.  /render-sensor?type=gas&angle=0.5
export default function RenderSensor() {
  const [params] = useSearchParams()
  const type = params.get('type') ?? 'gas'
  const angle = Number(params.get('angle') ?? 0.5)
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])
  return (
    <div className="flex justify-center bg-white py-6">
      <div id="render-stage" className="h-[600px] w-[960px] bg-gradient-to-b from-white to-mist">
        <Suspense fallback={null}>
          <LazyModelViewer type={type} still angle={angle} />
        </Suspense>
      </div>
    </div>
  )
}
