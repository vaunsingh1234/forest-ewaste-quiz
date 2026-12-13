import { useCallback, useMemo } from 'react';
import { QUIZ_BANK, QUIZ_SCORING } from '../data/quizBank';

const FIELD_TYPES = new Set(['scenario', 'mcq', 'myth']);

export const splitZoneQuestions = (zoneId) => {
  const questions = QUIZ_BANK[zoneId]?.questions || [];
  return {
    field: questions.filter(question => FIELD_TYPES.has(question.type)),
    puzzles: questions.filter(question => !FIELD_TYPES.has(question.type)),
  };
};

const emptyProgress = () => ({
  answers: {},
  solvedPuzzles: [],
  puzzleDrafts: {},
  puzzlePoints: {},
  retryDone: [],
  streak: 0,
  hintsUsed: [],
  cleared: false,
  result: null,
});

export function useQuiz(zoneId, gameState, updateState) {
  const bank = QUIZ_BANK[zoneId];
  const parts = useMemo(() => splitZoneQuestions(zoneId), [zoneId]);
  const progress = gameState.quizProgress?.[zoneId] || emptyProgress();

  const persist = useCallback((transform) => {
    updateState(previous => {
      const old = previous.quizProgress?.[zoneId] || emptyProgress();
      const next = transform(old);
      return { ...previous, quizProgress: { ...(previous.quizProgress || {}), [zoneId]: next } };
    });
  }, [updateState, zoneId]);

  const answerField = useCallback((question, answer, retry = false) => {
    const correct = question.type === 'myth'
      ? answer === question.answer
      : question.type === 'scenario'
        ? Boolean(question.choices.find(choice => choice.id === answer)?.best)
        : answer === question.answer;
    const current = gameState.quizProgress?.[zoneId] || emptyProgress();
    const existing = current.answers[question.id];
    if ((!retry && existing) || (retry && existing?.retryAnswer != null)) return null;
    const priorStreak = gameState.quizStreak ?? current.streak;
    const streak = retry ? priorStreak : (correct ? priorStreak + 1 : 0);
    const base = QUIZ_SCORING.base[question.difficulty] || QUIZ_SCORING.base[1];
    const streakPoints = retry ? 0 : (QUIZ_SCORING.streakBonus[Math.min(streak, QUIZ_SCORING.streakBonus.length - 1)] || 0);
    const earned = correct ? Math.floor((retry ? base / 2 : base + streakPoints)) : 0;
    const choice = question.type === 'scenario' ? question.choices.find(item => item.id === answer) : null;
    const effects = choice?.effects;

    persist(previous => ({
      ...previous,
      streak,
      answers: {
        ...previous.answers,
        [question.id]: retry
          ? { ...existing, retryAnswer: answer, retryCorrect: correct, finalCorrect: correct, retryScore: earned }
          : { answer, correct, finalCorrect: correct, score: earned, retryAnswer: null, retryCorrect: null },
      },
      retryDone: retry && !previous.retryDone.includes(question.id)
        ? [...previous.retryDone, question.id]
        : previous.retryDone,
    }));

    updateState(previous => {
      const newDecision = { deviceId: question.id, choice: answer, correct, score: retry ? 0 : earned, timestamp: Date.now(), questionType: question.type };
      const decisions = retry
        ? (previous.decisions || []).map(item => item.deviceId === question.id ? { ...item, retryChoice: answer, retryCorrect: correct, correct: correct || item.correct } : item)
        : [...(previous.decisions || []), newDecision];
      return {
        ...previous,
        score: previous.score + earned,
        quizStreak: retry ? (previous.quizStreak || 0) : streak,
        decisions,
        badDecisions: !retry && !correct ? previous.badDecisions + 1 : previous.badDecisions,
        ecoImpact: !retry && effects ? Math.max(-100, Math.min(100, previous.ecoImpact + effects.eco)) : previous.ecoImpact,
        resourceRecovery: !retry && effects ? Math.max(-100, Math.min(100, previous.resourceRecovery + effects.recovery)) : previous.resourceRecovery,
        cityRisk: !retry && effects ? Math.max(0, Math.min(100, previous.cityRisk + effects.risk)) : previous.cityRisk,
      };
    });
    return { correct, earned, answer, effects, feedback: choice?.feedback };
  }, [gameState, persist, updateState, zoneId]);

  const solvePuzzle = useCallback((question) => {
    const current = gameState.quizProgress?.[zoneId] || emptyProgress();
    if (current.solvedPuzzles.includes(question.id)) return null;
    const streak = (gameState.quizStreak ?? current.streak) + 1;
    const base = QUIZ_SCORING.base[question.difficulty] || QUIZ_SCORING.base[1];
    const earned = base + (QUIZ_SCORING.streakBonus[Math.min(streak, QUIZ_SCORING.streakBonus.length - 1)] || 0);
    persist(previous => ({
      ...previous,
      streak,
      solvedPuzzles: previous.solvedPuzzles.includes(question.id) ? previous.solvedPuzzles : [...previous.solvedPuzzles, question.id],
      puzzleDrafts: { ...previous.puzzleDrafts, [question.id]: {} },
      puzzlePoints: { ...(previous.puzzlePoints || {}), [question.id]: earned },
    }));
    updateState(previous => ({ ...previous, score: previous.score + earned, quizStreak: streak }));
    return { correct: true, earned };
  }, [gameState, persist, updateState, zoneId]);

  const saveDraft = useCallback((questionId, draft) => {
    persist(previous => ({
      ...previous,
      puzzleDrafts: { ...previous.puzzleDrafts, [questionId]: draft },
    }));
  }, [persist]);

  const useHint = useCallback((questionId) => {
    const current = gameState.quizProgress?.[zoneId] || emptyProgress();
    if (current.hintsUsed.includes(questionId)) return false;
    persist(previous => ({ ...previous, hintsUsed: [...previous.hintsUsed, questionId] }));
    updateState(previous => ({ ...previous, score: Math.max(0, previous.score - QUIZ_SCORING.hintCost) }));
    return true;
  }, [gameState, persist, updateState, zoneId]);

  return { bank, ...parts, progress, answerField, solvePuzzle, saveDraft, useHint };
}

export { emptyProgress };
