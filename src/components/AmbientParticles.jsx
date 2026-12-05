import { useEffect, useMemo, useState } from 'react';

const PARTICLE_COUNT = 22;

export default function AmbientParticles({ enabled = true }) {
  const [isVisible, setIsVisible] = useState(() => !document.hidden);
  const particles = useMemo(() => Array.from({ length: PARTICLE_COUNT }, (_, index) => ({
    left: `${(index * 47 + 11) % 100}%`,
    top: `${(index * 67 + 19) % 100}%`,
    delay: `${-((index * 1.73) % 18)}s`,
    duration: `${14 + ((index * 7) % 12)}s`,
    size: `${2 + (index % 3)}px`,
    opacity: 0.24 + ((index % 4) * 0.1),
  })), []);

  useEffect(() => {
    const updateVisibility = () => setIsVisible(!document.hidden);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  if (!enabled) return null;

  return (
    <div className={`ambient-particles${isVisible ? '' : ' is-paused'}`} aria-hidden="true">
      {particles.map((particle, index) => (
        <i key={index} style={{
          left: particle.left,
          top: particle.top,
          width: particle.size,
          height: particle.size,
          opacity: particle.opacity,
          animationDelay: particle.delay,
          animationDuration: particle.duration,
        }} />
      ))}
    </div>
  );
}
