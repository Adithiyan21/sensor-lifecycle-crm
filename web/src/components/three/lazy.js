import { lazy } from 'react'

// All 3D lives behind dynamic imports so the base site ships no three.js.
const views = () => import('./views.jsx')
export const LazyViewCanvas = lazy(views)
export const LazySensorView = lazy(() => views().then((m) => ({ default: m.SensorView })))
export const LazyModelViewer = lazy(() => views().then((m) => ({ default: m.ModelViewer })))
export const LazyHeroScene = lazy(() => import('../home/HeroScene.jsx'))
export const preloadHeroScene = () => import('../home/HeroScene.jsx')
