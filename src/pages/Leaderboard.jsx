import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, ChevronLeft, Crown, RefreshCw, Trophy } from 'lucide-react';
import { DEFAULT_AVATAR } from '../data/avatars';
import { supabase } from '../lib/supabase';

const LOCAL_SEED = [
  { nickname: 'Kaelen Storm', score: 1482, rank_title: 'NOVA CITY E-WASTE HERO', sample: true },
  { nickname: 'Dusty Vance', score: 1245, rank_title: 'NOVA CITY E-WASTE HERO', sample: true },
  { nickname: 'Captain Ruby', score: 1120, rank_title: 'CIRCULAR ECONOMY CHAMPION', sample: true },
  { nickname: 'Lila Anderson', score: 1047, rank_title: 'CIRCULAR ECONOMY CHAMPION', sample: true },
  { nickname: 'Nate Brown', score: 973, rank_title: 'CIRCULAR ECONOMY CHAMPION', sample: true },
  { nickname: 'Peter Davis', score: 925, rank_title: 'CIRCULAR ECONOMY CHAMPION', sample: true },
  { nickname: 'Olivia Carter', score: 819, rank_title: 'ECO INVESTIGATOR', sample: true },
  { nickname: 'Jake K.', score: 764, rank_title: 'ECO INVESTIGATOR', sample: true },
];

function localRows(gameState) {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('ewaste-leaderboard') || '[]'); } catch { /* local fallback */ }
  const records = saved.map(item => ({ nickname: item.nickname || item.name || 'Eco Cadet', score: item.score || 0, rank_title: item.rank_title || item.rank || '' }));
  if (gameState.gameStarted && !records.some(item => item.nickname === gameState.playerName && item.score === gameState.score)) {
    records.push({ nickname: gameState.playerName || 'Eco Cadet', score: gameState.score || 0, rank_title: '' , isPlayer: true });
  }
  return [...LOCAL_SEED, ...records].sort((a,b) => b.score - a.score).map((item,index) => ({ ...item, rank: index + 1 }));
}

function displayRow(row, index, userId) {
  const rank = row.rank ?? row.global_rank ?? row.rank_number ?? row.position ?? index + 1;
  return { ...row, rank, nickname: row.nickname || row.name || 'Eco Cadet', score: Number(row.score) || 0, isPlayer: row.user_id === userId || row.isPlayer };
}

function withTimeout(promise, duration = 7000) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('Leaderboard request timed out. Showing saved local records.')), duration))]);
}

export default function Leaderboard({ gameState, navigate, userId, supabaseEnabled }) {
  const [tab, setTab] = useState('all');
  const [rows, setRows] = useState([]);
  const [ownRow, setOwnRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(!supabaseEnabled);
  const avatar = gameState.avatar || DEFAULT_AVATAR;
  const fallback = useMemo(() => localRows(gameState), [gameState]);

  const loadRows = useCallback(async () => {
    setLoading(true); setError('');
    if (!supabase) { setRows(fallback); setOwnRow(null); setOffline(true); setLoading(false); return; }
    try {
      const view = tab === 'week' ? 'leaderboard_week' : 'leaderboard';
      const { data, error: queryError } = await withTimeout(supabase.from(view).select('*').order('score', { ascending: false }).limit(50));
      if (queryError) throw queryError;
      const mapped = (data || []).map((row,index) => displayRow(row,index,userId));
      setRows(mapped); setOffline(false);
      if (userId) {
        let mine = mapped.find(row => row.user_id === userId) || null;
        if (!mine) {
          const { data: ownData, error: ownError } = await withTimeout(supabase.from(view).select('*').eq('user_id', userId).maybeSingle());
          if (ownError) throw ownError;
          if (ownData) {
            mine = displayRow(ownData, 50, userId);
            if (!(ownData.rank ?? ownData.global_rank ?? ownData.rank_number ?? ownData.position)) {
              const { count, error: rankError } = await withTimeout(supabase.from(view).select('user_id', { count: 'exact', head: true }).gt('score', ownData.score));
              if (rankError) throw rankError;
              mine.rank = (count || 0) + 1;
            }
          }
        }
        setOwnRow(mine);
      } else setOwnRow(null);
    } catch (requestError) {
      setRows(fallback); setOffline(true); setOwnRow(null);
      setError(requestError.message || 'Could not load the shared leaderboard. Showing saved local records.');
    } finally { setLoading(false); }
  }, [fallback, tab, userId]);

  useEffect(() => { loadRows(); }, [loadRows]);
  const visibleRows = offline ? fallback : rows;
  const top = visibleRows.slice(0, 3);
  const listRows = visibleRows.slice(3);
  const playerRankRow = ownRow || visibleRows.find(row => row.user_id === userId || row.isPlayer) || (gameState.gameStarted ? { nickname: gameState.playerName || 'Eco Cadet', score: gameState.score || 0, rank: '—', isPlayer: true } : null);

  return <div className="page-enter leaderboard-v2" aria-label="Leaderboard">
    <header className="leaderboard-v2-header">
      <button className="leaderboard-back" aria-label="Back to map" onClick={() => navigate(gameState.gameStarted ? 'map' : 'home')}><ChevronLeft size={20}/></button>
      <div><small>NOVA CITY · RECOVERY HALL OF FAME</small><h1>Leaderboard</h1></div>
      <button className="leaderboard-refresh" onClick={loadRows} disabled={loading} aria-label="Refresh leaderboard"><RefreshCw size={17}/><span>Refresh</span></button>
    </header>
    <div className="leaderboard-v2-tabs" role="tablist" aria-label="Leaderboard period">
      <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-active' : ''} onClick={() => setTab('all')}>All time</button>
      <button role="tab" aria-selected={tab === 'week'} className={tab === 'week' ? 'is-active' : ''} onClick={() => setTab('week')}>This week</button>
      {offline && <span className="leaderboard-offline-badge">OFFLINE</span>}
    </div>
    {error && <div className="leaderboard-error" role="status"><span>{error}</span><button onClick={loadRows}>Retry</button></div>}
    {loading ? <div className="leaderboard-skeletons" aria-label="Loading leaderboard">{Array.from({length:7},(_,i)=><i key={i}/>)}</div> : visibleRows.length === 0 ? <div className="leaderboard-empty"><Trophy size={28}/><b>No scores yet</b><span>Complete a mission to claim a place on the board.</span></div> : <>
      <section className="leaderboard-podium" aria-label="Top three">
        {[1,0,2].map((slot,position)=> { const row=top[slot]; return row ? <article key={row.user_id || row.nickname} className={`leaderboard-podium-card podium-${slot+1}${row.isPlayer ? ' is-player' : ''}`}><span className="leaderboard-podium-rank">{slot===0?<Crown size={17}/>:<Award size={16}/>} #{row.rank ?? slot+1}</span><b className="podium-name" title={row.nickname}>{row.nickname}</b><strong className="podium-score">{row.score.toLocaleString()}</strong><small className="podium-title" title={row.rank_title}>{row.sample ? `SAMPLE · ${row.rank_title}` : row.rank_title || (row.isPlayer ? 'YOU' : 'ECO CADET')}</small></article> : <div className="leaderboard-podium-card podium-empty" key={`empty-${position}`}>Awaiting cadet</div>; })}
      </section>
      <section className="leaderboard-results-list" aria-label="Ranked scores">
        {listRows.length ? listRows.map((row,index)=><article key={`${row.user_id || row.nickname}-${index}`} className={`leaderboard-score-row${row.isPlayer ? ' is-player' : ''}`}><b className="score-rank">#{row.rank ?? index+4}</b><span className="score-name">{row.nickname}{row.isPlayer&&<i>YOU</i>}<small>{row.sample ? `SAMPLE · ${row.rank_title || 'ECO CADET'}` : row.rank_title || 'ECO CADET'}</small></span><strong>{row.score.toLocaleString()} <small>PTS</small></strong></article>) : top.length < 3 && <div className="leaderboard-empty compact"><span>No other scores to show.</span></div>}
      </section>
      {gameState.gameStarted && playerRankRow && <div className="leaderboard-own-sticky"><img src={avatar.avatarImg || '/avatars/frog_avatar.jpg'} alt=""/><span><b>YOUR RANK</b><small>{playerRankRow.nickname || gameState.playerName || 'Eco Cadet'}</small></span><strong>#{playerRankRow.rank ?? '—'} · {Number(playerRankRow.score ?? gameState.score ?? 0).toLocaleString()} PTS</strong></div>}
    </>}
  </div>;
}
