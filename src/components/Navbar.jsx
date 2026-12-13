import React, { useState } from 'react';
import { Menu, X, Monitor, Map, BookOpen, BarChart2, Award, Trophy, RotateCcw, Maximize2, Minimize2, Sparkles, Info, Leaf, LogIn, LogOut, UserRound } from 'lucide-react';
import { DEFAULT_AVATAR } from '../data/avatars';

const NAV_ITEMS = [
  { id: 'home', label: 'HOME', icon: Monitor },
  { id: 'avatar_select', label: 'WARDROBE', icon: Sparkles },
  { id: 'map', label: 'QUEST HUBS', icon: Map },
  { id: 'learn', label: 'LEARN', icon: BookOpen },
  { id: 'impact', label: 'IMPACT', icon: BarChart2 },
  { id: 'achievements', label: 'ACHIEVEMENTS', icon: Award },
  { id: 'leaderboard', label: 'LEADERBOARD', icon: Trophy },
];

export default function Navbar({ currentPage, title, navigate, gameState, inMission, onReset, presentationMode, onTogglePresentation, reduceEffects, onToggleReduceEffects, cloudStatus, accountType, onSignInGoogle, onSignOut, onOpenPrivacy }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const confirmNewGame = () => {
    if (!window.confirm('Start a new game? Your current local progress will be reset.')) return;
    setMenuOpen(false);
    onReset?.();
  };

  if (presentationMode) {
    return (
      <header className="app-navbar" style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '3.5rem',
        background: 'rgba(9,14,26,0.98)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 1.5rem',
        zIndex: 100,
        backdropFilter: 'blur(8px)',
      }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.875rem', color: 'var(--accent-green)', letterSpacing: '0.1em' }}>
          E-WASTE: THE LAST DEVICE
        </span>
        <button className="btn btn-sm btn-secondary" onClick={onTogglePresentation} style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          <Minimize2 size={14} />
          EXIT PRESENTATION
        </button>
      </header>
    );
  }

  return (
    <header className="app-navbar" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      height: '3.5rem',
      background: 'rgba(6, 21, 14, 0.96)',
      borderBottom: '1px solid rgba(74, 222, 128, 0.2)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.5rem',
      zIndex: 100,
      backdropFilter: 'blur(12px)',
    }}>
      {/* Logo matching 'forest.' reference */}
      <div className="navbar-brand" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button
          className="navbar-menu-button"
          data-topbar-item="menu"
          onClick={() => setMenuOpen(!menuOpen)}
          style={{
            background: 'none',
            border: 'none',
            color: '#f0fdf4',
            cursor: 'pointer',
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-label="Toggle Menu"
        >
          <Menu size={18} />
        </button>

        <button
          className="navbar-brand-link"
          onClick={() => navigate('home')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            display: 'flex',
            alignItems: 'baseline',
            gap: '0.1rem',
          }}
          aria-label="Go to home"
        >
          <span style={{
            fontFamily: "'Inter', -apple-system, sans-serif",
            fontSize: '1.25rem',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: '#ffffff',
          }}>
            forest
          </span>
          <span style={{ color: '#4ade80', fontSize: '1.3rem', fontWeight: 900 }}>.</span>
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.62rem',
            color: '#86efac',
            marginLeft: '0.45rem',
            letterSpacing: '0.1em',
            opacity: 0.85,
          }}>
            SANCTUARY
          </span>
        </button>
        <span className="navbar-mobile-mark" aria-hidden="true"><Leaf size={19}/></span>
        <span className="navbar-landscape-title" data-topbar-item="title" title={title || 'THE LAST DEVICE'}>{title || 'THE LAST DEVICE'}</span>
      </div>

      {/* Desktop Nav with warm gold underline on active (matching reference image) */}
      {!inMission && (
        <nav style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }} className="desktop-nav">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = currentPage === item.id ||
              (item.id === 'map' && ['map','tech_district','residential_block','repair_lab','scrap_yard','recycling_center','final-mystery'].includes(currentPage));
            return (
              <button
                key={item.id}
                onClick={() => { navigate(item.id); setMenuOpen(false); }}
                style={{
                  border: 'none',
                  borderBottom: isActive ? '2px solid #f59e0b' : '2px solid transparent',
                  cursor: 'pointer',
                  padding: '0.4rem 0.6rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontFamily: "'Inter', -apple-system, sans-serif",
                  fontSize: '0.82rem',
                  fontWeight: isActive ? 700 : 500,
                  letterSpacing: '0.02em',
                  color: isActive ? '#ffffff' : '#bbf7d0',
                  background: 'transparent',
                  transition: 'all 0.15s ease',
                  borderRadius: 0,
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = '#ffffff'; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = '#bbf7d0'; }}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Right side */}
      <div className="navbar-right" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        {/* Avatar Profile Chip */}
        <button
          className="navbar-player-chip"
          data-topbar-item="player"
          onClick={() => navigate('avatar_select')}
          style={{
            background: 'linear-gradient(135deg, rgba(16, 44, 30, 0.85) 0%, rgba(9, 24, 17, 0.95) 100%)',
            border: '1.5px solid rgba(74, 222, 128, 0.4)',
            borderRadius: '100px',
            padding: '3px 10px 3px 4px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          title="Open Avatar Wardrobe"
        >
          <div style={{
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            overflow: 'hidden',
            border: '1.5px solid #4ade80',
          }}>
            <img
              src={(gameState.avatar && gameState.avatar.avatarImg) || '/avatars/frog_avatar.jpg'}
              alt="Avatar"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <span className="navbar-player-name" style={{
            fontSize: '0.74rem',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: '#f0fdf4',
            maxWidth: '120px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {gameState.playerName?.trim() ? gameState.playerName : 'Eco Cadet'}
          </span>
          <span className="navbar-player-rank" style={{
            fontSize: '0.62rem',
            background: 'rgba(74, 222, 128, 0.2)',
            border: '1px solid rgba(74, 222, 128, 0.35)',
            color: '#86efac',
            fontWeight: 800,
            padding: '1px 6px',
            borderRadius: '100px',
            letterSpacing: '0.04em',
          }}>
            CADET
          </span>
        </button>

        {/* Score badge */}
        <div className="badge badge-green navbar-points" data-topbar-item="points" style={{ fontFamily: 'var(--font-mono)', borderRadius: '100px', padding: '0.3rem 0.75rem' }}>
          {gameState.gameStarted ? gameState.score : 0} PTS
        </div>

        {/* Presentation mode */}
        <button
          className="btn btn-icon btn-ghost navbar-icon-button"
          data-topbar-item="presentation"
          onClick={onTogglePresentation}
          title="Toggle Presentation Mode"
          aria-label="Toggle presentation mode"
        >
          <Maximize2 size={14} />
        </button>

        {/* New game (only if started) */}
        {gameState.gameStarted && (
          <button
            className="btn btn-icon btn-ghost navbar-icon-button"
            data-topbar-item="reset"
            onClick={confirmNewGame}
            title="New game"
            aria-label="New game"
          >
            <RotateCcw size={14} />
          </button>
        )}

        {/* Mobile menu */}
        <button
          className="btn btn-icon btn-ghost mobile-menu-btn navbar-mobile-menu-trigger"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="navbar-drawer" style={{
          position: 'absolute',
          top: '3.5rem',
          left: 0,
          right: 0,
          background: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-card)',
          padding: '0.5rem',
          zIndex: 99,
        }}>
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            return (
            <button
              className="navbar-drawer-row"
                key={item.id}
                onClick={() => { navigate(item.id); setMenuOpen(false); }}
                style={{
                  width: '100%',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.8125rem',
                  color: 'var(--text-primary)',
                  textAlign: 'left',
                }}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
          <button className="navbar-drawer-row" type="button" onClick={confirmNewGame}>
            <RotateCcw size={16} />New game
          </button>
          {accountType && <div className="navbar-account-status" aria-label={`Signed in as ${accountType === 'google' ? 'Google' : 'Guest'}`}><UserRound size={15}/><span>{accountType === 'google' ? 'Signed in · Google' : 'Playing as Guest'}</span></div>}
          {accountType !== 'google' && <button className="navbar-drawer-row" type="button" onClick={() => { setMenuOpen(false); onSignInGoogle?.(); }}><LogIn size={16}/>Sign in with Google</button>}
          {accountType && <button className="navbar-drawer-row" type="button" onClick={() => { setMenuOpen(false); onSignOut?.(); }}><LogOut size={16}/>Sign out</button>}
          <button
            className="navbar-drawer-row navbar-effects-row"
            type="button"
            role="switch"
            aria-checked={reduceEffects}
            onClick={onToggleReduceEffects}
            style={{
              width: '100%', background: 'rgba(74,222,128,.08)', border: '1px solid rgba(74,222,128,.2)',
              cursor: 'pointer', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', display: 'flex',
              alignItems: 'center', justifyContent: 'space-between', fontFamily: 'var(--font-mono)',
              fontSize: '0.8125rem', color: 'var(--text-primary)', textAlign: 'left', marginTop: '0.35rem',
            }}
          >
            <span><Sparkles size={16} style={{ verticalAlign: 'middle', marginRight: '0.75rem' }} />Reduce effects</span>
            <span>{reduceEffects ? 'ON' : 'OFF'}</span>
          </button>
          <button className="navbar-drawer-row navbar-privacy-row" onClick={() => { setMenuOpen(false); onOpenPrivacy?.(); }}><Info size={16}/>Privacy &amp; data</button>
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .desktop-nav { display: none !important; }
        }
        @media (min-width: 769px) {
          .mobile-menu-btn { display: none !important; }
        }
      `}</style>
    </header>
  );
}
