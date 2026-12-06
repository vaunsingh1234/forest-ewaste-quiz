import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { playGuideChime } from '../utils/audio';
import { tapHaptic } from '../utils/haptics';

const TRACES = [
  { d: 'M720 360 H565 V250 H395 V150', end: [395, 150] },
  { d: 'M720 360 H505 V465 H320 V570', end: [320, 570] },
  { d: 'M720 360 H875 V250 H1045 V145', end: [1045, 145] },
  { d: 'M720 360 H930 V475 H1120 V575', end: [1120, 575] },
  { d: 'M720 360 V255 H670 V130', end: [670, 130] },
  { d: 'M720 360 V500 H790 V595', end: [790, 595] },
  { d: 'M720 360 H610 V335 H260', end: [260, 335] },
  { d: 'M720 360 H830 V385 H1180', end: [1180, 385] },
];

const LEAVES = [
  { x: 395, y: 150, rotate: -36, scale: 1 },
  { x: 320, y: 570, rotate: 42, scale: 0.84 },
  { x: 1045, y: 145, rotate: 35, scale: 0.96 },
  { x: 1120, y: 575, rotate: -42, scale: 0.82 },
  { x: 670, y: 130, rotate: -28, scale: 0.78 },
  { x: 790, y: 595, rotate: 28, scale: 0.9 },
  { x: 260, y: 335, rotate: 26, scale: 0.72 },
  { x: 1180, y: 385, rotate: -26, scale: 0.72 },
];

const ASSETS_TO_PRELOAD = ['/assets/forest_hero_bg.jpg', '/assets/nova_3d_isometric_map.jpg'];

function Leaf({ x, y, rotate, scale, delay, reducedMotion }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
    <motion.g
      style={{ transformBox: 'view-box', transformOrigin: '0px 0px' }}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay, duration: reducedMotion ? 0.18 : 0.58, type: 'spring', stiffness: 180, damping: 12 }}
    >
      <path d="M0 0 C-6 -27 -1 -51 19 -63 C27 -39 19 -14 0 0Z" fill="url(#leafFill)" stroke="#86efac" strokeWidth="2" />
      <path d="M0 -3 C6 -22 12 -40 19 -59 M4 -17 L-2 -29 M9 -32 L21 -41" fill="none" stroke="#d9f99d" strokeOpacity=".8" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M0 0 C-5 -15 -21 -25 -34 -20 C-29 -4 -15 5 0 0Z" fill="url(#leafFillAlt)" stroke="#4ade80" strokeWidth="1.5" />
      <path d="M-2 -1 L-30 -18" fill="none" stroke="#d9f99d" strokeOpacity=".65" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="0" cy="0" r="2.5" fill="#d9f99d" />
    </motion.g>
    </g>
  );
}

export default function LoadingScreen() {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [loadedAssets, setLoadedAssets] = useState(0);
  const fireflies = useMemo(() => Array.from({ length: 20 }, (_, i) => ({
    left: `${(i * 47 + 13) % 100}%`,
    top: `${(i * 61 + 7) % 100}%`,
    size: 2 + (i % 3),
    delay: (i % 8) * 0.13,
    duration: 2.4 + (i % 5) * 0.45,
  })), []);

  useEffect(() => {
    let loaded = 0;
    const images = ASSETS_TO_PRELOAD.map(src => {
      const image = new Image();
      let marked = false;
      const markLoaded = () => {
        if (marked) return;
        marked = true;
        loaded += 1;
        setLoadedAssets(loaded);
      };
      image.onload = markLoaded;
      image.onerror = markLoaded;
      image.src = src;
      if (image.complete) markLoaded();
      return image;
    });

    const startedAt = performance.now();
    let frame = 0;
    const tick = now => {
      setProgress(Math.min(100, ((now - startedAt) / 4000) * 100));
      if (now - startedAt < 4000) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const chime = window.setTimeout(() => {
      playGuideChime('hint');
      tapHaptic();
    }, 2000);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(chime);
      images.forEach(image => { image.onload = null; image.onerror = null; });
    };
  }, []);

  return (
    <motion.main
      className="loading-cinematic"
      aria-label="Loading E-Waste: The Last Device"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
    >
      <motion.div
        className="loading-camera"
        initial={{ scale: 1.035 }}
        animate={{ scale: 1 }}
        transition={{ duration: reduceMotion ? 0.25 : 4, ease: 'easeOut' }}
      />
      <div className="loading-fireflies" aria-hidden="true">
        {fireflies.map((dot, index) => (
          <motion.i
            key={index}
            style={{ left: dot.left, top: dot.top, width: dot.size, height: dot.size }}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={reduceMotion ? { opacity: 0.38, scale: 1 } : {
              opacity: [0, 0.72, 0.24, 0.82, 0.2],
              scale: [0.45, 1.15, 0.8, 1.2, 0.6],
              x: [0, 13, -9, 8, 0],
              y: [0, -10, -22, -31, -40],
            }}
            transition={reduceMotion ? { duration: 0.3 } : {
              delay: 0.08 + dot.delay, duration: dot.duration, repeat: Infinity, ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      <svg className="loading-circuit-art" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="coreGlow"><stop stopColor="#00d68f" stopOpacity=".32" /><stop offset="1" stopColor="#00d68f" stopOpacity="0" /></radialGradient>
          <linearGradient id="traceGlow" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#00d68f" /><stop offset="1" stopColor="#4ade80" /></linearGradient>
          <linearGradient id="leafFill" x1="0" y1="0" x2="1" y2="-1"><stop stopColor="#00d68f" /><stop offset="1" stopColor="#a3e635" /></linearGradient>
          <linearGradient id="leafFillAlt" x1="0" y1="0" x2="1" y2="-1"><stop stopColor="#15803d" /><stop offset="1" stopColor="#4ade80" /></linearGradient>
          <filter id="circuitBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <filter id="softCore" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="24" /></filter>
        </defs>
        <circle cx="720" cy="360" r="270" fill="url(#coreGlow)" opacity=".7" />
        {/* The dead board's outline flickers on before its traces wake. */}
        <motion.g
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.22, 0.07, 0.18, 0.12] }}
          transition={{ delay: 0.12, duration: 0.68, times: [0, .16, .4, .68, 1] }}
          fill="none" stroke="#4ade80" strokeWidth="2"
        >
          <rect x="642" y="282" width="156" height="156" rx="13" />
          <rect x="680" y="320" width="80" height="80" rx="7" />
          <path d="M663 282v-28h-28m142 28v-28h28M663 438v28h-28m142-28v28h28" />
          <path d="M666 302h-13v-20m121 20h13v-20M666 418h-13v20m121-20h13v20" strokeDasharray="4 8" />
        </motion.g>
        <motion.circle cx="720" cy="360" r="126" fill="none" stroke="#00d68f" strokeWidth="1" filter="url(#softCore)"
          initial={{ opacity: 0 }} animate={{ opacity: [0, .35, .12, .28] }} transition={{ delay: .32, duration: .6 }} />

        {TRACES.map(({ d, end }, index) => (
          <g key={d}>
            <motion.path d={d} fill="none" stroke="#00d68f" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" filter="url(#circuitBlur)"
              initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: [0, .4, .25] }}
              transition={{ delay: 0.8 + index * 0.035, duration: 1.18, ease: 'easeInOut' }} />
            <motion.path d={d} fill="none" stroke="url(#traceGlow)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
              transition={{ delay: 0.82 + index * 0.035, duration: 1.18, ease: 'easeInOut' }} />
            <motion.circle r="5" fill="#d9f99d" filter="url(#circuitBlur)"
              style={{ offsetPath: `path('${d}')` }}
              initial={{ offsetDistance: '0%', opacity: 0 }}
              animate={{ offsetDistance: '100%', opacity: [0, 1, 0] }}
              transition={{ delay: 0.92 + index * 0.035, duration: 0.92, ease: 'linear' }} />
            <motion.circle cx={end[0]} cy={end[1]} r="5" fill="#86efac" filter="url(#circuitBlur)"
              initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.5, 1], opacity: [0, 1, .8] }}
              transition={{ delay: 1.88 + index * .025, duration: .32, type: 'spring' }} />
          </g>
        ))}

        {/* Curled shoots turn the board's paths into living vines. */}
        {LEAVES.map((leaf, index) => (
          <g key={`sprout-${index}`}>
            <motion.path
              d={`M720 360 C${(720 + leaf.x) / 2} ${leaf.y + (leaf.y < 360 ? 60 : -60)}, ${leaf.x + 35} ${leaf.y + (leaf.y < 360 ? 25 : -25)}, ${leaf.x} ${leaf.y}`}
              fill="none" stroke="#4ade80" strokeWidth="2.2" strokeLinecap="round" filter="url(#circuitBlur)"
              initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: .95 }}
              transition={{ delay: 2.02 + index * .035, duration: .68, ease: 'easeOut' }} />
            <Leaf {...leaf} delay={2.08 + index * .065} reducedMotion={reduceMotion} />
          </g>
        ))}

        <motion.g initial={{ opacity: 0, scale: .3 }} animate={{ opacity: [0, .8, .42], scale: [0.3, 1.1, 1] }}
          transition={{ delay: 2.05, duration: .72, type: 'spring', stiffness: 100, damping: 12 }} style={{ transformOrigin: '720px 360px' }}>
          <circle cx="720" cy="360" r="24" fill="#00d68f" opacity=".2" filter="url(#softCore)" />
          <circle cx="720" cy="360" r="7" fill="#d9f99d" />
          <circle cx="720" cy="360" r="15" fill="none" stroke="#86efac" strokeOpacity=".6" strokeWidth="1.5" />
        </motion.g>
      </svg>

      <motion.section className="loading-title-lockup" aria-live="polite"
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 3, duration: reduceMotion ? .2 : .42 }}>
        <div className="loading-title" role="heading" aria-level="1" aria-label="E-WASTE">
          {'E-WASTE'.split('').map((letter, index) => (
            <motion.span key={`${letter}-${index}`} initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 3.08 + index * .075, duration: .24, ease: 'easeOut' }}>{letter}</motion.span>
          ))}
          <i className="loading-title-sweep" />
        </div>
        <motion.div className="loading-subtitle" initial={{ opacity: 0, letterSpacing: '.48em' }}
          animate={{ opacity: 1, letterSpacing: '.3em' }} transition={{ delay: 3.55, duration: .38 }}>
          THE LAST DEVICE
        </motion.div>
        <motion.div className="loading-tagline" initial={{ opacity: 0 }} animate={{ opacity: [.2, .7, .4] }}
          transition={{ delay: 3.7, duration: .75, repeat: Infinity, repeatType: 'reverse' }}>
          EVERY DEVICE HAS A SECOND LIFE
        </motion.div>
      </motion.section>

      <div className="loading-progress-wrap" aria-label={`Loading ${Math.round(progress)} percent`}>
        <div className="loading-progress-meta">
          <span>SANCTUARY SYSTEMS BOOTING</span>
          <span>{Math.round(progress).toString().padStart(2, '0')}%</span>
        </div>
        <div className="loading-progress-track"><motion.div className="loading-progress-fill" animate={{ width: `${progress}%` }} transition={{ duration: .08, ease: 'linear' }} /></div>
        <div className="loading-progress-caption">{loadedAssets < ASSETS_TO_PRELOAD.length ? 'RESTORING LIFE TO THE CIRCUIT…' : 'FOREST NETWORK ONLINE'}</div>
      </div>
    </motion.main>
  );
}
