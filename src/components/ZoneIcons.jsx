import React from 'react';

function ZoneSvg({ size = 32, color, title, children, className, style }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ color, flex: '0 0 auto', filter: 'drop-shadow(0 0 4px currentColor)', ...style }}
    >
      {children}
    </svg>
  );
}

export function TechIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#38bdf8" title="Tech District" {...props}>
    <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 17h22a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4Z" fill="currentColor" fillOpacity=".12" />
      <path d="M17 25h-5m5 8h-5m5 8h-5m40-16h-5m5 8h-5m5 8h-5M25 17v-5m8 5v-5m8 5v-5m-16 40v-5m8 5v-5m8 5v-5" />
      <path d="M32 43c-7-7-5-16 7-23 3 11-1 19-7 23Z" fill="currentColor" fillOpacity=".42" />
      <path d="M32 42c2-7 4-12 7-18M35 34l-6-4m9-2 5-4" />
      <path d="M26 45h12" strokeOpacity=".65" />
    </g>
  </ZoneSvg>;
}

export function ResidentialIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#4ade80" title="Residential Block" {...props}>
    <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 29c7-11 16-18 24-21 8 3 15 10 22 21-13-5-27-5-46 0Z" fill="currentColor" fillOpacity=".2" />
      <path d="M13 29 32 15l19 14v24H13V29Z" fill="currentColor" fillOpacity=".1" />
      <path d="M27 53V39a5 5 0 0 1 10 0v14" />
      <path d="M32 42v3m-3-3v-2a3 3 0 0 1 6 0v2" />
      <path d="M20 34h6v5h-6zm18 0h6v5h-6z" fill="currentColor" fillOpacity=".38" strokeWidth="1.8" />
      <path d="M11 29c8-3 15-4 21-4" strokeOpacity=".7" />
    </g>
  </ZoneSvg>;
}

export function RepairIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#c084fc" title="Repair Lab" {...props}>
    <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m32 7 4 3 5-1 2 5 5 2v5l4 4-2 5 2 5-4 4v5l-5 2-2 5-5-1-4 3-4-3-5 1-2-5-5-2v-5l-4-4 2-5-2-5 4-4v-5l5-2 2-5 5 1 4-3Z" fill="currentColor" fillOpacity=".1" />
      <circle cx="32" cy="32" r="15" />
      <path d="M23 42 39 26m-3-5 4-4a6 6 0 0 1 7 7l-4 4-5-1-3-4m-7 14 1 5-4 4a6 6 0 0 1-7-7l4-4 5 1Z" fill="currentColor" fillOpacity=".2" />
      <path d="M31 32c-2-8 1-13 8-17 2 7 0 12-8 17Zm-1 3c-6-5-11-5-17-1 4 6 10 8 17 1Z" fill="currentColor" fillOpacity=".55" />
      <path d="M30 34c2-5 5-10 9-16m-8 14-6-4" />
    </g>
  </ZoneSvg>;
}

export function ScrapIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#f59e0b" title="Scrap Yard" {...props}>
    <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 17h35l-7-7m7 7-7 7M17 17v7m7-7v14m14-7v7" />
      <path d="M38 31v7c0 5 7 5 7 0" />
      <path d="m34 39 11-3 10 16H25l9-13Z" fill="currentColor" fillOpacity=".17" />
      <path d="M44 43v4m0 3v.5" strokeWidth="3" />
      <path d="M25 53h30" />
      <path d="M18 51c-5-4-1-7 1-10 1 3 4 4 3 7 3-3 4-6 2-10 8 7 6 13 0 15" fill="currentColor" fillOpacity=".35" />
    </g>
  </ZoneSvg>;
}

export function RecyclingIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#00d68f" title="Recycling Center" {...props}>
    <g stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m27 11 5-6 5 8M32 7c11 0 19 7 21 17" />
      <path d="m52 24 7 2-7 5m2-7c0 11-7 19-17 22" />
      <path d="m39 46-2 8-5-6m5 4c-11 0-19-7-22-17" />
      <path d="m15 35-7-3 7-4m-6 5c0-11 7-19 17-22" />
      <path d="M32 21c-8 8-8 15 0 22 8-7 8-14 0-22Z" fill="currentColor" fillOpacity=".28" />
      <path d="M32 25v13m0-8 5-4m-5 9-5-4" strokeOpacity=".8" />
    </g>
  </ZoneSvg>;
}

export function LockedVineIcon({ size = 32, ...props }) {
  return <ZoneSvg size={size} color="#94a3b8" title="Locked zone" {...props}>
    <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="18" y="29" width="28" height="23" rx="4" fill="currentColor" fillOpacity=".1" />
      <path d="M24 29v-6a8 8 0 0 1 16 0v6m-8 9v5" />
      <path d="M13 51c8-1 7-8 12-12 5-4 7 2 12 1 5-1 6-7 12-9" stroke="#4ade80" />
      <path d="M22 42c-5-6-9-5-12-3 2 5 6 7 12 3Zm14-2c1-7 5-10 10-10 0 5-3 9-10 10Z" fill="#4ade80" fillOpacity=".4" stroke="#4ade80" />
    </g>
  </ZoneSvg>;
}

export const ZONE_ICON_BY_LOCATION_ID = {
  'tech-district': TechIcon,
  'residential-block': ResidentialIcon,
  'repair-lab': RepairIcon,
  'scrap-yard': ScrapIcon,
  'recycling-center': RecyclingIcon,
};

export function ZoneIcon({ locationId, size = 32, ...props }) {
  const Icon = ZONE_ICON_BY_LOCATION_ID[locationId] || TechIcon;
  return <Icon size={size} {...props} />;
}
