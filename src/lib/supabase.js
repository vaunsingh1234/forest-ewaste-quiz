import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage },
    })
  : null;

const SCORE_QUEUE_KEY = 'ewaste-score-queue';
const SUBMITTED_KEY = 'ewaste-submitted-runs';
const inFlightRuns = new Set();

export function validateNickname(value) {
  const nickname = String(value || '').trim();
  if (!/^[\p{L}\p{N} _-]{2,20}$/u.test(nickname)) return 'Use 2–20 letters, numbers, spaces, underscores or dashes.';
  const blocked = /\b(fuck|shit|bitch|asshole|bastard|cunt|nigger|retard)\b/i;
  if (blocked.test(nickname)) return 'Please choose a different callsign.';
  return '';
}

export async function ensureAnonymousSession(client = supabase) {
  if (!client) return null;
  try {
    const { data: { session } } = await client.auth.getSession();
    if (session?.user?.is_anonymous) return session.user;
    if (session?.user) await client.auth.signOut();
    const { data, error } = await client.auth.signInAnonymously();
    if (error) throw error;
    return data.user;
  } catch (error) {
    console.warn('Cloud identity unavailable; continuing offline.', error?.message || error);
    return null;
  }
}

function readQueue() {
  try { return JSON.parse(localStorage.getItem(SCORE_QUEUE_KEY) || '[]'); } catch { return []; }
}

function readSubmittedRuns() {
  try { return JSON.parse(localStorage.getItem(SUBMITTED_KEY) || '[]'); } catch { return []; }
}

export async function queueAndSubmitScore(record, runId, client = supabase) {
  if (!client || !runId) return { queued: true, offline: true };
  const submitted = new Set(readSubmittedRuns());
  if (submitted.has(runId)) return { submitted: true };
  if (inFlightRuns.has(runId)) return { pending: true };
  const queue = readQueue();
  let item = queue.find(entry => entry.runId === runId);
  if (!item) {
    item = { runId, record, createdAt: Date.now(), nextAttemptAt: 0 };
    queue.push(item);
  } else {
    item = { ...item, record: { ...item.record, ...record } };
    const index = queue.findIndex(entry => entry.runId === runId);
    queue[index] = item;
  }
  localStorage.setItem(SCORE_QUEUE_KEY, JSON.stringify(queue));
  inFlightRuns.add(runId);
  try {
    const { error } = await client.from('scores').insert(item.record);
    if (error) throw error;
    localStorage.setItem(SUBMITTED_KEY, JSON.stringify([...submitted, runId].slice(-200)));
    localStorage.setItem(SCORE_QUEUE_KEY, JSON.stringify(readQueue().filter(entry => entry.runId !== runId)));
    return { submitted: true };
  } catch (error) {
    const latestQueue = readQueue().map(entry => entry.runId === runId
      ? { ...entry, nextAttemptAt: Date.now() + (/rate|limit|429/i.test(error?.message || '') ? 20000 : 0), attempts: (entry.attempts || 0) + 1 }
      : entry);
    localStorage.setItem(SCORE_QUEUE_KEY, JSON.stringify(latestQueue));
    return { queued: true, error };
  } finally {
    inFlightRuns.delete(runId);
  }
}

export async function retryScoreQueue(client = supabase) {
  if (!client) return;
  const { data: { session } } = await client.auth.getSession();
  const user = session?.user;
  if (!user) return;
  for (const item of readQueue()) {
    if (item.nextAttemptAt && item.nextAttemptAt > Date.now()) continue;
    if (item.record.user_id && item.record.user_id !== user.id) continue;
    if (!item.record.user_id && !user.is_anonymous) continue;
    await queueAndSubmitScore({ ...item.record, user_id: user.id }, item.runId, client);
  }
}
