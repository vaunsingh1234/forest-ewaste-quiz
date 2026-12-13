import React, { useState } from 'react';
import { Sparkles, Check, ArrowRight, Dices } from 'lucide-react';
import { AVATAR_HEADGEAR, AVATAR_OUTFITS, DEFAULT_AVATAR } from '../data/avatars';
import { validateNickname } from '../lib/supabase';

export default function AvatarSelect({ gameState, updateAvatar, onProceed, navigate, onSaveNickname }) {
  const currentAvatar = gameState.avatar || DEFAULT_AVATAR;
  
  const [selectedHeadgearId, setSelectedHeadgearId] = useState(currentAvatar.headgearId || 'frog');
  const [selectedOutfitId, setSelectedOutfitId] = useState(currentAvatar.outfitId || 'eco_ranger');
  const [playerName, setPlayerName] = useState(gameState.playerName || 'Officer Nova');
  const [equippedNotice, setEquippedNotice] = useState(false);
  const [nicknameError, setNicknameError] = useState('');

  const selectedHeadgear = AVATAR_HEADGEAR.find(h => h.id === selectedHeadgearId) || AVATAR_HEADGEAR[0];
  const selectedOutfit = AVATAR_OUTFITS.find(o => o.id === selectedOutfitId) || AVATAR_OUTFITS[0];

  const handleSelectHeadgear = (headgear) => {
    setSelectedHeadgearId(headgear.id);
    const newAvatar = {
      headgearId: headgear.id,
      headgearName: headgear.name,
      icon: headgear.icon,
      avatarImg: headgear.avatarImg,
      outfitId: selectedOutfit.id,
      outfitName: selectedOutfit.name,
      rarity: headgear.rarity,
      bonus: headgear.bonus,
      tag: headgear.tag,
    };
    updateAvatar(newAvatar);
    setEquippedNotice(true);
    setTimeout(() => setEquippedNotice(false), 2000);
  };

  const handleSelectOutfit = (outfit) => {
    setSelectedOutfitId(outfit.id);
    updateAvatar({
      outfitId: outfit.id,
      outfitName: outfit.name,
    });
  };

  const handleRandomize = () => {
    const randomHead = AVATAR_HEADGEAR[Math.floor(Math.random() * AVATAR_HEADGEAR.length)];
    const randomOutfit = AVATAR_OUTFITS[Math.floor(Math.random() * AVATAR_OUTFITS.length)];
    setSelectedHeadgearId(randomHead.id);
    setSelectedOutfitId(randomOutfit.id);
    updateAvatar({
      headgearId: randomHead.id,
      headgearName: randomHead.name,
      icon: randomHead.icon,
      avatarImg: randomHead.avatarImg,
      outfitId: randomOutfit.id,
      outfitName: randomOutfit.name,
      rarity: randomHead.rarity,
      bonus: randomHead.bonus,
      tag: randomHead.tag,
    });
    setEquippedNotice(true);
    setTimeout(() => setEquippedNotice(false), 2000);
  };

  const handleConfirmAndProceed = async () => {
    const nickname = playerName.trim();
    const validationError = validateNickname(nickname);
    if (validationError) { setNicknameError(validationError); return; }
    const profileResult = await onSaveNickname?.(nickname);
    if (profileResult?.error) { setNicknameError('We could not save that callsign. Please try another one.'); return; }
    setNicknameError('');
    const finalAvatar = {
      headgearId: selectedHeadgear.id,
      headgearName: selectedHeadgear.name,
      icon: selectedHeadgear.icon,
      avatarImg: selectedHeadgear.avatarImg,
      outfitId: selectedOutfit.id,
      outfitName: selectedOutfit.name,
      rarity: selectedHeadgear.rarity,
      bonus: selectedHeadgear.bonus,
      tag: selectedHeadgear.tag,
    };
    updateAvatar(finalAvatar);
    if (onProceed) {
      onProceed(nickname, finalAvatar);
    } else {
      navigate('briefing');
    }
  };

  return (
    <div className="page-enter avatar-studio-page">
      <div className="avatar-studio-container">
        <div className="avatar-studio-layout">
          <section className="avatar-preview-pane" aria-label="Cadet preview">
            <div className="avatar-pedestal">
              <div className="avatar-art-stage">
                <img className="avatar-character-image" src={selectedHeadgear.avatarImg} alt={`${playerName || 'Cadet'} wearing ${selectedHeadgear.name}`} />
                <div className="avatar-pedestal-status"><span />SANCTUARY PEDESTAL</div>
                {equippedNotice && <div className="avatar-equipped-notice"><Check size={13} /> EQUIPPED!</div>}
              </div>
              <div className="avatar-preview-info">
                <div className="avatar-player-copy">
                  <small>LEVEL 1 · ECO INVESTIGATOR</small>
                  <strong title={playerName || 'Eco Cadet'}>{playerName || 'Eco Cadet'}</strong>
                </div>
                <div className="avatar-selected-gear">
                  <small>SELECTED GEAR</small>
                  <strong title={selectedHeadgear.name}>{selectedHeadgear.name}</strong>
                </div>
              </div>
            </div>
          </section>

          <section className="avatar-inventory-pane" aria-label="Wardrobe collection">
            <header className="avatar-studio-header">
              <div className="avatar-wardrobe-title">
                <div><Sparkles size={12} /> WARDROBE COLLECTION</div>
                <h1>Choose Headgear</h1>
              </div>
              <span className="avatar-item-count">{AVATAR_HEADGEAR.length} ITEMS</span>
              <label className="cloud-callsign-field">Cadet callsign<input aria-label="Cadet callsign" value={playerName} maxLength={20} onChange={event => { setPlayerName(event.target.value); setNicknameError(''); }} placeholder="Eco Cadet" /></label>
              {nicknameError && <p className="cloud-nickname-error" role="alert">{nicknameError}</p>}
            </header>

            <div className="avatar-inventory-scroll" data-testid="avatar-inventory-scroll">
              <div className="avatar-inventory-grid">
                {AVATAR_HEADGEAR.map(item => {
                  const isSelected = selectedHeadgearId === item.id;
                  return (
                    <button key={item.id} type="button" className={`avatar-gear-card${isSelected ? ' is-selected' : ''}`} onClick={() => handleSelectHeadgear(item)} title={item.name} aria-pressed={isSelected}>
                      {isSelected && <span className="avatar-equipped-badge"><Check size={13} strokeWidth={3} /> <span>EQUIPPED</span></span>}
                      <span className="avatar-item-icon"><img src={item.icon} alt="" /></span>
                      <span className="avatar-item-name">{item.name}</span>
                      <span className="avatar-item-bonus">{item.bonus}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <footer className="avatar-action-bar">
              <button type="button" onClick={handleRandomize} className="avatar-randomize-button"><Dices size={16} color="#4ade80" /><span>RANDOMIZE</span></button>
              <button id="confirm-avatar-btn" type="button" onClick={handleConfirmAndProceed} className="avatar-confirm-button"><span>CONFIRM &amp; ENTER BRIEFING</span><ArrowRight size={16} /></button>
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}
