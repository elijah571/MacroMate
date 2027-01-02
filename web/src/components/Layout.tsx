import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useFeaturesQuery, useProfileQuery } from '../api/hooks';
import { logOut } from '../app/store';
import { useSendVerification } from '../auth/useSendVerification';
import { Button, WakingNotice } from './ui';

const LINKS = [
  ['/', 'Today'], ['/meals', 'Meals'], ['/history', 'History'], ['/weight', 'Weight'], ['/stats', 'Statistics'],
  ['/recipes', 'Recipes'], ['/plans', 'Meal plans'], ['/goals', 'Goals'], ['/reminders', 'Reminders'], ['/account', 'Account'],
] as const;

export function Brand() {
  return <Link to="/" className="brand"><img src="/icon-192.png" alt="" width="36" height="36" />Macro</Link>;
}

function VerifyBanner() {
  const { data: profile } = useProfileQuery();
  const { data: features } = useFeaturesQuery();
  const { send, status } = useSendVerification(profile?.email);
  if (!profile || profile.emailVerified || !features?.email) return null;
  return (
    <div className="banner">
      <p>Verify {profile.email} so you can reset your password if you forget it.</p>
      {status === 'sent' ? <span role="status">Email sent. Check your inbox.</span> : <Button variant="quiet" busy={status === 'sending'} onClick={send}>Send verification email</Button>}
    </div>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data: profile } = useProfileQuery();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    if (first.current) first.current = false; else main.current?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className={open ? 'side side-open' : 'side'}>
        <div className="side-top">
          <Brand />
          <button type="button" className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        </div>
        <nav id="nav" aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
          {profile?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          <button type="button" className="nav-out" onClick={() => void logOut()}>Log out</button>
        </nav>
      </aside>
      <main id="main" ref={main} tabIndex={-1}>
        <WakingNotice />
        <VerifyBanner />
        <Outlet />
      </main>
    </div>
  );
}
