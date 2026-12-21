import { Environment, Lightformer } from '@react-three/drei'

/** Soft white studio: softbox environment (no network HDR) + key light. */
export function StudioLights({ intensity = 1, shadows = false }) {
  return (
    <>
      <ambientLight intensity={0.55 * intensity} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.5 * intensity}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#ffffff']} />
        <Lightformer form="rect" intensity={2.4} position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-5, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 2.5, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[5, 2, -1]} rotation-y={-Math.PI / 2} scale={[5, 2.5, 1]} color="#e0edff" />
        <Lightformer form="ring" intensity={0.8} position={[0, 2, -6]} scale={3} />
      </Environment>
    </>
  )
}
