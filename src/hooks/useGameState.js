import { useState, useCallback, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { achievements } from '../data/achievements';
import { LEVELS } from '../data/locations';
import { DEFAULT_AVATAR } from '../data/avatars';
import { QUIZ_BANK } from '../data/quizBank';

const repairProgressionState = (state) => {
  if (!state) return state;
  const priorCompleted = Array.isArray(state.completedLocations) ? [...state.completedLocations] : [];
  const hasNewQuizClear = (zoneId) => {
    const progress = state.quizProgress?.[zoneId];
    if (progress?.cleared) return true;
    const questions = QUIZ_BANK[zoneId]?.questions || [];
    const field = questions.filter(question => ['scenario', 'mcq', 'myth'].includes(question.type));
    const puzzles = questions.filter(question => !['scenario', 'mcq', 'myth'].includes(question.type));
    const fieldDone = field.every(question => Boolean(progress?.answers?.[question.id]));
    const puzzleDone = puzzles.every(question => progress?.solvedPuzzles?.includes(question.id));
    const missed = field.filter(question => progress?.answers?.[question.id] && !progress.answers[question.id].finalCorrect).map(question => question.id);
    const retriesDone = missed.every(id => progress?.retryDone?.includes(id));
    return fieldDone && puzzleDone && retriesDone;
  };

  // One-time migration: legacy device/puzzle completion alone no longer clears a zone.
  const completed = priorCompleted.filter(hasNewQuizClear);
  const unlocked = ['tech-district'];
  for (let i = 0; i < LEVELS.length - 1; i++) {
    if (completed.includes(LEVELS[i].id)) unlocked.push(LEVELS[i + 1].id);
    else break;
  }

  const finalCompleted = Array.from(new Set(completed));
  const finalUnlocked = Array.from(new Set(unlocked));
  const savedUnlocked = state.unlockedLocations || [];
  const progressionChanged = finalUnlocked.length !== savedUnlocked.length || finalUnlocked.some((id, index) => id !== savedUnlocked[index]);

  let modified = { ...state };
  if (!modified.avatar || !modified.avatar.headgearId) {
    modified.avatar = DEFAULT_AVATAR;
  }

  if (
    finalCompleted.length !== priorCompleted.length ||
    progressionChanged ||
    !state.avatar
  ) {
    return {
      ...modified,
      completedLocations: finalCompleted,
      unlockedLocations: finalUnlocked,
    };
  }

  return modified;
};

export const INITIAL_STATE = {
  playerName: '',
  studentGrade: '3rd', // '1st' | '2nd' | '3rd' | '4th' | '5th' standard
  guideEnabled: true,
  avatar: DEFAULT_AVATAR,
  score: 0,
  ecoImpact: 0,
  resourceRecovery: 0,
  cityRisk: 0,
  timeRemaining: 900, // 15 minutes
  completedLocations: [],
  inspectedDevices: [],
  decisions: [],
  achievements: [],
  clues: [],
  unlockedLocations: ['tech-district'],
  gameCompleted: false,
  gameStarted: false,
  emergencyMode: false,
  completedPuzzles: [],
  circuitPuzzlePlacements: {},
  recyclingScore: 0,
  hazardsFound: 0,
  foundHazardIds: [],
  scrapRouteSolved: false,
  recyclingSortedItems: {},
  revealedMysteryCauses: [],
  finalMysteryPhase: 'reveal',
  finalMysteryActions: [],
  finalMysteryReasoning: [],
  finalMysteryComplete: false,
  finalMysteryEvaluation: null,
  quizProgress: {},
  quizResults: {},
  quizStreak: 0,
  finaleQuiz: { phase: 'reveal', index: 0, draft: {}, pledges: [] },
  easterEggs: [],
  devicesRepaired: 0,
  devicesRecycled: 0,
  devicesDonated: 0,
  badDecisions: 0,
  presentationMode: false,
};

export function createInitialGameState() {
  return JSON.parse(JSON.stringify(INITIAL_STATE));
}

export function useGameState() {
  const [gameState, setGameState] = useLocalStorage('ewaste-game-state', INITIAL_STATE);
  const [newAchievements, setNewAchievements] = useState([]);

  // Self-healing progression migration on load
  useEffect(() => {
    setGameState(prev => repairProgressionState(prev));
  }, [setGameState]);

  // Check and unlock achievements
  const checkAchievements = useCallback((state) => {
    const unlocked = [];
    achievements.forEach(achievement => {
      if (!state.achievements.includes(achievement.id)) {
        try {
          if (achievement.condition(state)) {
            unlocked.push(achievement);
          }
        } catch (e) {
          // Silently ignore condition errors
        }
      }
    });
    return unlocked;
  }, []);

  const updateState = useCallback((updates) => {
    setGameState(prev => {
      const next = typeof updates === 'function' ? updates(prev) : { ...prev, ...updates };
      
      // Check achievements
      const newlyUnlocked = [];
      for (let pass = 0; pass < achievements.length; pass += 1) {
        const unlockedThisPass = checkAchievements(next);
        if (unlockedThisPass.length === 0) break;
        newlyUnlocked.push(...unlockedThisPass);
        next.achievements = [...(next.achievements || []), ...unlockedThisPass.map(a => a.id)];
        next.score = (next.score || 0) + unlockedThisPass.reduce((sum, achievement) => sum + (achievement.points || 0), 0);
      }
      if (newlyUnlocked.length > 0) {
        setNewAchievements(newlyUnlocked);
        setTimeout(() => setNewAchievements([]), 5000);
      }
      
      return next;
    });
  }, [setGameState, checkAchievements]);

  const addScore = useCallback((points) => {
    updateState(prev => ({ ...prev, score: prev.score + points }));
  }, [updateState]);

  const updateEcoMetrics = useCallback((ecoImpact, resourceRecovery, cityRisk) => {
    updateState(prev => ({
      ...prev,
      ecoImpact: Math.max(-100, Math.min(100, prev.ecoImpact + ecoImpact)),
      resourceRecovery: Math.max(-100, Math.min(100, prev.resourceRecovery + resourceRecovery)),
      cityRisk: Math.max(0, Math.min(100, prev.cityRisk + cityRisk)),
    }));
  }, [updateState]);

  const recordDecision = useCallback((deviceId, choice, correct, score, ecoImpact, resourceRecovery, cityRisk) => {
    updateState(prev => {
      const newDecision = { deviceId, choice, correct, score, timestamp: Date.now() };
      return {
        ...prev,
        decisions: [...prev.decisions, newDecision],
        score: prev.score + score,
        ecoImpact: Math.max(-100, Math.min(100, prev.ecoImpact + ecoImpact)),
        resourceRecovery: Math.max(-100, Math.min(100, prev.resourceRecovery + resourceRecovery)),
        cityRisk: Math.max(0, Math.min(100, prev.cityRisk + cityRisk)),
        badDecisions: correct ? prev.badDecisions : prev.badDecisions + 1,
        devicesRecycled: choice === 'recycle' ? prev.devicesRecycled + 1 : prev.devicesRecycled,
        devicesRepaired: choice === 'repair' ? prev.devicesRepaired + 1 : prev.devicesRepaired,
        devicesDonated: choice === 'reuse' ? prev.devicesDonated + 1 : prev.devicesDonated,
      };
    });
  }, [updateState]);

  const markDeviceInspected = useCallback((deviceId) => {
    updateState(prev => {
      if (prev.inspectedDevices.includes(deviceId)) return prev;
      return { ...prev, inspectedDevices: [...prev.inspectedDevices, deviceId] };
    });
  }, [updateState]);

  const completeLocation = useCallback((locationId) => {
    updateState(prev => {
      const completedLocations = prev.completedLocations.includes(locationId)
        ? prev.completedLocations
        : [...prev.completedLocations, locationId];

      const currentLevelIndex = LEVELS.findIndex(l => l.id === locationId);
      let unlockedLocations = prev.unlockedLocations ? [...prev.unlockedLocations] : ['tech-district'];

      if (currentLevelIndex !== -1 && currentLevelIndex + 1 < LEVELS.length) {
        const nextLevelId = LEVELS[currentLevelIndex + 1].id;
        if (!unlockedLocations.includes(nextLevelId)) {
          unlockedLocations.push(nextLevelId);
        }
      }

      // Ensure chain of unlocks
      for (let i = 0; i < LEVELS.length - 1; i++) {
        const curId = LEVELS[i].id;
        const nxtId = LEVELS[i + 1].id;
        if (completedLocations.includes(curId) && !unlockedLocations.includes(nxtId)) {
          unlockedLocations.push(nxtId);
        }
      }

      const finalCompleted = Array.from(new Set(completedLocations));
      const finalUnlocked = Array.from(new Set(unlockedLocations));

      console.log('GAME PROGRESSION', {
        completedLevels: finalCompleted,
        unlockedLevels: finalUnlocked
      });

      return {
        ...prev,
        completedLocations: finalCompleted,
        unlockedLocations: finalUnlocked,
      };
    });
  }, [updateState]);

  const unlockLocation = useCallback((locationId) => {
    updateState(prev => {
      if (prev.unlockedLocations.includes(locationId)) return prev;
      return { ...prev, unlockedLocations: [...prev.unlockedLocations, locationId] };
    });
  }, [updateState]);

  const completePuzzle = useCallback((puzzleId) => {
    updateState(prev => {
      if (prev.completedPuzzles.includes(puzzleId)) return prev;
      return { ...prev, completedPuzzles: [...prev.completedPuzzles, puzzleId] };
    });
  }, [updateState]);

  const addEasterEgg = useCallback((eggId) => {
    updateState(prev => {
      if (prev.easterEggs.includes(eggId)) return prev;
      return { ...prev, easterEggs: [...prev.easterEggs, eggId], score: prev.score + 75 };
    });
  }, [updateState]);

  const resetGame = useCallback(() => {
    setGameState(createInitialGameState());
    setNewAchievements([]);
  }, [setGameState]);

  const replaceGameState = useCallback((state) => {
    setGameState(state ? { ...createInitialGameState(), ...state } : createInitialGameState());
    setNewAchievements([]);
  }, [setGameState]);

  const startGame = useCallback((playerName, studentGrade = '3rd') => {
    updateState(prev => ({
      ...prev,
      playerName,
      studentGrade,
      runId: globalThis.crypto?.randomUUID?.() || `run-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      gameStarted: true,
      timeRemaining: 900,
    }));
  }, [updateState]);

  const completeGame = useCallback(() => {
    updateState(prev => ({ ...prev, gameCompleted: true }));
  }, [updateState]);

  const getRank = useCallback((score) => {
    if (score >= 1200) return { rank: 'NOVA CITY E-WASTE HERO', color: '#f59e0b', icon: '🏆' };
    if (score >= 900) return { rank: 'CIRCULAR ECONOMY CHAMPION', color: '#00d68f', icon: '🌿' };
    if (score >= 650) return { rank: 'ECO INVESTIGATOR', color: '#00b4d8', icon: '🔍' };
    if (score >= 400) return { rank: 'RESOURCE SAVER', color: '#8b5cf6', icon: '♻️' };
    return { rank: 'E-WASTE ROOKIE', color: '#8b9ab8', icon: '🎖️' };
  }, []);

  const updateAvatar = useCallback((avatarData) => {
    updateState(prev => ({
      ...prev,
      avatar: { ...(prev.avatar || DEFAULT_AVATAR), ...avatarData },
    }));
  }, [updateState]);

  return {
    gameState,
    newAchievements,
    updateState,
    updateAvatar,
    addScore,
    updateEcoMetrics,
    recordDecision,
    markDeviceInspected,
    completeLocation,
    completeLevel: completeLocation,
    unlockLocation,
    completePuzzle,
    addEasterEgg,
    resetGame,
    replaceGameState,
    startGame,
    completeGame,
    getRank,
  };
}
