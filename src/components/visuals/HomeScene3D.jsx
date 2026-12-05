import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import { SceneBoundary, SceneFallback } from './SceneBoundary';
import { useDocumentVisible } from '../../hooks/useDocumentVisible';

function LeafCircuit({ tilt, lowEnd }) {
  const group = useRef(null);
  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * (lowEnd ? 0.12 : 0.2);
    group.current.rotation.x += (tilt.y * 0.12 - group.current.rotation.x) * 0.04;
    group.current.rotation.z += (tilt.x * 0.12 - group.current.rotation.z) * 0.04;
  });
  const segments = lowEnd ? 10 : 16;

  return (
    <Float speed={lowEnd ? 0.5 : 0.8} rotationIntensity={0.08} floatIntensity={0.16}>
      <group ref={group}>
        <mesh position={[-0.16, 0.14, 0]} rotation={[0, 0, 0.52]} scale={[0.72, 1.18, 0.12]}>
          <sphereGeometry args={[0.36, segments, segments]} />
          <meshStandardMaterial color="#4ade80" emissive="#15803d" emissiveIntensity={0.42} roughness={0.48} />
        </mesh>
        <mesh position={[0.16, 0.14, 0.02]} rotation={[0, 0, -0.52]} scale={[0.72, 1.18, 0.12]}>
          <sphereGeometry args={[0.36, segments, segments]} />
          <meshStandardMaterial color="#22c55e" emissive="#166534" emissiveIntensity={0.38} roughness={0.48} />
        </mesh>
        <mesh position={[0, -0.08, 0.1]} rotation={[0, 0, -0.3]}>
          <cylinderGeometry args={[0.018, 0.025, 0.76, 6]} />
          <meshStandardMaterial color="#bbf7d0" emissive="#4ade80" emissiveIntensity={0.32} />
        </mesh>
        <mesh position={[0, -0.13, 0.02]}>
          <icosahedronGeometry args={[0.14, lowEnd ? 0 : 1]} />
          <meshStandardMaterial color="#a3e635" emissive="#65a30d" emissiveIntensity={0.65} roughness={0.3} />
        </mesh>
        {[-0.42, 0.42].map((x, index) => (
          <mesh key={x} position={[x, -0.28, -0.04]} rotation={[0, 0, index ? -0.18 : 0.18]}>
            <boxGeometry args={[0.12, 0.12, 0.08]} />
            <meshStandardMaterial color={index ? '#38bdf8' : '#facc15'} emissive={index ? '#0369a1' : '#a16207'} emissiveIntensity={0.34} metalness={0.35} roughness={0.4} />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

export default function HomeScene3D({ tilt = { x: 0, y: 0 } }) {
  const visible = useDocumentVisible();
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  return (
    <SceneBoundary fallback={<SceneFallback>🌿</SceneFallback>}>
      <Canvas
        dpr={lowEnd ? 1 : [1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={{ antialias: !lowEnd, alpha: true, powerPreference: 'low-power' }}
        camera={{ position: [0, 0, 2.5], fov: 42 }}
        fallback={<SceneFallback>🌿</SceneFallback>}
      >
        <ambientLight intensity={0.8} />
        <pointLight position={[2, 2, 2]} intensity={1.5} color="#86efac" />
        <pointLight position={[-2, -1, 1]} intensity={0.8} color="#38bdf8" />
        <LeafCircuit tilt={tilt} lowEnd={lowEnd} />
      </Canvas>
    </SceneBoundary>
  );
}
