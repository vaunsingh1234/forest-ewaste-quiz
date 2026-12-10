import React from 'react';

export default function AppShell({ className = '', header, background, overlays, children }) {
  return (
    <div className={`app-shell ${className}`.trim()}>
      {background}
      <header className="app-shell-header">{header}</header>
      <main className="app-main app-shell-main">{children}</main>
      {overlays}
    </div>
  );
}
