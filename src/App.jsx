import React, { useState, useEffect, useRef } from 'react';
import { useGameState } from './hooks/useGameState';
import { useTimer } from './hooks/useTimer';
import Navbar from './components/Navbar';
import GameHUD from './components/GameHUD';
import AppShell from './components/AppShell';
import AchievementToast from './components/AchievementToast';
import LoadingScreen from './components/LoadingScreen';
import AvatarSelect from './pages/AvatarSelect';
import Home from './pages/Home';
import Briefing from './pages/Briefing';
import CityMap from './pages/CityMap';
import QuizZone, { QuizFinale } from './pages/QuizZone';
import Results from './pages/Results';
import Learn from './pages/Learn';
import ImpactDashboard from './pages/ImpactDashboard';
import AchievementsPage from './pages/AchievementsPage';
import Leaderboard from './pages/Leaderboard';
import { LEVELS } from './data/locations';
import UnlockModal from './components/UnlockModal';
import ChibiGuideBot from './components/ChibiGuideBot';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, useAnimate } from 'framer-motion';
import AmbientParticles from './components/AmbientParticles';
import VisualBurst from './components/VisualBurst';
import { successHaptic, tapHaptic } from './utils/haptics';
import { ArrowLeft, Clock } from 'lucide-react';
import { ZoneIcon } from './components/ZoneIcons';
import { useCloudSync } from './hooks/useCloudSync';
import LoginScreen from './pages/LoginScreen';
import PrivacyDataModal from './components/PrivacyDataModal';

function PageInteractionMotion({ children }) {
  const [scope, animate] = useAnimate();
  const animatePressedButton = (event) => {
    const button = event.target.closest('button:not(:disabled)');
    if (button) {
      tapHaptic();
      animate(button, { scale: [1, 0.96, 1] }, { duration: 0.24, ease: 'easeOut' });
    }
  };

  return <div ref={scope} className="page-interaction-motion" onPointerDownCapture={animatePressedButton}>{children}</div>;
}

function AccountSwitchDialog({ onChoose, message = '' }) {
  return (
    <div className="account-switch-backdrop" role="dialog" aria-modal="true" aria-labelledby="account-switch-title">
      <section className="account-switch-card">
        <small>GOOGLE ACCOUNT</small>
        <h2 id="account-switch-title">Bring your progress to your account?</h2>
        <p>Your guest progress can be saved to this Google account. A newer save already in that account will always be kept.</p>
        {message && <p className="account-switch-note" role="status">{message}</p>}
        <div>
          <button type="button" onClick={() => onChoose(false)}>Start fresh</button>
          <button className="btn btn-primary" type="button" onClick={() => onChoose(true)}>Bring my progress</button>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [currentPage, setCurrentPage] = useState(() => window.localStorage.getItem('authChoice') ? 'loading' : 'login');
  const [reduceEffects, setReduceEffects] = useState(() => {
    const saved = window.localStorage.getItem('ewaste-reduce-effects');
    const systemPrefers = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowCore = (navigator.hardwareConcurrency || 8) <= 4;
    return saved === null ? (systemPrefers || lowCore) : saved === 'true';
  });
  const {
    gameState,
    newAchievements,
    updateState,
    updateAvatar,
    completeLocation,
    resetGame,
    replaceGameState,
    startGame,
    completeGame,
    getRank,
  } = useGameState();
  const cloud = useCloudSync(gameState, updateState, replaceGameState);
  const submittedRunRef = useRef('');
  const queryRouteRef = useRef(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const timer = useTimer(gameState.timeRemaining ?? 900, () => {
    updateState(prev => ({ ...prev, emergencyMode: true }));
  });

  // Sync timer with persisted state
  useEffect(() => {
    if (!cloud.authChoice || (cloud.authChoice === 'google' && (!cloud.identityReady || cloud.authStatus !== 'signed-in'))) { timer.pause(); return; }
    if (gameState.gameStarted && !gameState.gameCompleted) {
      timer.setTime(gameState.timeRemaining ?? 900);
      timer.start();
    } else timer.pause();
  }, [cloud.authChoice, cloud.identityReady, cloud.authStatus, gameState.runId, gameState.gameStarted, gameState.gameCompleted]);

  // Persist timer every 5 seconds
  useEffect(() => {
    if (timer.isRunning) {
      const interval = setInterval(() => {
        updateState(prev => ({ ...prev, timeRemaining: timer.timeRemaining }));
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [timer.isRunning, timer.timeRemaining]);

  // Query routes are web preview shortcuts only. The native Android build always
  // waits for an explicit login choice before entering any game page.
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    const urlParams = new URLSearchParams(window.location.search);
    const queryPage = urlParams.get('page');
    const previewPages = new Set(['home', 'avatar_select', 'briefing', 'map', 'tech_district', 'residential_block', 'repair_lab', 'scrap_yard', 'recycling_center', 'final-mystery', 'results', 'learn', 'achievements', 'impact', 'leaderboard']);
    if (previewPages.has(queryPage)) {
      queryRouteRef.current = true;
      setCurrentPage(queryPage);
    }
  }, []);

  useEffect(() => {
    if (queryRouteRef.current) return;
    if (cloud.authChoice === 'guest') {
      if (gameState.gameStarted && !gameState.gameCompleted) setCurrentPage('map');
      else if (gameState.gameCompleted) setCurrentPage('results');
      else setCurrentPage('home');
      return;
    }
    if (cloud.authStatus === 'loading' || !cloud.identityReady) return;
    if (!cloud.authChoice || cloud.authStatus !== 'signed-in') { setCurrentPage('login'); return; }
    if (cloud.accountSwitchOffer) { setCurrentPage('login'); return; }
    if (gameState.gameStarted && !gameState.gameCompleted) setCurrentPage('map');
    else if (gameState.gameCompleted) setCurrentPage('results');
    else setCurrentPage('home');
  }, [cloud.authChoice, cloud.authStatus, cloud.identityReady, cloud.accountSwitchOffer, gameState.gameStarted, gameState.gameCompleted]);

  const navigate = (page) => {
    let target = page;
    setCurrentPage(target);
    document.querySelector('.app-main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartMission = (name, grade) => {
    timer.pause();
    timer.setTime(900);
    startGame(name, grade);
    navigate('avatar_select');
  };

  const handleAcceptMission = () => {
    timer.start();
    navigate('map');
  };

  const [unlockedModalLevel, setUnlockedModalLevel] = useState(null);
  const [celebrationKey, setCelebrationKey] = useState(0);

  const handleLocationSelect = (locationId) => {
    if (!gameState.unlockedLocations.includes(locationId)) return;
    navigate(locationId.replace('-', '_'));
  };

  const handleLocationComplete = (locationId, nextLocationId, bonusScore) => {
    successHaptic();
    const alreadyCompleted = gameState.completedLocations.includes(locationId);
    setCelebrationKey(value => value + 1);
    completeLocation(locationId);

    if (bonusScore && !alreadyCompleted) {
      updateState(prev => ({ ...prev, score: prev.score + bonusScore }));
    }

    if (alreadyCompleted) {
      navigate('map');
      return;
    }

    const allLocationIds = LEVELS.map(l => l.id);
    const completedAfter = gameState.completedLocations.includes(locationId)
      ? gameState.completedLocations
      : [...gameState.completedLocations, locationId];

    if (allLocationIds.every(l => completedAfter.includes(l))) {
      navigate('final-mystery');
    } else {
      if (nextLocationId) {
        const nextLevelObj = LEVELS.find(l => l.id === nextLocationId);
        if (nextLevelObj) {
          setUnlockedModalLevel(nextLevelObj);
        }
      }
      navigate('map');
    }
  };

  const handleResetGame = () => {
    timer.pause();
    timer.reset();
    resetGame();
    navigate('home');
  };

  const handleCompleteGame = () => {
    timer.pause();
    updateState(prev => ({ ...prev, timeRemaining: timer.timeRemaining }));
    completeGame();
    navigate('results');
  };

  useEffect(() => {
    if (currentPage !== 'results' || !gameState.gameCompleted) return;
    const runId = gameState.runId || (() => {
      const key = 'ewaste-current-result-run';
      let value = localStorage.getItem(key);
      if (!value) { value = `run-${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem(key, value); }
      return value;
    })();
    if (submittedRunRef.current === runId) return;
    submittedRunRef.current = runId;
    cloud.submitScore({ runId, nickname: gameState.playerName || 'Eco Cadet', score: gameState.score || 0, rankTitle: getRank(gameState.score || 0).rank, timeUsed: Math.max(0, 900 - (gameState.timeRemaining || 0)), zonesCleared: gameState.completedLocations?.length || 0 });
  }, [currentPage, gameState.gameCompleted, gameState.runId, gameState.playerName, gameState.score, gameState.timeRemaining, gameState.completedLocations, cloud.submitScore, getRank]);

  const handleDeleteAccount = async () => {
    if (!window.confirm('Delete your account and its cloud data? This will also clear this device’s local game save and cannot be undone.')) return;
    const result = await cloud.deleteAccount();
    if (result.error) window.alert(`Your account could not be deleted: ${result.error}`);
    else if (result.offline) window.alert('Account deletion requires an internet connection.');
    else { setPrivacyOpen(false); setCurrentPage('login'); }
  };

  const handleSignOut = async () => {
    await cloud.signOut();
    setPrivacyOpen(false);
    setCurrentPage('login');
  };

  const handleGoogleSignIn = async () => {
    const result = await cloud.signInWithGoogle();
    if (result?.error && currentPage !== 'login') window.alert(result.error);
    return result;
  };

  const handleGuestSignIn = () => {
    const result = cloud.signInAsGuest();
    navigate('home');
    return result;
  };

  const inMission = gameState.gameStarted && !gameState.gameCompleted &&
    !['home', 'avatar_select', 'briefing', 'results', 'learn', 'achievements', 'impact', 'leaderboard', 'loading'].includes(currentPage);

  if (currentPage === 'loading') {
    return <AppShell className="loading-shell" header={<div />}><LoadingScreen /></AppShell>;
  }

  if (currentPage === 'login') {
    return (
      <AppShell
        className="auth-gate"
        header={<div />}
        overlays={(
          <>
            {privacyOpen && <PrivacyDataModal onClose={() => setPrivacyOpen(false)} onDeleteAccount={handleDeleteAccount} accountType={cloud.accountType} email={cloud.email} cloudStatus={cloud.cloudStatus} />}
            {cloud.accountSwitchOffer && <AccountSwitchDialog message={cloud.authMessage} onChoose={cloud.resolveAccountSwitch} />}
          </>
        )}
      >
        <LoginScreen onGoogle={handleGoogleSignIn} onGuest={handleGuestSignIn} onOpenPrivacy={() => setPrivacyOpen(true)} message={cloud.authMessage} details={cloud.authDetails} />
      </AppShell>
    );
  }

  const pageTitleMap = {
    home: 'Home',
    avatar_select: 'Wardrobe & Avatar Studio',
    briefing: 'Mission Briefing',
    map: 'City Map',
    tech_district: 'Tech District',
    residential_block: 'Residential Block',
    repair_lab: 'Repair Lab',
    scrap_yard: 'Scrap Yard',
    recycling_center: 'Recycling Center',
    'final-mystery': 'Final Mystery',
    results: 'Impact Report',
    learn: 'Learn',
    achievements: 'Achievements',
    impact: 'Impact Dashboard',
    leaderboard: 'Leaderboard',
  };

  const zonePages = {
    tech_district: { id: 'tech-district', title: 'TECH DISTRICT' },
    residential_block: { id: 'residential-block', title: 'RESIDENTIAL BLOCK' },
    repair_lab: { id: 'repair-lab', title: 'REPAIR LAB' },
    scrap_yard: { id: 'scrap-yard', title: 'SCRAP YARD' },
    recycling_center: { id: 'recycling-center', title: 'RECYCLING CENTER' },
  };
  const compactZone = zonePages[currentPage];

  return (
    <AppShell
      className={`app${reduceEffects ? ' reduce-effects' : ''}${compactZone ? ' compact-zone-mode' : ''}`}
      background={<AmbientParticles enabled={!reduceEffects} />}
      header={(
        <>
          <Navbar
            currentPage={currentPage}
            title={compactZone?.title || 'THE LAST DEVICE'}
            navigate={navigate}
            gameState={gameState}
            inMission={inMission}
            onReset={handleResetGame}
            presentationMode={gameState.presentationMode}
            onTogglePresentation={() => updateState(prev => ({ ...prev, presentationMode: !prev.presentationMode }))}
            reduceEffects={reduceEffects}
            onToggleReduceEffects={() => setReduceEffects(value => {
              const next = !value;
              window.localStorage.setItem('ewaste-reduce-effects', String(next));
              return next;
            })}
            cloudStatus={cloud.cloudStatus}
            accountType={cloud.accountType}
            onSignInGoogle={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
          {inMission && !gameState.presentationMode && (
            <GameHUD gameState={gameState} timer={timer} emergencyMode={gameState.emergencyMode} />
          )}
          {!compactZone && (
            <div className="compact-shell-meta">
              <strong>{pageTitleMap[currentPage] || 'E-WASTE: THE LAST DEVICE'}</strong>
              {inMission && <div className="compact-zone-stats" aria-label="Mission stats">
                <span className="compact-zone-chip"><Clock size={13} /> {timer.formattedTime}</span>
                <span className="compact-zone-chip">★ {gameState.score}</span>
                <span className="compact-zone-chip">{gameState.completedLocations.length}/5</span>
              </div>}
            </div>
          )}
          {compactZone && (
            <div className="compact-zone-bar">
              <button className="compact-zone-back" onClick={() => navigate('map')} aria-label="Back"><ArrowLeft size={20} /></button>
              <ZoneIcon locationId={compactZone.id} size={25} />
              <div className="compact-zone-title">
                <strong>{compactZone.title}</strong>
              </div>
              <div className="compact-zone-stats" aria-label="Mission stats">
                <span className="compact-zone-chip"><Clock size={13} /> {timer.formattedTime}</span>
                <span className="compact-zone-chip">★ {gameState.score}</span>
                <span className="compact-zone-chip">{gameState.completedLocations.length}/5</span>
              </div>
            </div>
          )}
        </>
      )}
      overlays={(
        <>
          {!Capacitor.isNativePlatform() && (
            <div className="rotate-phone-overlay" role="alert" aria-live="polite">
              <div className="rotate-phone-icon">↻</div>
              <strong>Rotate your phone</strong>
              <span>This game is designed for landscape play.</span>
            </div>
          )}
          <AchievementToast achievements={newAchievements} />
          {cloud.restoreOffer && <div className="cloud-restore-backdrop" role="dialog" aria-modal="true" aria-labelledby="cloud-restore-title"><section className="cloud-restore-card"><small>CLOUD SAVE FOUND</small><h2 id="cloud-restore-title">Restore progress?</h2><p>This cloud save is newer than the local save on this device. Restoring replaces the local game progress.</p><div><button onClick={cloud.dismissRestore}>KEEP THIS DEVICE</button><button className="btn btn-primary" onClick={cloud.restoreProgress}>RESTORE PROGRESS</button></div></section></div>}
            {cloud.accountSwitchOffer && <AccountSwitchDialog message={cloud.authMessage} onChoose={cloud.resolveAccountSwitch} />}
            {privacyOpen && <PrivacyDataModal onClose={() => setPrivacyOpen(false)} onDeleteAccount={handleDeleteAccount} accountType={cloud.accountType} email={cloud.email} cloudStatus={cloud.cloudStatus} />}
          {celebrationKey > 0 && <VisualBurst id={celebrationKey} />}
          {unlockedModalLevel && (
            <UnlockModal
              level={unlockedModalLevel}
              onEnter={() => {
                const page = unlockedModalLevel.id.replace('-', '_');
                setUnlockedModalLevel(null);
                navigate(page);
              }}
              onClose={() => setUnlockedModalLevel(null)}
            />
          )}
          {currentPage !== 'loading' && currentPage !== 'home' && (
            <ChibiGuideBot currentPage={currentPage} gameState={gameState} updateState={updateState} navigate={navigate} />
          )}
        </>
      )}
    >
        <MotionConfig reducedMotion="user">
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentPage}
          className="page-motion-stage"
          initial={{ opacity: 0, y: 9, scale: 0.995 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.997 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
        <PageInteractionMotion>
        {currentPage === 'home' && (
          <Home
            onStart={handleStartMission}
            gameState={gameState}
            navigate={navigate}
            updateState={updateState}
            reduceEffects={reduceEffects}
          />
        )}
        {currentPage === 'avatar_select' && (
          <AvatarSelect
            gameState={gameState}
            updateAvatar={updateAvatar}
            onProceed={(name, avatar) => {
              if (name) updateState(prev => ({ ...prev, playerName: name }));
              if (avatar) updateAvatar(avatar);
              navigate('briefing');
            }}
            onSaveNickname={cloud.saveNickname}
            navigate={navigate}
          />
        )}
        {currentPage === 'briefing' && (
          <Briefing onAccept={handleAcceptMission} playerName={gameState.playerName} gameState={gameState} reduceEffects={reduceEffects} />
        )}
        {currentPage === 'map' && (
          <CityMap
            gameState={gameState}
            onLocationSelect={handleLocationSelect}
            navigate={navigate}
            timer={timer}
            reduceEffects={reduceEffects}
          />
        )}
        {currentPage === 'tech_district' && <QuizZone zoneId="tech-district" gameState={gameState} updateState={updateState} onComplete={() => handleLocationComplete('tech-district', 'residential-block', 150)} navigate={navigate} timer={timer} reduceEffects={reduceEffects} />}
        {currentPage === 'residential_block' && <QuizZone zoneId="residential-block" gameState={gameState} updateState={updateState} onComplete={() => handleLocationComplete('residential-block', 'repair-lab', 120)} navigate={navigate} timer={timer} reduceEffects={reduceEffects} />}
        {currentPage === 'repair_lab' && <QuizZone zoneId="repair-lab" gameState={gameState} updateState={updateState} onComplete={() => handleLocationComplete('repair-lab', 'scrap-yard', 130)} navigate={navigate} timer={timer} reduceEffects={reduceEffects} />}
        {currentPage === 'scrap_yard' && <QuizZone zoneId="scrap-yard" gameState={gameState} updateState={updateState} onComplete={() => handleLocationComplete('scrap-yard', 'recycling-center', 140)} navigate={navigate} timer={timer} reduceEffects={reduceEffects} />}
        {currentPage === 'recycling_center' && <QuizZone zoneId="recycling-center" gameState={gameState} updateState={updateState} onComplete={() => handleLocationComplete('recycling-center', null, 160)} navigate={navigate} timer={timer} reduceEffects={reduceEffects} />}
        {currentPage === 'final-mystery' && <QuizFinale gameState={gameState} updateState={updateState} onComplete={handleCompleteGame} reduceEffects={reduceEffects} />}
        {currentPage === 'results' && (
          <Results
            gameState={gameState}
            getRank={getRank}
            timer={timer}
            navigate={navigate}
            onReset={handleResetGame}
          />
        )}
        {currentPage === 'learn' && (
          <Learn navigate={navigate} />
        )}
        {currentPage === 'achievements' && (
          <AchievementsPage gameState={gameState} navigate={navigate} />
        )}
        {currentPage === 'impact' && (
          <ImpactDashboard gameState={gameState} navigate={navigate} />
        )}
        {currentPage === 'leaderboard' && (
          <Leaderboard gameState={gameState} getRank={getRank} navigate={navigate} userId={cloud.userId} supabaseEnabled={cloud.supabaseEnabled} />
        )}
        </PageInteractionMotion>
        </motion.div>
        </AnimatePresence>
        </MotionConfig>
    </AppShell>
  );
}
