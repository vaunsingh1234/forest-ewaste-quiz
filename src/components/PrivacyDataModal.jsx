import React from 'react';
import { Cloud, Trash2 } from 'lucide-react';

export default function PrivacyDataModal({ onClose, onDeleteAccount, accountType, email, cloudStatus }) {
  return (
    <div className="privacy-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="privacy-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-modal-title">
        <header>
          <div><small>YOUR ACCOUNT</small><h2 id="privacy-modal-title">Privacy &amp; data</h2></div>
          <span className={`privacy-cloud-status ${cloudStatus === 'online' ? 'is-online' : ''}`}><Cloud size={13}/> CLOUD: {cloudStatus === 'online' ? 'ONLINE' : 'OFFLINE'}</span>
        </header>
        <div className="privacy-modal-body">
          <h3>What we store</h3>
          <p>Your callsign (public nickname), scores, anonymous user ID, and saved game progress when cloud save is available.</p>
          <p>{accountType === 'google' && email ? `Your Google account email (${email}) is used only for sign-in and is never displayed publicly or on the leaderboard.` : 'If you choose Google sign-in, your Google account email is used only for sign-in and is never displayed publicly or on the leaderboard.'}</p>
          <p>Your game also keeps a local save on this device.</p>
          {accountType && <button className="cloud-delete-button" type="button" onClick={onDeleteAccount}><Trash2 size={15}/>Delete my account</button>}
        </div>
        <footer><button className="privacy-close-button" type="button" onClick={onClose}>Close</button></footer>
      </section>
    </div>
  );
}
