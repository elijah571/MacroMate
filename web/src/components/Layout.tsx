import {
  Bell, CalendarDays, ChartColumn, ChefHat, CirclePlus, History, House, LogOut, MailWarning, Menu, Scale, ShieldCheck, Target, UserRound, UtensilsCrossed, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useFeaturesQuery, useProfileQuery } from '../api/hooks';
import { logOut } from '../app/store';
import { IconButton, WakingNotice } from './ui';

type Item = readonly [to: string, label: string, icon: LucideIcon];
const DAILY: Item[] = [['/', 'Today', House], ['/meals', 'Meals', UtensilsCrossed], ['/history', 'History', History], ['/weight', 'Weight', Scale], ['/stats', 'Statistics', ChartColumn]];
const PLAN: Item[] = [['/recipes', 'Recipes', ChefHat], ['/plans', 'Meal plans', CalendarDays], ['/goals', 'Goals', Target], ['/reminders', 'Reminders', Bell]];

export function Brand() {
  return <Link to="/" className="brand"><img src="/icon-192.png" alt="" width="40" height="40" />Macro</Link>;
}

const NavItem = ([to, label, Icon]: Item) => <NavLink key={to} to={to} end={to === '/'}><Icon size={20} aria-hidden="true" />{label}</NavLink>;

function VerifyBanner() {
  const { data: profile } = useProfileQuery();
  const { data: features } = useFeaturesQuery();
  if (!profile || profile.emailVerified || !features?.email) return null;
  return (
    <div className="banner">
      <MailWarning size={22} aria-hidden="true" />
      <p><strong>Verify your email.</strong> Then you can reset your password if you forget it.</p>
      <Link className="btn btn-dark" to="/verify-email?send=1">Verify now</Link>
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
      <header className="topbar"><Brand /><IconButton icon={open ? X : Menu} label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="side" onClick={() => setOpen(!open)} /></header>
      <aside id="side" className={open ? 'side side-open' : 'side'}>
        <Brand />
        <nav aria-label="Main">
          {DAILY.map(NavItem)}
          <hr />
          {PLAN.map(NavItem)}
          {profile?.role === 'admin' && NavItem(['/admin', 'Admin', ShieldCheck])}
        </nav>
        <div className="me">
          <NavLink to="/account"><span className="avatar" aria-hidden="true">{profile ? profile.name.trim().charAt(0).toUpperCase() : <UserRound size={18} />}</span><span><strong>{profile?.name ?? 'Account'}</strong><small>Account</small></span></NavLink>
          <IconButton icon={LogOut} label="Log out" onClick={() => void logOut()} />
        </div>
      </aside>
      <main id="main" ref={main} tabIndex={-1}>
        <WakingNotice />
        <VerifyBanner />
        <Outlet />
      </main>
      <nav className="tabs" aria-label="Quick">
        {NavItem(['/', 'Today', House])}{NavItem(['/meals', 'Log meal', CirclePlus])}{NavItem(['/plans', 'Plans', CalendarDays])}{NavItem(['/stats', 'Statistics', ChartColumn])}{NavItem(['/account', 'Account', UserRound])}
      </nav>
    </div>
  );
}
