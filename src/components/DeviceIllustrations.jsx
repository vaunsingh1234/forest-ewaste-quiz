import React from 'react';

const DEVICE_SHAPES = {
  Smartphone: <>
    <rect x="40" y="13" width="40" height="72" rx="8" fill="url(#metal)" stroke="url(#edge)" strokeWidth="2" />
    <rect x="44" y="20" width="32" height="55" rx="4" fill="url(#screen)" />
    <path d="M48 63c6-12 14-8 22-20v28H48z" fill="#00d68f" opacity=".55" />
    <circle cx="60" cy="80" r="2" fill="#d1fae5" />
    <path d="M49 25h12" stroke="#d1fae5" strokeWidth="1.5" strokeLinecap="round" opacity=".8" />
  </>,
  Laptop: <>
    <rect x="30" y="18" width="60" height="43" rx="4" fill="url(#metal)" stroke="url(#edge)" strokeWidth="2" />
    <rect x="34" y="22" width="52" height="35" rx="2" fill="url(#screen)" />
    <path d="M36 51 55 29h28v25H36z" fill="#00d68f" opacity=".38" />
    <path d="m23 67 8-5h58l8 5-4 6H27z" fill="url(#edge)" stroke="#b5d6cb" strokeWidth="1.5" />
    <path d="M48 66h24" stroke="#d1fae5" strokeWidth="2" strokeLinecap="round" />
  </>,
  Battery: <>
    <rect x="34" y="27" width="52" height="48" rx="7" fill="url(#amber)" stroke="#ffe4a3" strokeWidth="2" />
    <path d="M49 27v-5h22v5" fill="#aabeb8" stroke="#d5e9e3" strokeWidth="2" />
    <path d="M54 36 45 53h11l-4 14 17-21H58l5-10z" fill="#fff1bd" />
    <path d="M39 32v37" stroke="#fff" opacity=".25" strokeWidth="3" />
  </>,
  Charger: <>
    <rect x="41" y="32" width="38" height="39" rx="8" fill="url(#metal)" stroke="url(#edge)" strokeWidth="2" />
    <path d="M52 32V21m16 11V21" stroke="#d9eee7" strokeWidth="4" strokeLinecap="round" />
    <path d="M60 71v9c0 7 8 7 8 0v-3" fill="none" stroke="#72d9b0" strokeWidth="3" strokeLinecap="round" />
    <circle cx="60" cy="51" r="6" fill="#00d68f" opacity=".8" />
  </>,
  Headphones: <>
    <path d="M30 55v-8a30 30 0 0 1 60 0v8" fill="none" stroke="url(#edge)" strokeWidth="8" strokeLinecap="round" />
    <rect x="25" y="48" width="17" height="31" rx="8" fill="url(#metal)" stroke="#d8eee6" strokeWidth="2" />
    <rect x="78" y="48" width="17" height="31" rx="8" fill="url(#metal)" stroke="#d8eee6" strokeWidth="2" />
    <path d="M31 54v17m53-17v17" stroke="#4ade80" strokeWidth="3" strokeLinecap="round" />
    <path d="M45 30q15-12 30 0" fill="none" stroke="#d1fae5" strokeWidth="2" opacity=".7" />
  </>,
  Printer: <>
    <path d="M39 25h42v19H39z" fill="url(#metal)" stroke="#d5e9e3" strokeWidth="2" />
    <rect x="27" y="40" width="66" height="33" rx="7" fill="url(#edge)" stroke="#d5e9e3" strokeWidth="2" />
    <path d="M38 62h44v20H38z" fill="#e8f4ee" stroke="#9dbab0" strokeWidth="2" />
    <path d="M46 68h27m-27 5h20" stroke="#528a74" strokeWidth="2" strokeLinecap="round" />
    <circle cx="82" cy="49" r="3" fill="#4ade80" />
  </>,
};

export function DeviceIllustration({ device, name, size = 88, className = '', xray = false }) {
  const kind = typeof device === 'string' ? device : (device?.icon || device?.name || name);
  const shape = DEVICE_SHAPES[kind] || <>
    <rect x="30" y="25" width="60" height="48" rx="8" fill="url(#metal)" stroke="url(#edge)" strokeWidth="2" />
    <path d="M40 39h40m-40 10h28m-28 10h35" stroke="#70e3af" strokeWidth="3" strokeLinecap="round" />
    <circle cx="80" cy="59" r="4" fill="#4ade80" />
  </>;

  return (
    <svg className={className} width={size} height={size * .82} viewBox="0 0 120 98" role="img" aria-label={typeof device === 'object' ? device.name : (name || kind || 'Electronic device')}>
      <defs>
        <linearGradient id="metal" x1=".08" y1="0" x2=".92" y2="1"><stop stopColor="#d8eee6"/><stop offset=".25" stopColor="#718e86"/><stop offset=".58" stopColor="#263d37"/><stop offset="1" stopColor="#91ada4"/></linearGradient>
        <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e9fff5"/><stop offset=".48" stopColor="#6f9888"/><stop offset="1" stopColor="#233e33"/></linearGradient>
        <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#142c31"/><stop offset=".55" stopColor="#143f37"/><stop offset="1" stopColor="#071810"/></linearGradient>
        <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffd26b"/><stop offset=".5" stopColor="#9c7030"/><stop offset="1" stopColor="#443520"/></linearGradient>
        <radialGradient id="ground"><stop stopColor="#00d68f" stopOpacity=".35"/><stop offset="1" stopColor="#00d68f" stopOpacity="0"/></radialGradient>
        <filter id="glow"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <ellipse cx="60" cy="84" rx="43" ry="9" fill="url(#ground)" />
      <g filter="url(#glow)">{shape}</g>
      <path d="M28 86h64" stroke="#b7f7d0" strokeOpacity=".25" strokeWidth="1" />
      {xray && <g fill="none" stroke="#4ade80" strokeWidth="1.5" opacity=".9"><path d="M48 38h24v20H48zM51 42h18m-18 5h18m-18 5h11"/><circle cx="58" cy="49" r="12" strokeDasharray="2 3"/></g>}
    </svg>
  );
}

export default DeviceIllustration;
