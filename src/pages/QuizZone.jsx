import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronRight, Clock3, HelpCircle, Leaf, LockKeyhole, RotateCcw, Sparkles, X } from 'lucide-react';
import { QUIZ_BANK, QUIZ_SCORING, ZONE_ORDER } from '../data/quizBank';
import { useQuiz } from '../hooks/useQuiz';
import { tapHaptic, successHaptic, warningHaptic } from '../utils/haptics';
import { ZoneIcon } from '../components/ZoneIcons';

const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
const clamp = (value) => Math.max(0, Math.min(100, value));
const EXISTING_PUZZLE_TITLES = {
  'tech-district': ['The Broken Circuit'],
  'residential-block': ['The Recycling Code', 'Data Security'],
  'scrap-yard': ['Hazard Hunt', 'Safe Route'],
};

export default function QuizZone({ zoneId, gameState, updateState, onComplete, navigate, timer, reduceEffects = false }) {
  const { bank, field, puzzles, progress, answerField, solvePuzzle, saveDraft, useHint } = useQuiz(zoneId, gameState, updateState);
  const [active, setActive] = useState(null);
  const [retryMode, setRetryMode] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [localDraft, setLocalDraft] = useState({});
  const [hintVisible, setHintVisible] = useState(false);
  const [hintUsedHere, setHintUsedHere] = useState(false);
  const [touchStart, setTouchStart] = useState(null);
  const completedRef = useRef(false);
  const answers = progress.answers || {};
  const solved = progress.solvedPuzzles || [];
  const doneField = field.filter(question => answers[question.id]).length;
  const donePuzzles = puzzles.filter(question => solved.includes(question.id)).length;
  const missedIds = field.filter(question => answers[question.id] && !answers[question.id].finalCorrect).map(question => question.id);
  const retryPending = missedIds.filter(id => !(progress.retryDone || []).includes(id));
  const firstPassReady = doneField === field.length && donePuzzles === puzzles.length;
  const zoneNumber = ZONE_ORDER.indexOf(zoneId) + 1;

  useEffect(() => {
    if (progress.cleared && progress.result) return;
    completedRef.current = false;
  }, [zoneId, progress.cleared]);

  const updateDraft = (questionId, value) => {
    setLocalDraft(value);
    saveDraft(questionId, value);
  };

  const openQuestion = (question, retry = false, isReview = false, part = 'field') => {
    tapHaptic();
    setActive({ question, retry, review: isReview, part });
    const saved = progress.puzzleDrafts?.[question.id] || {};
    setLocalDraft(saved);
    setHintVisible(false);
    setHintUsedHere((progress.hintsUsed || []).includes(question.id));
    setFeedback(null);
  };

  const answer = (question, value, retry = false) => {
    updateDraft(question.id, { ...localDraft, answer: value });
    const result = answerField(question, value, retry);
    if (!result) return;
    if (result.correct) successHaptic(); else warningHaptic();
    setFeedback({ ...result, question, retry, review: false });
  };

  const solve = (question) => {
    const result = solvePuzzle(question);
    if (!result) return;
    successHaptic();
    setFeedback({ ...result, correct: true, question, puzzle: true });
  };

  const purchaseHint = () => {
    if (useHint(active.question.id)) {
      setHintVisible(true);
      setHintUsedHere(true);
    } else setHintUsedHere(true);
  };

  const closeFeedback = () => {
    const question = feedback?.question;
    const retry = feedback?.retry;
    if (feedback?.retryable) {
      setFeedback(null);
      return;
    }
    setFeedback(null);
    if (retry) {
      const nextId = field.find(item => missedIds.includes(item.id) && item.id !== question.id && !(progress.retryDone || []).includes(item.id));
      if (nextId) openQuestion(nextId, true);
      else setActive(null);
    } else {
      setActive(null);
    }
  };

  const finalizeZone = () => {
    if (completedRef.current || progress.cleared || !firstPassReady || retryPending.length > 0) return;
    completedRef.current = true;
    const finalCorrectCount = field.filter(question => answers[question.id]?.finalCorrect).length + puzzles.length;
    const total = field.length + puzzles.length;
    const accuracy = total ? finalCorrectCount / total : 0;
    const stars = accuracy >= QUIZ_SCORING.stars.three ? 3 : accuracy >= QUIZ_SCORING.stars.two ? 2 : 1;
    const perfectBonus = accuracy === 1 ? QUIZ_SCORING.perfectZoneBonus : 0;
    const clue = bank.clue;
    const earnedXP = field.reduce((sum, question) => sum + (answers[question.id]?.score || 0) + (answers[question.id]?.retryScore || 0), 0)
      + puzzles.reduce((sum, question) => sum + (progress.puzzlePoints?.[question.id] || QUIZ_SCORING.base[question.difficulty]), 0)
      + perfectBonus;
    const result = { stars, accuracy: Math.round(accuracy * 100), xp: earnedXP, clue, completedAt: Date.now() };
    updateState(previous => ({
      ...previous,
      score: previous.score + perfectBonus,
      clues: previous.clues.some(item => item.id === clue.id) ? previous.clues : [...previous.clues, clue],
      quizResults: { ...(previous.quizResults || {}), [zoneId]: result },
      quizProgress: {
        ...(previous.quizProgress || {}),
        [zoneId]: { ...(previous.quizProgress?.[zoneId] || progress), cleared: true, result },
      },
    }));
  };

  useEffect(() => {
    if (firstPassReady && retryPending.length === 0 && !progress.cleared) finalizeZone();
  }, [firstPassReady, retryPending.join('|'), progress.cleared]);

  if (!bank) return <div className="quiz-zone-screen"><p>Quiz content not found for this district.</p></div>;

  const result = progress.result || gameState.quizResults?.[zoneId];
  const submitZone = () => {
    if (result && onComplete) onComplete();
  };

  return (
    <div className="quiz-zone-screen">
      <div className="quiz-zone-topline">
        <div className="quiz-zone-brand"><ZoneIcon locationId={zoneId} size={23} /><span>ZONE {String(zoneNumber).padStart(2, '0')} · {bank.title}</span></div>
        <div className="quiz-zone-counters"><span>FIELD DECISIONS <b>{doneField}/{field.length}</b></span><span>PUZZLES <b>{donePuzzles}/{puzzles.length}</b></span><span><Clock3 size={13}/>{timer?.formattedTime || '--:--'}</span><span>★ {gameState.score}</span></div>
      </div>

      {result ? (
        <ZoneResult result={result} gameState={gameState} onContinue={submitZone} reduceMotion={reduceEffects} />
      ) : (
        <div className="quiz-zone-columns">
          <section className="quiz-panel quiz-panel-field">
            <header className="quiz-panel-heading"><div><small>PART 1</small><h2>Field Decisions</h2></div><span className="quiz-progress-pill">{doneField}/{field.length}</span></header>
            {!active && <>
              <p className="quiz-zone-intro">{bank.intro}</p>
              <div className="quiz-case-grid">
                {field.map((question, index) => {
                  const state = answers[question.id];
                  const icon = { scenario: '⚑', mcq: '?', myth: '↔' }[question.type];
                  return <button className={`quiz-case-tile${state ? (state.finalCorrect ? ' is-correct' : ' is-wrong') : ''}`} key={question.id} onClick={() => openQuestion(question, false, Boolean(state))}>
                    <span className="quiz-case-type" aria-hidden="true">{state ? (state.finalCorrect ? <CheckCircle2 size={17}/> : <X size={17}/>) : icon}</span>
                    <span className="quiz-case-copy"><small>CASE {String(index + 1).padStart(2, '0')} · {question.type.toUpperCase()}</small><b>{question.prompt || question.statement}</b></span>
                    <span className="quiz-case-points">{state ? `${state.score + (state.retryScore || 0)} pts` : <ChevronRight size={16}/>}</span>
                  </button>;
                })}
              </div>
              {firstPassReady && missedIds.length > 0 && retryPending.length > 0 && <div className="quiz-retry-callout"><RotateCcw size={17}/><div><b>Retry the ones you missed</b><span>One more try earns half points.</span></div><button className="quiz-mini-button" onClick={() => { setRetryMode(true); openQuestion(field.find(item => retryPending.includes(item.id)), true); }}>START RETRY</button></div>}
              {doneField === field.length && donePuzzles < puzzles.length && <p className="quiz-gentle-prompt">Field Decisions done. The puzzle is waiting.</p>}
              {donePuzzles === puzzles.length && doneField < field.length && <p className="quiz-gentle-prompt"><Sparkles size={15}/> Puzzles solved. Finish the Field Decisions to clear the zone.</p>}
              {firstPassReady && retryPending.length === 0 && <p className="quiz-gentle-prompt"><Sparkles size={15}/> Both parts complete. Preparing your zone result…</p>}
            </>}
            {active && active.part !== 'puzzle' && <QuestionWorkspace key={`${active.question.id}-${active.retry ? 'retry' : 'first'}-${active.review ? 'review' : 'play'}`} active={active} draft={localDraft} updateDraft={value => updateDraft(active.question.id, value)} onAnswer={value => answer(active.question, value, active.retry)} onSolve={() => solve(active.question)} onAttemptResult={value => setFeedback({ ...value, question: active.question, puzzle: true, retryable: true })} onClose={() => { setActive(null); setFeedback(null); }} onHint={purchaseHint} hintVisible={hintVisible} hintUsed={hintUsedHere} feedback={feedback} onRetry={() => setFeedback(null)} />}
          </section>

          <section className="quiz-panel quiz-panel-puzzle">
            <header className="quiz-panel-heading"><div><small>PART 2</small><h2>Investigation Puzzles</h2></div><span className="quiz-progress-pill">{donePuzzles}/{puzzles.length}</span></header>
            {!active || active.part !== 'puzzle' ? <div className="quiz-puzzle-list">
              {puzzles.map((question, index) => <article className={`quiz-puzzle-card${solved.includes(question.id) ? ' is-solved' : ''}`} key={question.id}>
                <div className="quiz-puzzle-number">0{index + 1}</div><div className="quiz-puzzle-info"><small>{question.type.toUpperCase()} · DIFFICULTY {question.difficulty}</small><b>{EXISTING_PUZZLE_TITLES[zoneId]?.[index] || `Puzzle 0${index + 1}`}</b><span>{solved.includes(question.id) ? <><CheckCircle2 size={14}/> SOLVED · +{(gameState.quizProgress?.[zoneId]?.puzzlePoints?.[question.id]) || QUIZ_SCORING.base[question.difficulty]} XP</> : question.prompt}</span></div><button className="quiz-open-button" onClick={() => openQuestion(question, false, solved.includes(question.id), 'puzzle')}>{solved.includes(question.id) ? 'REVIEW' : 'OPEN'} <ChevronRight size={15}/></button>
              </article>)}
            </div> : null}
            {active?.part === 'puzzle' && <QuestionWorkspace key={`${active.question.id}-puzzle-${active.review ? 'review' : 'play'}`} active={active} draft={localDraft} updateDraft={value => updateDraft(active.question.id, value)} onAnswer={value => answer(active.question, value, active.retry)} onSolve={() => solve(active.question)} onAttemptResult={value => setFeedback({ ...value, question: active.question, puzzle: true, retryable: true })} onClose={() => { setActive(null); setFeedback(null); }} onHint={purchaseHint} hintVisible={hintVisible} hintUsed={hintUsedHere} feedback={feedback} onRetry={() => setFeedback(null)} />}
          </section>
        </div>
      )}
      <AnimatePresence>{feedback && <WhySheet feedback={feedback} gameState={gameState} onContinue={closeFeedback} reduceMotion={reduceEffects} />}</AnimatePresence>
      {retryMode && !active && !feedback && !result && <div className="quiz-retry-complete"><CheckCircle2 size={18}/> Retry round complete. Your result is ready.</div>}
    </div>
  );
}

function QuestionWorkspace({ active, draft, updateDraft, onAnswer, onSolve, onAttemptResult, onClose, onHint, hintVisible, hintUsed, feedback, onRetry }) {
  const question = active.question;
  const readOnly = active.review;
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [sortError, setSortError] = useState('');
  const [rapidIndex, setRapidIndex] = useState(0);
  const [rapidTime, setRapidTime] = useState(question.type === 'rapid' ? question.seconds : 0);
  const [rapidCorrect, setRapidCorrect] = useState(0);
  const startX = useRef(null);
  const orderPressTimer = useRef(null);
  const orderPointerStart = useRef(null);
  const orderDraggingIndex = useRef(null);
  const orderDidDrag = useRef(false);
  const [orderDragging, setOrderDragging] = useState(null);
  const options = useMemo(() => shuffle(question.options || []), [question.id]);
  const shuffledSteps = useMemo(() => shuffle(question.steps || []), [question.id]);
  const pairs = question.pairs || [];
  const shuffledPairs = useMemo(() => shuffle(pairs), [question.id]);
  const shuffledRights = useMemo(() => shuffle(pairs.map(pair => pair.right)), [question.id]);
  const savedDraft = draft || {};

  useEffect(() => {
    if (question.type !== 'rapid' || feedback) return undefined;
    const tick = setInterval(() => setRapidTime(value => {
      if (value <= 1) {
        clearInterval(tick);
        const item = question.statements?.[rapidIndex];
        if (item) { onAnswer(`__timeout_${item.answer === 'myth' ? 'fact' : 'myth'}`); }
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => clearInterval(tick);
  }, [question.id, question.type, rapidIndex, feedback]);

  const showRetry = (message) => { setSortError(message); warningHaptic(); onAttemptResult?.({ correct: false, earned: 0, feedback: message }); };
  const commitSort = (itemId, binId) => {
    const item = question.items.find(value => value.id === itemId);
    if (!item || readOnly) return;
    if (item.bin !== binId) { updateDraft({ ...savedDraft, combo: 0 }); showRetry(`${item.label} belongs in another stream. Try another bin.`); return; }
    const next = { ...(savedDraft.items || {}), [itemId]: binId };
    const combo = (savedDraft.combo || 0) + 1;
    const value = { ...savedDraft, items: next, selectedItem: null, combo };
    updateDraft(value);
    setSortError('');
    if (question.items.every(entry => next[entry.id] === entry.bin)) onSolve();
    else onAttemptResult?.({ correct: true, earned: 0, feedback: `${item.label} is in the correct stream.` });
  };

  const commitOrder = () => {
    const ordered = savedDraft.steps || shuffledSteps;
    const isCorrect = ordered.every((step, index) => step === question.steps[index]);
    if (isCorrect) onSolve(); else showRetry('Not quite. Reorder the steps and check again.');
  };

  const commitMatch = (right) => {
    if (!selectedLeft || readOnly) return;
    const pair = pairs.find(entry => entry.left === selectedLeft);
    if (pair?.right === right) {
      const matches = { ...(savedDraft.matches || {}), [selectedLeft]: right };
      updateDraft({ ...savedDraft, matches });
      setSelectedLeft(null);
      if (Object.keys(matches).length === pairs.length) onSolve();
      else onAttemptResult?.({ correct: true, earned: 0, feedback: `${selectedLeft} matches ${right}.` });
    } else {
      showRetry('Those do not match. Choose another pair.');
      setSelectedLeft(null);
    }
  };

  const hotClick = (hazard) => {
    const found = { ...(savedDraft.found || {}), [hazard.id]: true };
    updateDraft({ ...savedDraft, found });
    const details = `${hazard.title}: ${hazard.why} Safer way: ${hazard.saferWay}`;
    setSortError(details);
    if (question.hazards.every(item => found[item.id])) onSolve();
    else onAttemptResult?.({ correct: true, earned: 0, feedback: details });
  };

  const renderField = () => {
    if (readOnly) return <div className="quiz-review-answer"><span>Your answer</span><b>{savedDraft.answer || 'Answered'}</b><p>{answersToFeedback(active, question)}</p></div>;
    if (question.type === 'mcq') return <div className="quiz-answer-grid">{options.map((option, index) => <button key={option.id} onClick={() => onAnswer(option.id)}><i>{String.fromCharCode(65 + index)}</i>{option.text}</button>)}</div>;
    if (question.type === 'scenario') return <><div className="quiz-situation"><small>FIELD SCENARIO</small><p>{question.situation}</p></div><div className="quiz-answer-grid">{optionsForScenario(question).map((choice, index) => <button key={choice.id} onClick={() => onAnswer(choice.id)}><i>{String.fromCharCode(65 + index)}</i>{choice.text}</button>)}</div></>;
    if (question.type === 'myth') return <><div className="quiz-myth-stage"><motion.div className="quiz-myth-card" onPointerDown={event => { startX.current = event.clientX; }} onPointerUp={event => { if (startX.current == null) return; const delta = event.clientX - startX.current; if (Math.abs(delta) > 44) onAnswer(delta < 0 ? 'myth' : 'fact'); startX.current = null; }} whileHover={{ rotateY: -3 }}><span>SWIPE LEFT · MYTH</span><b>{question.statement}</b><span>SWIPE RIGHT · FACT</span></motion.div></div><div className="quiz-myth-buttons"><button className="quiz-answer-myth" onClick={() => onAnswer('myth')}>← MYTH</button><button className="quiz-answer-fact" onClick={() => onAnswer('fact')}>FACT →</button></div></>;
    return null;
  };

  const renderPuzzle = () => {
    if (readOnly) return <div className="quiz-review-answer"><span>Completed puzzle</span><b><CheckCircle2 size={18}/> SOLVED</b><p>{question.explanation}</p></div>;
    if (question.type === 'sort') {
      const placed = savedDraft.items || {};
      const selected = savedDraft.selectedItem;
      return <><p className="quiz-instruction">{question.prompt} Tap an item, then tap a bin.</p><div className="quiz-sort-combo"><Leaf size={14}/> SORT COMBO <b>×{savedDraft.combo || 0}</b></div><div className="quiz-sort-items">{question.items.map(item => <button key={item.id} className={`${placed[item.id] ? 'is-placed' : ''}${selected === item.id ? ' is-selected' : ''}`} onClick={() => updateDraft({ ...savedDraft, selectedItem: item.id })} disabled={Boolean(placed[item.id])}>{placed[item.id] ? <Check size={15}/> : <span>＋</span>}{item.label}</button>)}</div><div className="quiz-bin-grid">{question.bins.map(bin => <button key={bin.id} onClick={() => selected && commitSort(selected, bin.id)}><span>{bin.label}</span><b>{question.items.filter(item => placed[item.id] === bin.id).length}</b></button>)}</div>{sortError && <p className="quiz-inline-error"><AlertTriangle size={14}/>{sortError}</p>}</>;
    }
    if (question.type === 'order') {
      const steps = savedDraft.steps || shuffledSteps;
      const move = (index, direction) => { const next = [...steps]; const target = index + direction; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; updateDraft({ ...savedDraft, steps: next }); };
      const selectAt = index => { if (savedDraft.selectedStep == null) updateDraft({ ...savedDraft, selectedStep: index }); else { const next = [...steps]; [next[savedDraft.selectedStep], next[index]] = [next[index], next[savedDraft.selectedStep]]; updateDraft({ ...savedDraft, steps: next, selectedStep: null }); } };
      const startOrderPointer = (event,index) => {
        const targetEl=event.currentTarget,pointerId=event.pointerId;
        orderPointerStart.current = { x: event.clientX, y: event.clientY, index, target: targetEl, pointerId, pointerType:event.pointerType };
        if (event.pointerType === 'mouse') return;
        clearTimeout(orderPressTimer.current);
        orderPressTimer.current=setTimeout(()=>{ orderDraggingIndex.current=index; setOrderDragging(index); try { targetEl.setPointerCapture(pointerId); } catch {} },160);
      };
      const moveOrderPointer = event => {
        if (orderPointerStart.current && orderDraggingIndex.current == null) {
          const dx=event.clientX-orderPointerStart.current.x,dy=event.clientY-orderPointerStart.current.y;
          const distance=Math.hypot(dx,dy);
          if(orderPointerStart.current.pointerType==='mouse'&&distance>4){orderDraggingIndex.current=orderPointerStart.current.index;setOrderDragging(orderDraggingIndex.current);}
          else if(distance>8) clearTimeout(orderPressTimer.current);
        }
        if (orderDraggingIndex.current == null) return;
        const row=document.elementFromPoint(event.clientX,event.clientY)?.closest('.quiz-order-row[data-order-index]');
        if (!row) return;
        const target=Number(row.dataset.orderIndex),from=orderDraggingIndex.current;
        if (target===from) return;
        const next=[...steps]; const [item]=next.splice(from,1); next.splice(target,0,item);
        updateDraft({ ...savedDraft, steps: next, selectedStep: null }); orderDraggingIndex.current=target; setOrderDragging(target);
      };
      const endOrderPointer = () => { clearTimeout(orderPressTimer.current); if(orderDraggingIndex.current!=null) orderDidDrag.current=true; orderPointerStart.current=null; orderDraggingIndex.current=null; setOrderDragging(null); };
      const clickOrderNode = index => { if(orderDidDrag.current){orderDidDrag.current=false;return;} selectAt(index); };
      return <><p className="quiz-instruction">{question.prompt} Hold a node and drag, or tap a node then its destination.</p><div className="quiz-order-list" onPointerMove={moveOrderPointer} onPointerUp={endOrderPointer} onPointerCancel={endOrderPointer}>{steps.map((step, index) => <div key={step} data-order-index={index} className={`quiz-order-row${savedDraft.selectedStep === index ? ' is-selected' : ''}${orderDragging === index ? ' is-dragging' : ''}`}><button className={`quiz-order-node${orderDragging === index ? ' is-dragging' : ''}`} onPointerDown={event=>startOrderPointer(event,index)} onClick={() => clickOrderNode(index)}>{index + 1}</button><span onClick={() => selectAt(index)}>{step}</span><button aria-label="Move step up" onClick={() => move(index, -1)}><ArrowUp size={16}/></button><button aria-label="Move step down" onClick={() => move(index, 1)}><ArrowDown size={16}/></button></div>)}</div><button className="quiz-action-button" onClick={commitOrder}>CHECK ORDER</button>{sortError && <p className="quiz-inline-error"><AlertTriangle size={14}/>{sortError}</p>}</>;
    }
    if (question.type === 'match') return <><p className="quiz-instruction">{question.prompt} Tap one item on each side to connect.</p><div className="quiz-match-grid"><div>{shuffledPairs.map(pair => <button key={pair.left} className={`${selectedLeft === pair.left ? 'is-selected' : ''}${savedDraft.matches?.[pair.left] ? ' is-matched' : ''}`} onClick={() => setSelectedLeft(pair.left)}>{pair.left}{savedDraft.matches?.[pair.left] && <Check size={14}/>}</button>)}</div><svg aria-hidden="true" viewBox="0 0 80 240"><defs><filter id="quiz-link-glow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>{pairs.map(pair=>{const left=shuffledPairs.findIndex(item=>item.left===pair.left),right=shuffledRights.indexOf(pair.right);return savedDraft.matches?.[pair.left]?<path key={pair.left} d={`M0 ${(left+.5)*240/pairs.length} C38 ${(left+.5)*240/pairs.length} 42 ${(right+.5)*240/pairs.length} 80 ${(right+.5)*240/pairs.length}`} fill="none" stroke="#4ade80" strokeWidth="3" filter="url(#quiz-link-glow)"/>:null;})}</svg><div>{shuffledRights.map(right => <button key={right} className={Object.values(savedDraft.matches || {}).includes(right) ? 'is-matched' : ''} onClick={() => commitMatch(right)}>{right}</button>)}</div></div>{sortError && <p className="quiz-inline-error">{sortError}</p>}</>;
    if (question.type === 'hotspot') return <><p className="quiz-instruction">{question.prompt}</p><div className="quiz-hotspot-scene"><img src="/quests/scrap_yard.jpg" alt="Illustrated scrap yard scene"/><div className="quiz-hotspot-tags">{question.hazards.map((hazard, index) => <button key={hazard.id} className={savedDraft.found?.[hazard.id] ? 'is-found' : ''} onClick={() => hotClick(hazard)}><i>{savedDraft.found?.[hazard.id] ? <Check size={13}/> : index + 1}</i>{hazard.title}</button>)}</div></div>{sortError && <p className="quiz-hotspot-feedback">{sortError}</p>}</>;
    if (question.type === 'multi') {
      const selected = savedDraft.selected || [];
      const submit = () => {
        if (selected.length !== question.pick) { showRetry(`Select exactly ${question.pick} actions.`); return; }
        const correct = question.options.filter(option => option.good).every(option => selected.includes(option.id));
        if (correct) onSolve(); else showRetry('Your plan still has a gap. Adjust the actions and try again.');
      };
      return <><p className="quiz-instruction">{question.prompt}</p><div className="quiz-multi-grid">{options.map(option => <button className={selected.includes(option.id) ? 'is-selected' : ''} key={option.id} onClick={() => { if (selected.includes(option.id)) updateDraft({ ...savedDraft, selected: selected.filter(id => id !== option.id) }); else if (selected.length < question.pick) updateDraft({ ...savedDraft, selected: [...selected, option.id] }); }}><i>{selected.includes(option.id) ? <Check size={14}/> : '+'}</i>{option.text}</button>)}</div><button className="quiz-action-button" onClick={submit}>SUBMIT ACTION PLAN · {selected.length}/{question.pick}</button>{sortError && <p className="quiz-inline-error">{sortError}</p>}</>;
    }
    if (question.type === 'rapid') {
      const item = question.statements[rapidIndex];
      if (!item) return <div className="quiz-review-answer"><b>Rapid round complete.</b></div>;
      return <div className="quiz-rapid-card"><div className="quiz-rapid-timer" style={{ '--rapid-progress': `${(rapidTime / question.seconds) * 100}%` }}><b>{rapidTime}</b></div><small>STATEMENT {rapidIndex + 1}/{question.statements.length}</small><p>{item.statement}</p><div className="quiz-myth-buttons"><button className="quiz-answer-myth" onClick={() => onAnswer(rapidIndex, 'myth')}>MYTH</button><button className="quiz-answer-fact" onClick={() => onAnswer(rapidIndex, 'fact')}>FACT</button></div></div>;
    }
    return null;
  };

  return <div className="quiz-question-workspace">
    <header className="quiz-question-heading"><div><small>{active.retry ? 'RETRY ROUND · HALF POINTS' : active.part === 'puzzle' ? `PUZZLE · ${question.type.toUpperCase()}` : `FIELD DECISION · ${question.type.toUpperCase()}`}</small><h3>{question.prompt || question.statement}</h3></div><div className="quiz-question-actions">{!active.retry && <button className="quiz-hint-link" title="Ask Pip for a hint (15 points)" aria-label={hintUsed ? 'Hint already used' : 'Ask Pip for a hint, costs 15 points'} onClick={onHint} disabled={hintUsed}><HelpCircle size={16}/><span>15</span></button>}<button aria-label="Close question" onClick={onClose}><X size={17}/></button></div></header>
    {hintVisible && <div className="quiz-hint-box">🐸 Pip: {question.pip}</div>}
    <div className="quiz-question-body">{active.part === 'puzzle' ? renderPuzzle() : renderField()}</div>
    {active.part !== 'puzzle' && question.type !== 'myth' && question.type !== 'rapid' && !readOnly && question.type && null}
    {active.part !== 'puzzle' && question.type === 'rapid' && !readOnly && <div className="quiz-rapid-submit"><button className="quiz-answer-myth" onClick={() => { const item = question.statements[rapidIndex]; onAnswer(item.id, 'myth'); }}>MYTH</button></div>}
  </div>;
}

function answersToFeedback(active, question) {
  return active.question.explanation || question.explanation;
}

const scenarioOrders = new Map();
function optionsForScenario(question) {
  if (!scenarioOrders.has(question.id)) scenarioOrders.set(question.id, shuffle(question.choices));
  return scenarioOrders.get(question.id);
}

function WhySheet({ feedback, gameState, onContinue, reduceMotion = false }) {
  const question = feedback.question;
  const explanation = question.explanation;
  const meters = feedback.effects ? [
    { label: 'ECO IMPACT', value: gameState.ecoImpact, delta: feedback.effects.eco, percent: clamp((gameState.ecoImpact + 100) / 2), previousPercent: clamp((gameState.ecoImpact - feedback.effects.eco + 100) / 2), color: '#4ade80' },
    { label: 'RESOURCE RECOVERY', value: gameState.resourceRecovery, delta: feedback.effects.recovery, percent: clamp((gameState.resourceRecovery + 100) / 2), previousPercent: clamp((gameState.resourceRecovery - feedback.effects.recovery + 100) / 2), color: '#38bdf8' },
    { label: 'CITY RISK', value: gameState.cityRisk, delta: feedback.effects.risk, percent: 100 - gameState.cityRisk, previousPercent: 100 - (gameState.cityRisk - feedback.effects.risk), color: '#f59e0b' },
  ] : [];
  return <motion.div className="quiz-why-backdrop" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} transition={reduceMotion ? { duration: 0 } : undefined}>
    <motion.section className={`quiz-why-sheet${feedback.correct ? ' is-good' : ' is-bad'}`} role="dialog" aria-modal="true" initial={reduceMotion ? false : { y: 36, opacity: 0 }} animate={reduceMotion ? { y: 0, opacity: 1 } : feedback.correct ? { y: 0, opacity: 1 } : { y: 0, opacity: 1, x: [0,-7,7,-5,5,0] }} exit={reduceMotion ? undefined : { y: 24, opacity: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: .32 }}>
      {feedback.correct && !reduceMotion && <motion.div className="quiz-why-burst" aria-hidden="true" initial={{ opacity: 0, scale: .35 }} animate={{ opacity: [.8,0], scale: [1,1.8] }} transition={{ duration: .65 }}><Leaf/></motion.div>}
      <div className={`quiz-why-mark${feedback.correct ? ' is-good' : ' is-bad'}`}>{feedback.correct ? <Leaf/> : <X/>}</div>
      <small>{feedback.retry ? 'RETRY RESULT' : feedback.puzzle ? 'PUZZLE SOLVED' : 'ANSWER CHECK'}</small>
      <h3>{feedback.correct ? 'Correct!' : 'Not quite yet'}</h3>
      {feedback.feedback && <p>{feedback.feedback}</p>}
      {feedback.effects && <div className="quiz-meter-change">{meters.map(meter=><div key={meter.label}><span>{meter.label} <b>{signed(meter.delta)}</b></span><div className="quiz-meter-change-track"><motion.i initial={reduceMotion?false:{width:`${meter.previousPercent}%`}} animate={{width:`${meter.percent}%`}} transition={reduceMotion?{duration:0}:{duration:.55,ease:'easeOut'}} style={{'--meter-color':meter.color}}/></div></div>)}</div>}
      <div className="quiz-why-copy"><b>Why?</b><p>{explanation}{question.fact ? ` ${question.fact}` : ''}</p></div>
      <footer><span>{feedback.earned ? `+${feedback.earned} points` : feedback.correct ? 'No extra points on retry' : 'Try this case in the retry round'}</span><button className="quiz-action-button" onClick={onContinue}>CONTINUE <ChevronRight size={16}/></button></footer>
    </motion.section>
  </motion.div>;
}

function signed(value) { return `${value > 0 ? '+' : ''}${value}`; }

function ZoneResult({ result, gameState, onContinue, reduceMotion = false }) {
  return <div className="quiz-zone-result"><motion.div className="quiz-result-card" initial={reduceMotion ? false : { opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : undefined}>
    <small>ZONE CLEARED</small><h2>Evidence secured</h2><div className="quiz-stars" aria-label={`${result.stars} stars`}>{[1,2,3].map(star => <span key={star} className={star <= result.stars ? 'is-on' : ''}>★</span>)}</div>
    <div className="quiz-result-metrics"><div><b>{result.accuracy}%</b><small>ACCURACY</small></div><div><b>+{result.xp}</b><small>ZONE XP</small></div><div><b>{gameState.score}</b><small>POINTS</small></div></div>
    <div className="quiz-meter-bars"><Meter label="ECO IMPACT" value={clamp(gameState.ecoImpact + 50)} text={gameState.ecoImpact}/><Meter label="RESOURCE RECOVERY" value={clamp(gameState.resourceRecovery + 50)} text={gameState.resourceRecovery}/><Meter label="CITY RISK" value={100 - gameState.cityRisk} text={gameState.cityRisk}/></div>
    <div className="quiz-evidence-board"><div className="quiz-evidence-heading"><b>THE EVIDENCE BOARD</b><span>{gameState.clues.length}/5 clues</span></div><div className="quiz-evidence-slots">{ZONE_ORDER.map((id, index) => { const clue = gameState.clues.find(item => item.id === QUIZ_BANK[id].clue.id); return <div className={clue ? 'is-flipped' : ''} key={id}><small>0{index + 1}</small>{clue ? <><b>{clue.title}</b><span>{clue.text}</span></> : <LockKeyhole size={17}/>}</div>; })}</div></div>
    <div className="quiz-clue-reveal"><Leaf size={19}/><div><small>NEW CLUE ADDED</small><b>{result.clue.title}</b><span>{result.clue.text}</span></div></div>
    <button className="quiz-action-button" onClick={onContinue}>CONTINUE TO CITY MAP <ChevronRight size={16}/></button>
  </motion.div></div>;
}

function Meter({ label, value, text }) { return <div className="quiz-meter"><small>{label}</small><b>{text}</b><div><i style={{ width: `${value}%` }}/></div></div>; }

export function QuizFinale({ gameState, updateState, onComplete, reduceEffects = false }) {
  const bank = QUIZ_BANK.finale;
  const [phase, setPhase] = useState(() => gameState.finaleQuiz?.phase || 'reveal');
  const [index, setIndex] = useState(() => gameState.finaleQuiz?.index || 0);
  const [draft, setDraft] = useState(() => gameState.finaleQuiz?.draft || {});
  const [feedback, setFeedback] = useState(null);
  const question = bank.questions[index];
  const save = (next) => { setDraft(next); updateState(previous => ({ ...previous, finaleQuiz: { ...(previous.finaleQuiz || {}), phase, index, draft: next } })); };
  const finishAnswer = (correct) => {
    const base = QUIZ_SCORING.base[question.difficulty] || 50;
    const prior = gameState.finaleQuiz?.answers?.[question.id];
    const streak = prior ? (gameState.quizStreak || 0) : correct ? (gameState.quizStreak || 0) + 1 : 0;
    const bonus = QUIZ_SCORING.streakBonus[Math.min(streak, QUIZ_SCORING.streakBonus.length - 1)] || 0;
    const earned = correct && !prior ? base + bonus : 0;
    updateState(previous => ({
      ...previous,
      score: previous.score + earned,
      quizStreak: streak,
      finaleQuiz: { ...(previous.finaleQuiz || {}), phase: 'questions', index, draft, streak, answers: { ...(previous.finaleQuiz?.answers || {}), [question.id]: { correct, earned } } },
    }));
    setFeedback({ correct, earned, question });
    if (correct) successHaptic(); else warningHaptic();
  };
  const continueFinal = () => {
    setFeedback(null);
    if (index < bank.questions.length - 1) { setIndex(value => value + 1); setDraft({}); updateState(previous => ({ ...previous, finaleQuiz: { phase: 'questions', index: index + 1, draft: {} } })); }
    else { setPhase('pledges'); updateState(previous => ({ ...previous, finaleQuiz: { phase: 'pledges', index, draft } })); }
  };
  const allZonesCleared = ZONE_ORDER.every(id => gameState.completedLocations?.includes(id));
  if (!allZonesCleared) return <div className="quiz-finale-screen"><div className="quiz-finale-reveal"><small>FINALE LOCKED</small><h1>Collect all five clues first.</h1><p>The Broken Chain investigation opens after every district is cleared.</p><button className="quiz-action-button" onClick={() => window.location.search = '?page=map'}>RETURN TO CITY MAP</button></div></div>;
  if (phase === 'reveal') return <div className="quiz-finale-screen"><motion.div className="quiz-finale-reveal" initial={reduceEffects ? false : { scale: .94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={reduceEffects ? { duration: 0 } : undefined}><small>THE BROKEN CHAIN · FIVE CLUES CONNECTED</small><h1>{bank.reveal.headline}</h1><p>{bank.reveal.text}</p><button className="quiz-action-button" onClick={() => { setPhase('questions'); updateState(previous => ({ ...previous, finaleQuiz: { ...(previous.finaleQuiz || {}), phase: 'questions', index: 0, draft: {} } })); }}>FOLLOW THE EVIDENCE <ChevronRight size={16}/></button></motion.div><div className="quiz-finale-clues">{ZONE_ORDER.map(id => <div key={id}><Leaf size={15}/>{QUIZ_BANK[id].clue.title}</div>)}</div></div>;
  if (phase === 'pledges') { const pledges = gameState.finaleQuiz?.pledges || []; return <div className="quiz-finale-screen"><section className="quiz-finale-pledges"><small>YOUR NOVA CITY PLEDGES</small><h2>Keep the chain unbroken</h2><div>{bank.pledges.map((pledge, n) => <button key={pledge} className={pledges.includes(n) ? 'is-checked' : ''} onClick={() => { const next = pledges.includes(n) ? pledges.filter(item => item !== n) : [...pledges, n]; updateState(previous => ({ ...previous, finaleQuiz: { ...(previous.finaleQuiz || {}), phase: 'pledges', pledges: next } })); }}><span>{pledges.includes(n) ? <Check size={15}/> : n + 1}</span>{pledge}</button>)}</div><button className="quiz-action-button" disabled={pledges.length !== bank.pledges.length} onClick={onComplete}>FINISH AND VIEW RESULTS <ChevronRight size={16}/></button></section></div>; }
  return <div className="quiz-finale-screen"><div className="quiz-finale-question"><small>FINAL INVESTIGATION · {index + 1}/{bank.questions.length}</small><h2>{question.prompt}</h2><FinalQuestion question={question} draft={draft} save={save} finish={finishAnswer}/></div><AnimatePresence>{feedback && <WhySheet feedback={feedback} gameState={gameState} onContinue={continueFinal} reduceMotion={reduceEffects}/>}</AnimatePresence></div>;
}

function FinalQuestion({ question, draft, save, finish }) {
  const options = useMemo(() => shuffle(question.options || []), [question.id]);
  const shuffledSteps = useMemo(() => shuffle(question.steps || []), [question.id]);
  if (question.type === 'order') { const steps = draft.steps || shuffledSteps; return <div className="quiz-order-list">{steps.map((step, i) => <div className="quiz-order-row" key={`${step}-${i}`}><button className="quiz-order-node" aria-label={`Select step ${i + 1}`} onClick={() => save({ ...draft, steps, selectedStep: i })}>{i + 1}</button><span onClick={() => { if (draft.selectedStep == null) return; const next = [...steps]; [next[draft.selectedStep], next[i]] = [next[i], next[draft.selectedStep]]; save({ steps: next, selectedStep: null }); }}>{step}</span><button aria-label="Move step up" onClick={() => { const next = [...steps]; if (i > 0) [next[i], next[i - 1]] = [next[i - 1], next[i]]; save({ steps: next }); }}><ArrowUp size={16}/></button><button aria-label="Move step down" onClick={() => { const next = [...steps]; if (i < next.length - 1) [next[i], next[i + 1]] = [next[i + 1], next[i]]; save({ steps: next }); }}><ArrowDown size={16}/></button></div>)}<button className="quiz-action-button" onClick={() => finish(steps.every((step, i) => step === question.steps[i]))}>CHECK CHAIN</button></div>; }
  if (question.type === 'mcq') return <div className="quiz-answer-grid">{options.map((option, i) => <button key={option.id} onClick={() => finish(option.id === question.answer)}><i>{String.fromCharCode(65 + i)}</i>{option.text}</button>)}</div>;
  if (question.type === 'multi') { const selected = draft.selected || []; return <><div className="quiz-multi-grid">{options.map(option => <button className={selected.includes(option.id) ? 'is-selected' : ''} key={option.id} onClick={() => save({ selected: selected.includes(option.id) ? selected.filter(id => id !== option.id) : selected.length < question.pick ? [...selected, option.id] : selected })}><i>{selected.includes(option.id) ? <Check size={14}/> : '+'}</i>{option.text}</button>)}</div><button className="quiz-action-button" onClick={() => finish(selected.length === question.pick && question.options.filter(option => option.good).every(option => selected.includes(option.id)))}>SUBMIT {selected.length}/{question.pick}</button></>; }
  if (question.type === 'rapid') return <RapidFinalQuestion question={question} finish={finish} draft={draft} save={save}/>;
  return null;
}

function RapidFinalQuestion({ question, finish, draft, save }) {
  const [index, setIndex] = useState(draft.rapidIndex || 0);
  const [remaining, setRemaining] = useState(draft.rapidRemaining || question.seconds);
  const [correctCount, setCorrectCount] = useState(draft.rapidCorrect || 0);
  const statements = question.statements;
  const item = statements[index];
  const submit = (answer) => {
    const nextCount = correctCount + (answer === item.answer ? 1 : 0);
    if (index === statements.length - 1) finish(nextCount === statements.length);
    else {
      setCorrectCount(nextCount);
      setIndex(value => value + 1);
      setRemaining(question.seconds);
      save({ ...draft, rapidIndex: index + 1, rapidCorrect: nextCount, rapidRemaining: question.seconds });
    }
  };
  useEffect(() => {
    if (!item) return undefined;
    const timeout = setTimeout(() => {
      if (remaining <= 1) submit('__timeout__');
      else { setRemaining(value => value - 1); save({ ...draft, rapidIndex: index, rapidCorrect: correctCount, rapidRemaining: remaining - 1 }); }
    }, 1000);
    return () => clearTimeout(timeout);
  }, [remaining, index, correctCount]);
  if (!item) return <p>Rapid round complete.</p>;
  return <div className="quiz-rapid-card"><div className="quiz-rapid-timer" style={{'--rapid-progress':`${(remaining/question.seconds)*100}%`}}><b>{remaining}</b></div><small>STATEMENT {index + 1}/{statements.length}</small><p>{item.statement}</p><div className="quiz-myth-buttons">{['myth','fact'].map(answer => <button key={answer} className={answer === 'myth' ? 'quiz-answer-myth' : 'quiz-answer-fact'} onClick={() => submit(answer)}>{answer.toUpperCase()}</button>)}</div></div>;
}
