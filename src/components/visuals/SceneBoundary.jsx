import React from 'react';

export function SceneFallback({ children = '🌿' }) {
  return <div className="scene-css-fallback" aria-hidden="true">{children}</div>;
}

export class SceneBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return this.props.fallback || <SceneFallback />;
    return this.props.children;
  }
}
