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
import TechDistrict from './pages/TechDistrict';
import ResidentialBlock from './pages/ResidentialBlock';
import RepairLab from './pages/RepairLab';
import ScrapYard from './pages/ScrapYard';
import RecyclingCenter from './pages/RecyclingCenter';
import FinalMystery from './pages/FinalMystery';
import Results from './pages/Results';
import Learn from './pages/Learn';
import ImpactDashboard from './pages/ImpactDashboard';
import AchievementsPage from './pages/AchievementsPage';
import Leaderboard from './pages/Leaderboard';
import { LEVELS } from './data/locations';
import UnlockModal from './components/UnlockModal';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ChibiGuideBot from './components/ChibiGuideBot';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, useAnimate } from 'framer-motion';
import AmbientParticles from './components/AmbientParticles';
import VisualBurst from './components/VisualBurst';
import { successHaptic, tapHaptic } from './utils/haptics';
import { ArrowLeft, Clock } from 'lucide-react';
import { ZoneIcon } from './components/ZoneIcons';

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

export default function App() {
  const [currentPage, setCurrentPage] = useState('loading');
  const [isLoaded, setIsLoaded] = useState(false);
  const [compactZoneSubtitle, setCompactZoneSubtitle] = useState('');
  const compactZoneBackRef = useRef(null);
  const registerCompactZoneBack = useRef(handler => { compactZoneBackRef.current = handler; }).current;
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
    recordDecision,
    markDeviceInspected,
    completeLocation,
    unlockLocation,
    completePuzzle,
    addEasterEgg,
    resetGame,
    startGame,
    completeGame,
    getRank,
  } = useGameState();

  const timer = useTimer(gameState.timeRemaining ?? 900, () => {
    updateState(prev => ({ ...prev, emergencyMode: true }));
  });

  // Sync timer with persisted state
  useEffect(() => {
    if (gameState.gameStarted && !gameState.gameCompleted) {
      timer.setTime(gameState.timeRemaining ?? 900);
      timer.start();
    }
  }, []);

  // Persist timer every 5 seconds
  useEffect(() => {
    if (timer.isRunning) {
      const interval = setInterval(() => {
        updateState(prev => ({ ...prev, timeRemaining: timer.timeRemaining }));
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [timer.isRunning, timer.timeRemaining]);

  // Loading screen & routing
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const queryPage = urlParams.get('page');
    if (queryPage) {
      setIsLoaded(true);
      setCurrentPage(queryPage);
      return;
    }

    const timeout = setTimeout(() => {
      setIsLoaded(true);
      if (gameState.gameStarted && !gameState.gameCompleted) {
        setCurrentPage('map');
      } else if (gameState.gameCompleted) {
        setCurrentPage('results');
      } else {
        setCurrentPage('home');
      }
    }, 4000);
    return () => clearTimeout(timeout);
  }, []);

  const navigate = (page) => {
    let target = page;
    if (page === '/admin') target = 'admin';
    if (page === '/admin/dashboard') target = 'admin_dashboard';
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

  const [isAdminAuth, setIsAdminAuth] = useState(() => {
    return window.localStorage.getItem('ewaste-admin-auth') === 'true';
  });

  const inMission = gameState.gameStarted && !gameState.gameCompleted &&
    !['home', 'avatar_select', 'briefing', 'results', 'learn', 'achievements', 'impact', 'leaderboard', 'loading', 'admin', 'admin_dashboard'].includes(currentPage);

  if (currentPage === 'loading') {
    return <AppShell className="loading-shell" header={<div />}><LoadingScreen /></AppShell>;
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
              <button className="compact-zone-back" onClick={() => compactZoneBackRef.current ? compactZoneBackRef.current() : navigate('map')} aria-label="Back"><ArrowLeft size={20} /></button>
              <ZoneIcon locationId={compactZone.id} size={25} />
              <div className="compact-zone-title">
                <strong>{compactZone.title}</strong>
                {compactZoneSubtitle && <span>{compactZoneSubtitle}</span>}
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
        {currentPage === 'tech_district' && (
          <TechDistrict
            gameState={gameState}
            updateState={updateState}
            recordDecision={recordDecision}
            markDeviceInspected={markDeviceInspected}
            completePuzzle={completePuzzle}
            onComplete={() => handleLocationComplete('tech-district', 'residential-block', 150)}
            navigate={navigate}
            onCompactTitleChange={setCompactZoneSubtitle}
            onCompactBackChange={registerCompactZoneBack}
            addEasterEgg={addEasterEgg}
            reduceEffects={reduceEffects}
          />
        )}
        {currentPage === 'residential_block' && (
          <ResidentialBlock
            gameState={gameState}
            updateState={updateState}
            recordDecision={recordDecision}
            completePuzzle={completePuzzle}
            onComplete={() => handleLocationComplete('residential-block', 'repair-lab', 120)}
            navigate={navigate}
            onCompactTitleChange={setCompactZoneSubtitle}
            onCompactBackChange={registerCompactZoneBack}
          />
        )}
        {currentPage === 'repair_lab' && (
          <RepairLab
            gameState={gameState}
            recordDecision={recordDecision}
            onComplete={() => handleLocationComplete('repair-lab', 'scrap-yard', 130)}
            navigate={navigate}
            updateState={updateState}
          />
        )}
        {currentPage === 'scrap_yard' && (
          <ScrapYard
            gameState={gameState}
            updateState={updateState}
            onComplete={() => handleLocationComplete('scrap-yard', 'recycling-center', 140)}
            navigate={navigate}
            completePuzzle={completePuzzle}
            onCompactTitleChange={setCompactZoneSubtitle}
            onCompactBackChange={registerCompactZoneBack}
          />
        )}
        {currentPage === 'recycling_center' && (
          <RecyclingCenter
            gameState={gameState}
            updateState={updateState}
            onComplete={() => handleLocationComplete('recycling-center', null, 160)}
            navigate={navigate}
          />
        )}
        {currentPage === 'final-mystery' && (
          <FinalMystery
            gameState={gameState}
            updateState={updateState}
            onComplete={handleCompleteGame}
            navigate={navigate}
          />
        )}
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
          <Leaderboard gameState={gameState} getRank={getRank} navigate={navigate} />
        )}
        {currentPage === 'admin' && (
          <AdminLogin
            onLoginSuccess={() => setIsAdminAuth(true)}
            navigate={navigate}
          />
        )}
        {currentPage === 'admin_dashboard' && (
          isAdminAuth ? (
            <AdminDashboard
              gameState={gameState}
              onLogout={() => setIsAdminAuth(false)}
              navigate={navigate}
            />
          ) : (
            <AdminLogin
              onLoginSuccess={() => setIsAdminAuth(true)}
              navigate={navigate}
            />
          )
        )}
        </PageInteractionMotion>
        </motion.div>
        </AnimatePresence>
        </MotionConfig>
    </AppShell>
  );
}
