import React, { useState } from 'react';
import { Leaf, ShieldCheck, UserRound, AlertCircle, LoaderCircle } from 'lucide-react';

export default function LoginScreen({ onGoogle, onGuest, onOpenPrivacy, message = '', details = '' }) {
  const [busy, setBusy] = useState('');
  const [localMessage, setLocalMessage] = useState('');
  const [localDetails, setLocalDetails] = useState('');

  const signIn = async (provider, callback) => {
    if (busy) return;
    setBusy(provider);
    setLocalMessage('');
    setLocalDetails('');
    let timeoutId;
    try {
      const operation = Promise.resolve(callback());
      const timeout = new Promise(resolve => {
        timeoutId = setTimeout(() => resolve({ error: 'Sign-in is taking too long. Check your connection and try again.', details: 'Google sign-in timed out after 30 seconds.' }), 30000);
      });
      const result = await Promise.race([operation, timeout]);
      if (result?.error) {
        setLocalMessage(result.error);
        setLocalDetails(result.details || result.error);
      }
    } catch (error) {
      setLocalMessage('Sign-in is unavailable right now. Please try again or play as a guest.');
      setLocalDetails(String(error?.message || error || 'Unknown sign-in error'));
    } finally {
      clearTimeout(timeoutId);
      setBusy('');
    }
  };

  return (
    <main className="login-screen" aria-labelledby="login-title">
      <section className="login-card">
        <div className="login-brand-mark"><Leaf size={20} /><span>NOVA FOREST SANCTUARY</span></div>
        <div className="login-logo" aria-hidden="true">forest<span>.</span></div>
        <h1 id="login-title">E-WASTE: THE LAST DEVICE</h1>
        <p className="login-tagline">Every device has a second life.</p>
        <div className="login-actions">
          <button className="login-google-button" type="button" disabled={Boolean(busy)} onClick={() => signIn('google', onGoogle)}>
            {busy === 'google' ? <LoaderCircle className="login-google-spinner" size={20} aria-hidden="true" /> : (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
            )}
            {busy === 'google' ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          <button className="login-guest-button" type="button" onClick={() => signIn('guest', onGuest)}>
            <UserRound size={17} />Play as guest
          </button>
        </div>
        {(localMessage || message) && <p className="login-error" role="alert"><AlertCircle size={15}/>{localMessage || message}</p>}
        {(localDetails || details) && (localMessage || message) && <small className="login-error-details">Details: {localDetails || details}</small>}
        <p className="login-privacy"><ShieldCheck size={14}/> Your Google email is used only to sign in and is never shown publicly. <button type="button" onClick={onOpenPrivacy}>Privacy &amp; data</button></p>
      </section>
    </main>
  );
}
