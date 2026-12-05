import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial } from '@react-three/drei';
import { SceneBoundary, SceneFallback } from './SceneBoundary';
import { useDocumentVisible } from '../../hooks/useDocumentVisible';

function OrbitingEwaste({ tilt, lowEnd }) {
  const core = useRef(null);
  const orbit = useRef(null);
  const detail = lowEnd ? 0 : 1;

  useFrame((_, delta) => {
    if (core.current) {
      core.current.rotation.y += delta * 0.16;
      core.current.rotation.x += (tilt.y * 0.14 - core.current.rotation.x) * 0.035;
    }
    if (orbit.current) {
      orbit.current.rotation.y -= delta * 0.28;
      orbit.current.rotation.z += (tilt.x * 0.08 - orbit.current.rotation.z) * 0.035;
    }
  });

  return (
    <Float speed={lowEnd ? 0.45 : 0.7} rotationIntensity={0.08} floatIntensity={0.18}>
      <group ref={core}>
        <mesh>
          <icosahedronGeometry args={[0.63, detail]} />
          <MeshDistortMaterial color="#22c55e" emissive="#0b6b39" emissiveIntensity={0.5} roughness={0.3} metalness={0.16} distort={0.22} speed={0.7} />
        </mesh>
        <mesh scale={1.18}>
          <icosahedronGeometry args={[0.63, detail]} />
          <meshBasicMaterial color="#86efac" wireframe transparent opacity={0.28} />
        </mesh>
      </group>
      <group ref={orbit}>
        <mesh position={[1.04, 0.15, 0]} rotation={[0.2, 0.4, 0.3]}>
          <boxGeometry args={[0.25, 0.25, 0.18]} />
          <meshStandardMaterial color="#38bdf8" emissive="#075985" emissiveIntensity={0.45} metalness={0.45} roughness={0.38} />
        </mesh>
        <mesh position={[-0.94, -0.54, 0.12]} rotation={[0.4, 0.6, -0.2]}>
          <boxGeometry args={[0.32, 0.5, 0.09]} />
          <meshStandardMaterial color="#94a3b8" emissive="#334155" emissiveIntensity={0.28} metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[-0.35, 0.94, -0.1]} rotation={[0.1, 0.2, 0.6]}>
          <boxGeometry args={[0.24, 0.16, 0.13]} />
          <meshStandardMaterial color="#facc15" emissive="#a16207" emissiveIntensity={0.4} metalness={0.4} roughness={0.38} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.25, 0]}>
          <torusGeometry args={[1.25, 0.012, 5, lowEnd ? 18 : 32]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.5} />
        </mesh>
      </group>
    </Float>
  );
}

export default function BriefingScene3D({ tilt = { x: 0, y: 0 } }) {
  const visible = useDocumentVisible();
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  return (
    <SceneBoundary fallback={<SceneFallback>♻️</SceneFallback>}>
      <Canvas
        dpr={lowEnd ? 1 : [1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={{ antialias: !lowEnd, alpha: true, powerPreference: 'low-power' }}
        camera={{ position: [0, 0, 3.4], fov: 43 }}
        fallback={<SceneFallback>♻️</SceneFallback>}
      >
        <ambientLight intensity={0.75} />
        <pointLight position={[1.8, 2, 2]} intensity={1.65} color="#86efac" />
        <pointLight position={[-2, -1, 1]} intensity={0.85} color="#38bdf8" />
        <OrbitingEwaste tilt={tilt} lowEnd={lowEnd} />
      </Canvas>
    </SceneBoundary>
  );
}
