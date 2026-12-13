import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

function loadEnvText(source) {
  const values = {};
  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?(VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

let supabase;
let userId;
let passed = false;
try {
  const env = loadEnvText(await readFile(new URL('../.env', import.meta.url), 'utf8'));
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error('Supabase URL or publishable anon key is missing from .env.');
  supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
  if (authError) throw authError;
  userId = authData.user.id;
  const marker = `Supabase Test ${Date.now().toString().slice(-6)}`;
  const row = { user_id: userId, nickname: marker, score: 17, rank_title: 'E-WASTE ROOKIE', time_used: 33, zones_cleared: 1 };
  const { error: insertError } = await supabase.from('scores').insert(row);
  if (insertError) throw insertError;
  const { data: result, error: readError } = await supabase.from('leaderboard').select('*').eq('user_id', userId).maybeSingle();
  if (readError) throw readError;
  if (!result || Number(result.score) < row.score) throw new Error('Inserted score was not returned by the leaderboard view.');
  passed = true;
} catch (error) {
  console.error(`FAIL: ${error.message || error}`);
} finally {
  if (supabase && userId) {
    for (const [table, key] of [['scores', 'user_id'], ['profiles', 'id'], ['game_progress', 'user_id']]) {
      const { error } = await supabase.from(table).delete().eq(key, userId);
      if (error) console.error(`Cleanup warning (${table}): ${error.message}`);
    }
    await supabase.auth.signOut().catch(() => {});
  }
}

if (passed) console.log('PASS: anonymous sign-in, score insert, leaderboard read, and own-row cleanup.');
else process.exitCode = 1;
