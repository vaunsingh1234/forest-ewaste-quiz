import React from 'react';

const sparks = Array.from({ length: 14 }, (_, i) => i);

export default function VisualBurst({ id }) {
  return <div key={id} className="visual-burst" aria-hidden="true">
    {sparks.map(i => <i key={i} style={{ '--spark': i, '--count': sparks.length }} />)}
  </div>;
}
