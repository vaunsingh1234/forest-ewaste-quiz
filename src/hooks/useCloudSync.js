import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { createInitialGameState } from './useGameState';
import { supabase, queueAndSubmitScore, retryScoreQueue, validateNickname } from '../lib/supabase';

const OWNER_KEY = 'ewaste-state-owner';
const OWNER_TYPE_KEY = 'ewaste-state-owner-type';
const ACCOUNT_STATE_PREFIX = 'ewaste-account-state:';
const AUTH_CHOICE_KEY = 'authChoice';
const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '';
let socialLoginInitialization;

function isGoogleUser(user) {
  const providers = user?.app_metadata?.providers || [];
  return !user?.is_anonymous && (user?.app_metadata?.provider === 'google' || providers.includes('google'));
}

function userType(user) { return isGoogleUser(user) ? 'google' : 'guest'; }
function hasLocalProgress(state) {
  return Boolean(state?.gameStarted || state?.gameCompleted || (state?.score || 0) > 0 || state?.completedLocations?.length);
}
function readAccountSnapshot(userId) {
  try { return JSON.parse(localStorage.getItem(`${ACCOUNT_STATE_PREFIX}${userId}`) || 'null'); } catch { return null; }
}
function writeAccountSnapshot(userId, state, updatedAt) {
  if (!userId || !state) return;
  try { localStorage.setItem(`${ACCOUNT_STATE_PREFIX}${userId}`, JSON.stringify({ state, updatedAt: Number(updatedAt) || Date.now() })); } catch {}
}
function friendlyAuthError(error) {
  const message = String(error?.message || error || '');
  if (/cancel|dismiss/i.test(message)) return 'Sign-in was cancelled. You can try again or play as a guest.';
  if (/network|fetch|offline|internet/i.test(message)) return 'Could not reach sign-in. Check your connection or continue as a guest.';
  return 'Google sign-in could not finish. Please try again or continue as a guest.';
}

async function getGoogleIdToken() {
  if (!GOOGLE_WEB_CLIENT_ID) throw new Error('Google sign-in is not configured for this build.');
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (!socialLoginInitialization) {
    socialLoginInitialization = SocialLogin.initialize({
      google: { webClientId: GOOGLE_WEB_CLIENT_ID, mode: 'online' },
    });
  }
  await socialLoginInitialization;
  const result = await SocialLogin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
  const token = result?.result?.idToken;
  if (!token) throw new Error('Google did not return an ID token.');
  return token;
}

export function useCloudSync(gameState, updateState, replaceGameState) {
  const [userId, setUserId] = useState(null);
  const [session, setSession] = useState(null);
  const [authStatus, setAuthStatus] = useState(supabase ? 'loading' : 'signed-out');
  const [authChoice, setAuthChoice] = useState(() => localStorage.getItem(AUTH_CHOICE_KEY));
  const [identityReady, setIdentityReady] = useState(!supabase);
  const [accountType, setAccountType] = useState(null);
  const [accountSwitchOffer, setAccountSwitchOffer] = useState(null);
  const [restoreOffer, setRestoreOffer] = useState(null);
  const [cloudStatus, setCloudStatus] = useState(supabase ? 'connecting' : 'offline');
  const [authMessage, setAuthMessage] = useState('');
  const [authDetails, setAuthDetails] = useState('');
  const restoreChecked = useRef(false);
  const previousMeaningfulKey = useRef('');
  const latestState = useRef(gameState);
  const guestAuthInFlight = useRef(false);
  const freshGuestAuthRequested = useRef(false);
  const guestAuthRetryAt = useRef(0);
  const guestAuthFailures = useRef(0);
  const guestAuthRetryTimer = useRef(null);
  latestState.current = gameState;

  useEffect(() => {
    const oauthParams = new URLSearchParams(window.location.search);
    const oauthError = oauthParams.get('error_description') || oauthParams.get('error');
    if (oauthError) {
      setAuthDetails(String(oauthError));
      setAuthMessage(/access_denied|cancel/i.test(oauthError)
        ? 'Google sign-in was cancelled. You can try again or play as a guest.'
        : 'Google sign-in could not finish. Please try again or play as a guest.');
      oauthParams.delete('error');
      oauthParams.delete('error_description');
      oauthParams.delete('error_code');
      const remaining = oauthParams.toString();
      window.history.replaceState({}, document.title, `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`);
    }
    if (!supabase) { setAuthStatus('signed-out'); setIdentityReady(true); return undefined; }
    let active = true;
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      const choice = localStorage.getItem(AUTH_CHOICE_KEY);
      const user = nextSession?.user;
      const accepted = choice === 'google' ? isGoogleUser(user) : choice === 'guest' ? Boolean(user?.is_anonymous) : false;
      setAuthStatus(accepted ? 'signed-in' : 'signed-out');
      setIdentityReady(false);
      setAccountSwitchOffer(null);
      setUserId(null);
      setAccountType(null);
    });
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (!active) return;
      setSession(currentSession || null);
      const choice = localStorage.getItem(AUTH_CHOICE_KEY);
      const user = currentSession?.user;
      const accepted = choice === 'google' ? isGoogleUser(user) : choice === 'guest' ? Boolean(user?.is_anonymous) : false;
      setAuthStatus(accepted ? 'signed-in' : 'signed-out');
    }).catch(() => {
      if (!active) return;
      setSession(null);
      setAuthStatus('signed-out');
      setIdentityReady(true);
      setCloudStatus('offline');
    });
    return () => { active = false; subscription.subscription.unsubscribe(); };
  }, []);

  const activateAccount = useCallback(async (targetId, type, carryState = null, carryUpdatedAt = 0, bringProgress = false) => {
    const currentOwner = localStorage.getItem(OWNER_KEY);
    const currentState = latestState.current;
    const localUpdatedAt = Number(localStorage.getItem('ewaste-game-state:updatedAt') || Date.now());

    if (currentOwner && currentOwner !== targetId) writeAccountSnapshot(currentOwner, currentState, localUpdatedAt);
    else if (!currentOwner && hasLocalProgress(currentState)) writeAccountSnapshot('guest', currentState, localUpdatedAt);

    const saved = type === 'offline' ? readAccountSnapshot('offline-guest') : readAccountSnapshot(targetId);
    let remote = null;
    if (supabase && type !== 'offline') {
      try {
        const { data, error } = await supabase.from('game_progress').select('state,updated_at').eq('user_id', targetId).maybeSingle();
        if (error) throw error;
        if (data?.state) remote = { state: data.state, updatedAt: Date.parse(data.updated_at || data.state.updated_at || 0) || 0 };
      } catch (error) { console.warn('Could not load this account\'s cloud save.', error?.message || error); }
    }

    const guestCarry = bringProgress && hasLocalProgress(carryState) ? { state: carryState, updatedAt: Number(carryUpdatedAt) || Date.now() } : null;
    const localTarget = saved?.state ? saved : null;
    let chosen = createInitialGameState();
    let chosenUpdatedAt = 0;
    let shouldUploadCarry = false;

    if (!currentOwner && type === 'guest' && hasLocalProgress(currentState) && !guestCarry) {
      chosen = currentState;
      chosenUpdatedAt = localUpdatedAt;
    } else if (!currentOwner && type === 'offline' && hasLocalProgress(currentState)) {
      chosen = currentState;
      chosenUpdatedAt = localUpdatedAt;
    } else if (type === 'guest' && currentOwner === 'offline-guest' && hasLocalProgress(currentState) && (!remote || localUpdatedAt >= remote.updatedAt)) {
      chosen = currentState;
      chosenUpdatedAt = localUpdatedAt;
    } else if (guestCarry && (!remote || guestCarry.updatedAt >= remote.updatedAt)) {
      chosen = guestCarry.state;
      chosenUpdatedAt = guestCarry.updatedAt;
      shouldUploadCarry = Boolean(supabase && type !== 'offline');
    } else if (localTarget && (!remote || Number(localTarget.updatedAt) >= remote.updatedAt)) {
      chosen = localTarget.state;
      chosenUpdatedAt = Number(localTarget.updatedAt) || 0;
    } else if (remote) {
      chosen = remote.state;
      chosenUpdatedAt = remote.updatedAt;
    }

    localStorage.setItem(OWNER_KEY, targetId);
    localStorage.setItem(OWNER_TYPE_KEY, type === 'offline' ? 'guest' : type);
    if (chosenUpdatedAt) localStorage.setItem('ewaste-game-state:updatedAt', String(chosenUpdatedAt));
    replaceGameState(chosen);
    if (shouldUploadCarry) {
      const { error } = await supabase.from('game_progress').upsert({ user_id: targetId, state: chosen, updated_at: new Date(Math.max(Date.now(), chosenUpdatedAt)).toISOString() }, { onConflict: 'user_id' });
      if (error) { setCloudStatus('offline'); setAuthMessage('Your progress is saved on this device. Cloud backup will retry when available.'); }
      else setCloudStatus('online');
    }
    setUserId(type === 'offline' ? null : targetId);
    setAccountType(type === 'offline' ? 'guest' : type);
    setAccountSwitchOffer(null);
    setIdentityReady(true);
    setAuthStatus('signed-in');
    restoreChecked.current = false;
    previousMeaningfulKey.current = '';
    if (supabase && type !== 'offline') retryScoreQueue();
    return { userId: type === 'offline' ? null : targetId, state: chosen, cloudWasNewer: Boolean(remote && guestCarry && remote.updatedAt > guestCarry.updatedAt) };
  }, [replaceGameState]);

  useEffect(() => {
    if (!supabase || authStatus === 'loading') return;
    const user = session?.user;
    if (!authChoice) {
      setUserId(null);
      setAccountType(null);
      setIdentityReady(true);
      setAuthStatus('signed-out');
      setCloudStatus('offline');
      return;
    }
    if (!user) {
      setUserId(null);
      setAccountType(authChoice === 'guest' ? 'guest' : null);
      if (authChoice === 'guest') {
        setIdentityReady(true);
        setAuthStatus('signed-in');
        setCloudStatus('offline');
      } else {
        setIdentityReady(true);
        setAuthStatus('signed-out');
        setCloudStatus('offline');
      }
      return;
    }
    const matchesChoice = authChoice === 'google' ? isGoogleUser(user) : Boolean(user.is_anonymous);
    if (!matchesChoice) {
      setUserId(null);
      setAccountType(null);
      setIdentityReady(true);
      setAuthStatus('signed-out');
      if (authChoice === 'guest') supabase.auth.signOut().catch(() => {});
      return;
    }
    let active = true;
    setIdentityReady(false);
    setUserId(null);
    const type = userType(user);
    const owner = localStorage.getItem(OWNER_KEY);
    const previousType = localStorage.getItem(OWNER_TYPE_KEY) || (!owner ? 'guest' : 'guest');
    const current = latestState.current;
    const oldGuestProgress = type === 'google' && (previousType === 'guest' || !owner) && hasLocalProgress(current);

    if (owner === user.id) {
      setUserId(user.id);
      setAccountType(type);
      setIdentityReady(true);
      setCloudStatus('online');
      return undefined;
    }
    if (oldGuestProgress) {
      setAccountSwitchOffer({ userId: user.id, type, state: current, updatedAt: Number(localStorage.getItem('ewaste-game-state:updatedAt') || Date.now()) });
      setIdentityReady(true);
      return undefined;
    }
    activateAccount(user.id, type, null, 0, false).catch(error => {
      if (active) { setAuthMessage(friendlyAuthError(error)); setIdentityReady(true); }
    });
    return () => { active = false; };
  }, [session?.user?.id, authStatus, authChoice, activateAccount]);

  useEffect(() => {
    if (supabase || authChoice !== 'guest') return;
    setAccountType('guest');
    setIdentityReady(true);
    setAuthStatus('signed-in');
    setCloudStatus('offline');
  }, [authChoice]);

  useEffect(() => {
    if (!identityReady) return;
    const owner = localStorage.getItem(OWNER_KEY);
    if (!owner) return;
    const updatedAt = Number(localStorage.getItem('ewaste-game-state:updatedAt') || Date.now());
    writeAccountSnapshot(owner, gameState, updatedAt);
  }, [gameState, identityReady]);

  useEffect(() => {
    if (!supabase || !userId || authStatus !== 'signed-in') return undefined;
    const retry = () => { if (navigator.onLine) retryScoreQueue(); };
    const visible = () => { if (document.visibilityState === 'visible') retry(); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', visible);
    let appListener;
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/app').then(({ App }) => App.addListener('appStateChange', ({ isActive }) => { if (isActive) retry(); })).then(listener => { appListener = listener; }).catch(() => {});
    }
    return () => { window.removeEventListener('online', retry); document.removeEventListener('visibilitychange', visible); appListener?.remove(); };
  }, [userId, authStatus]);

  useEffect(() => {
    if (!supabase || !userId || !identityReady || accountSwitchOffer || restoreChecked.current) return;
    restoreChecked.current = true;
    const localHadProgress = hasLocalProgress(gameState);
    (async () => {
      try {
        const { data, error } = await supabase.from('game_progress').select('state,updated_at').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        if (!data?.state || localHadProgress) return;
        const localUpdatedAt = Number(localStorage.getItem('ewaste-game-state:updatedAt') || 0);
        const cloudUpdatedAt = Date.parse(data.updated_at || data.state.updated_at || 0) || 0;
        if (cloudUpdatedAt > localUpdatedAt) setRestoreOffer({ state: data.state, updatedAt: cloudUpdatedAt });
      } catch (error) { console.warn('Cloud progress check failed.', error?.message || error); }
    })();
  }, [userId, identityReady, accountSwitchOffer, gameState]);

  const connectGuestAnonymously = useCallback(async () => {
    if (!supabase || localStorage.getItem(AUTH_CHOICE_KEY) !== 'guest' || guestAuthInFlight.current) return;
    if (Date.now() < guestAuthRetryAt.current) return;
    guestAuthInFlight.current = true;
    try {
      const { data: { session: existingSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const isFreshChoice = freshGuestAuthRequested.current;
      if (existingSession?.user?.is_anonymous && !isFreshChoice) {
        setSession(existingSession);
        setAuthStatus('signed-in');
        setCloudStatus('online');
        guestAuthFailures.current = 0;
        guestAuthRetryAt.current = 0;
        return;
      }
      if (existingSession?.user) await supabase.auth.signOut();
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      freshGuestAuthRequested.current = false;
      guestAuthFailures.current = 0;
      guestAuthRetryAt.current = 0;
      setSession(data.session);
      setAuthStatus('signed-in');
      setCloudStatus('online');
    } catch (error) {
      guestAuthFailures.current += 1;
      const delay = Math.min(1500 * (2 ** Math.min(guestAuthFailures.current - 1, 4)), 24000);
      guestAuthRetryAt.current = Date.now() + delay;
      setCloudStatus('offline');
      if (guestAuthRetryTimer.current) clearTimeout(guestAuthRetryTimer.current);
      guestAuthRetryTimer.current = setTimeout(() => { connectGuestAnonymously(); }, delay);
    } finally {
      guestAuthInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!supabase || authChoice !== 'guest') return undefined;
    const retry = () => { if (navigator.onLine) connectGuestAnonymously(); };
    const visible = () => { if (document.visibilityState === 'visible') retry(); };
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', visible);
    let appListener;
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/app').then(({ App }) => App.addListener('appStateChange', ({ isActive }) => { if (isActive) retry(); })).then(listener => { appListener = listener; }).catch(() => {});
    }
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', visible);
      appListener?.remove();
      if (guestAuthRetryTimer.current) clearTimeout(guestAuthRetryTimer.current);
    };
  }, [authChoice, connectGuestAnonymously]);

  const signInAsGuest = useCallback(() => {
    setAuthMessage('');
    localStorage.setItem(AUTH_CHOICE_KEY, 'guest');
    setAuthChoice('guest');
    const currentOwner = localStorage.getItem(OWNER_KEY);
    if (currentOwner && currentOwner !== 'offline-guest') {
      writeAccountSnapshot(currentOwner, latestState.current, Number(localStorage.getItem('ewaste-game-state:updatedAt') || Date.now()));
    }
    localStorage.removeItem(`${ACCOUNT_STATE_PREFIX}offline-guest`);
    localStorage.setItem(OWNER_KEY, 'offline-guest');
    localStorage.setItem(OWNER_TYPE_KEY, 'guest');
    const freshState = createInitialGameState();
    localStorage.setItem('ewaste-game-state', JSON.stringify(freshState));
    localStorage.setItem('ewaste-game-state:updatedAt', String(Date.now()));
    replaceGameState(freshState);
    setUserId(null);
    setSession(null);
    setAccountType('guest');
    setAccountSwitchOffer(null);
    setRestoreOffer(null);
    setIdentityReady(true);
    setAuthStatus('signed-in');
    setCloudStatus(supabase ? 'connecting' : 'offline');
    freshGuestAuthRequested.current = true;
    guestAuthFailures.current = 0;
    guestAuthRetryAt.current = 0;
    if (guestAuthRetryTimer.current) clearTimeout(guestAuthRetryTimer.current);
    if (supabase) guestAuthRetryTimer.current = setTimeout(() => { connectGuestAnonymously(); }, 0);
    return { started: true };
  }, [connectGuestAnonymously, replaceGameState]);

  const signInWithGoogle = useCallback(async () => {
    setAuthMessage('');
    setAuthDetails('');
    localStorage.setItem(AUTH_CHOICE_KEY, 'google');
    setAuthChoice('google');
    if (!supabase) {
      const error = 'Cloud sign-in is not configured in this build. You can still play as a guest.';
      setAuthMessage(error);
      setAuthDetails(error);
      return { error, details: error };
    }
    try {
      if (!Capacitor.isNativePlatform()) {
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } } });
        if (error) throw error;
        return { redirecting: true };
      }
      const token = await getGoogleIdToken();
      const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
      if (error) throw error;
      setSession(data.session);
      setAuthStatus('signed-in');
      return { signedIn: true };
    } catch (error) {
      const message = friendlyAuthError(error);
      const details = String(error?.message || error || 'Unknown sign-in error');
      setAuthMessage(message);
      setAuthDetails(details);
      return { error: message, details };
    }
  }, []);

  const resolveAccountSwitch = useCallback(async bringProgress => {
    if (!accountSwitchOffer) return { error: 'No account change is waiting.' };
    const offer = accountSwitchOffer;
    setIdentityReady(false);
    try {
      const result = await activateAccount(offer.userId, offer.type, offer.state, offer.updatedAt, bringProgress);
      if (result.cloudWasNewer) setAuthMessage('A newer save was already in this account, so that save was kept.');
      return { resolved: true, cloudWasNewer: result.cloudWasNewer };
    } catch (error) {
      setIdentityReady(true);
      const message = friendlyAuthError(error);
      setAuthMessage(message);
      return { error: message };
    }
  }, [accountSwitchOffer, activateAccount]);

  const signOut = useCallback(async () => {
    const owner = localStorage.getItem(OWNER_KEY);
    if (owner && owner !== 'offline-guest') writeAccountSnapshot(owner, latestState.current, Number(localStorage.getItem('ewaste-game-state:updatedAt') || Date.now()));
    try { if (supabase) await supabase.auth.signOut(); } catch (error) { console.warn('Could not contact cloud during sign out.', error?.message || error); }
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem(OWNER_TYPE_KEY);
    localStorage.removeItem(AUTH_CHOICE_KEY);
    setAuthChoice(null);
    setSession(null);
    setUserId(null);
    setAccountType(null);
    setAccountSwitchOffer(null);
    setAuthStatus('signed-out');
    setIdentityReady(true);
    replaceGameState(createInitialGameState());
    return { signedOut: true };
  }, [replaceGameState]);

  const saveNickname = useCallback(async nicknameValue => {
    const errorMessage = validateNickname(nicknameValue);
    if (errorMessage) return { error: errorMessage };
    if (!supabase) return { offline: true };
    const user = userId ? { id: userId } : null;
    if (!user) return { offline: true };
    const nickname = nicknameValue.trim();
    try {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, nickname }, { onConflict: 'id' });
      if (!error) return { saved: true };
      if (error.status >= 400 && error.status < 500) return { error: error.message };
      return { offline: true };
    } catch { return { offline: true }; }
  }, [userId]);

  const submitScore = useCallback(async payload => {
    if (!supabase || !payload.runId || !userId) return { offline: true };
    return queueAndSubmitScore({ user_id: userId, nickname: payload.nickname, score: payload.score, rank_title: payload.rankTitle, time_used: payload.timeUsed, zones_cleared: payload.zonesCleared }, payload.runId);
  }, [userId]);

  const restoreProgress = useCallback(() => {
    if (restoreOffer?.state) replaceGameState(restoreOffer.state);
    setRestoreOffer(null);
  }, [restoreOffer, replaceGameState]);
  const dismissRestore = useCallback(() => setRestoreOffer(null), []);

  const deleteAccount = useCallback(async () => {
    if (!supabase || !userId) return { offline: true };
    try {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return { error: error.message };
      localStorage.removeItem(`${ACCOUNT_STATE_PREFIX}${userId}`);
      localStorage.removeItem(OWNER_KEY);
      localStorage.removeItem(OWNER_TYPE_KEY);
      localStorage.removeItem(AUTH_CHOICE_KEY);
      setAuthChoice(null);
      localStorage.removeItem('ewaste-score-queue');
      localStorage.removeItem('ewaste-submitted-runs');
      await supabase.auth.signOut();
      setSession(null);
      setUserId(null);
      setAccountType(null);
      setAuthStatus('signed-out');
      setIdentityReady(true);
      setRestoreOffer(null);
      replaceGameState(createInitialGameState());
      return { deleted: true };
    } catch (error) { return { error: error?.message || 'Account deletion failed.' }; }
  }, [userId, replaceGameState]);

  const meaningfulKey = `${gameState?.score || 0}|${(gameState?.completedLocations || []).join(',')}|${gameState?.gameStarted ? 1 : 0}|${gameState?.gameCompleted ? 1 : 0}|${Object.values(gameState?.quizProgress || {}).map(progress => `${Object.keys(progress.answers || {}).length}:${(progress.solvedPuzzles || []).length}`).join(';')}`;
  useEffect(() => {
    if (!supabase || !userId || !identityReady || accountSwitchOffer || restoreOffer || !gameState?.gameStarted) return;
    if (previousMeaningfulKey.current === meaningfulKey) return;
    const isFirst = !previousMeaningfulKey.current;
    previousMeaningfulKey.current = meaningfulKey;
    if (isFirst) return;
    const timeout = setTimeout(async () => {
      const { error } = await supabase.from('game_progress').upsert({ user_id: userId, state: latestState.current, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) { setCloudStatus('offline'); console.warn('Cloud save failed.', error.message); }
      else setCloudStatus('online');
    }, 1500);
    return () => clearTimeout(timeout);
  }, [meaningfulKey, userId, identityReady, accountSwitchOffer, restoreOffer]);

  return {
    supabaseEnabled: Boolean(supabase), userId, accountType, email: session?.user?.email || '', authChoice,
    authStatus, identityReady, authMessage, authDetails, setAuthMessage, accountSwitchOffer,
    resolveAccountSwitch, signInAsGuest, signInWithGoogle, signOut,
    cloudStatus, restoreOffer, restoreProgress, dismissRestore, saveNickname, submitScore, deleteAccount,
  };
}
