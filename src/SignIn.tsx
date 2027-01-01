import { useState } from "react";
import { Icon, Sheet } from "./ui";
import { canSync, deleteAccount, signIn, signOut, syncNow, useAccount } from "./account";

/** Google's own logo, in its own colours, as Google asks for on this button. */
const Google = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export function Account() {
  const { email, opening, busy, progress, last, error, other } = useAccount();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!email) {
    return (
      <section className="panel">
        <h2>All your devices</h2>
        <p className="soft">Sign in to have your books, saved words, bookmarks and reading place on your phone and your computer. Without an account they stay on this device.</p>
        <div className="adds">
          <button className="google" disabled={opening} onClick={() => void signIn()}><Google />{opening ? "One moment…" : "Sign in with Google"}</button>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </section>
    );
  }
  const share = progress && progress.of > 5 ? ` ${Math.round((100 * progress.done) / progress.of)}%` : "";
  return (
    <section className="panel">
      <h2>All your devices</h2>
      <p>Signed in as <b className="email">{email}</b></p>
      {other ? (
        <>
          <p role="alert">This device has books and words from another account. Do you want to add them to this one?</p>
          <div className="adds">
            <button className="main" onClick={() => void syncNow(true)}>Add them</button>
            <button className="line" onClick={() => void signOut()}>No, sign out</button>
          </div>
        </>
      ) : asking ? (
        <>
          <p>This deletes your account and the copy of your books and words in it. What is on this device stays.</p>
          <div className="adds">
            <button className="line danger" onClick={() => { setFailed(false); deleteAccount().then(() => setAsking(false), () => setFailed(true)); }}>Delete my account</button>
            <button className="line" onClick={() => setAsking(false)}>Keep it</button>
          </div>
          {failed && <p role="alert" className="error">The account couldn't be deleted. Please try again.</p>}
        </>
      ) : (
        <>
          <p role="status" className="soft">{busy ? `Syncing…${share}` : last ? `Up to date since ${new Date(last).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Not synced yet"}</p>
          {error && <p role="alert" className="error">{error}</p>}
          <div className="adds">
            <button className="line" disabled={busy} onClick={() => void syncNow()}>Sync now</button>
            <button className="line" onClick={() => void signOut()}>Sign out</button>
            <button className="line danger" onClick={() => setAsking(true)}>Delete account</button>
          </div>
        </>
      )}
    </section>
  );
}

const GoogleButton = () => {
  const { opening, error } = useAccount();
  return (
    <>
      <button className="google" disabled={opening} onClick={() => void signIn()}><Google />{opening ? "One moment…" : "Sign in with Google"}</button>
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
};

/** Always in sight: "Sign in", or who is signed in. */
export function AccountButton() {
  const { email, opening, error, busy, last, other } = useAccount();
  const [open, setOpen] = useState(false);
  if (!canSync || (opening && !open)) return null;
  if (email) {
    const state = other || error ? "Needs a look" : busy ? "Syncing…" : last ? "Synced" : "Signed in";
    return (
      <a className="account" href="#/settings" aria-label={`Your account, ${state}`}>
        <span className="face-of">{email[0].toUpperCase()}{(other || error || last) && <i className={other || error ? "amiss" : undefined} />}</span>
        <span className="who"><b>{email}</b><span>{state}</span></span>
      </a>
    );
  }
  return (
    <>
      <button className="account soft-button" onClick={() => setOpen(true)}><Icon name="person" />Sign in</button>
      <Sheet open={open} close={() => setOpen(false)} title="Your books on every device">
        <ul className="gains">
          <li><Icon name="devices" /><span><b>Phone and computer together</b><span className="soft">Stop on one, go on at the same page on the other</span></span></li>
          <li><Icon name="words" /><span><b>Your words are kept safe</b><span className="soft">Saved words and bookmarks stay, even with a new phone</span></span></li>
        </ul>
        <GoogleButton />
        <p className="soft small middle">It's free. The app also works without signing in.</p>
      </Sheet>
    </>
  );
}

const LATER = "msa-sign-in-later";
/** Said once on the home screen, until you sign in or put it away. */
export function Invite() {
  const { email, opening } = useAccount();
  const [away, setAway] = useState(() => !!localStorage.getItem(LATER));
  if (!canSync || email || opening || away) return null;
  return (
    <section className="panel invite">
      <Icon name="devices" />
      <div>
        <h2>Read on your phone and computer</h2>
        <p className="soft">Sign in to keep your books and saved words safe, and the same on every device.</p>
      </div>
      <div className="adds">
        <GoogleButton />
        <button className="later" onClick={() => { localStorage.setItem(LATER, "1"); setAway(true); }}>Not now</button>
      </div>
    </section>
  );
}

/** For someone who already has books in their account. */
export function Returning() {
  const { email } = useAccount();
  if (!canSync || email) return null;
  return (
    <section className="panel">
      <div><h2>Already use MSA Muscle?</h2><p className="soft">Sign in and your books and words come to this device.</p></div>
      <GoogleButton />
    </section>
  );
}
