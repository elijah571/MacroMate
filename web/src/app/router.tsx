import { createBrowserRouter, Navigate, Outlet, useLocation, useRouteError } from 'react-router';
import { Layout } from '../components/Layout';
import { Empty, PageHead } from '../components/ui';
import ForgotPassword from '../pages/auth/ForgotPassword';
import LogIn from '../pages/auth/LogIn';
import ResetPassword from '../pages/auth/ResetPassword';
import SignUp from '../pages/auth/SignUp';
import VerifyEmail from '../pages/auth/VerifyEmail';
import Landing from '../pages/Landing';
import Today from '../pages/Today';
import { useAppSelector } from './store';

/** Pages for a logged-in user. Anyone else logs in first, then comes back. */
function Private() {
  const signedIn = useAppSelector((s) => s.auth.status === 'signedIn');
  const { pathname, search } = useLocation();
  if (signedIn) return <Layout />;
  return pathname === '/' ? <Landing /> : <Navigate to="/login" replace state={{ from: pathname + search }} />;
}

/** Log-in and sign-up. Someone already logged in goes on to the app. */
function GuestOnly({ next }: { next?: string }) {
  const signedIn = useAppSelector((s) => s.auth.status === 'signedIn');
  const from = (useLocation().state as { from?: string } | null)?.from;
  return signedIn ? <Navigate to={next ?? from ?? '/'} replace /> : <Outlet />;
}

function NotFound() {
  return <><PageHead title="Page not found" /><Empty>That page does not exist. Use the menu to find your way.</Empty></>;
}

function Crash() {
  console.error(useRouteError());
  return (
    <main className="crash">
      <h1>This page stopped working</h1>
      <p>Your data is safe. Reload to carry on.</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
    </main>
  );
}

export const router = createBrowserRouter([
  {
    errorElement: <Crash />,
    hydrateFallbackElement: <p className="loading">Loading…</p>,
    children: [
      { element: <GuestOnly />, children: [{ path: '/login', element: <LogIn /> }] },
      { element: <GuestOnly next="/verify-email" />, children: [{ path: '/signup', element: <SignUp /> }] },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/verify-email', element: <VerifyEmail /> },
      {
        element: <Private />,
        children: [
          { path: '/', element: <Today /> },
          { path: '/meals', lazy: async () => ({ Component: (await import('../pages/Meals')).default }) },
          { path: '/meals/new', lazy: async () => ({ Component: (await import('../pages/MealForm')).default }) },
          { path: '/meals/:id', lazy: async () => ({ Component: (await import('../pages/MealDetail')).default }) },
          { path: '/meals/:id/edit', lazy: async () => ({ Component: (await import('../pages/MealForm')).default }) },
          { path: '/history', lazy: async () => ({ Component: (await import('../pages/History')).default }) },
          { path: '/weight', lazy: async () => ({ Component: (await import('../pages/Weight')).default }) },
          { path: '/stats', lazy: async () => ({ Component: (await import('../pages/Stats')).default }) },
          { path: '/goals', lazy: async () => ({ Component: (await import('../pages/Goals')).default }) },
          { path: '/recipes', lazy: async () => ({ Component: (await import('../pages/Recipes')).default }) },
          { path: '/recipes/new', lazy: async () => ({ Component: (await import('../pages/RecipeForm')).default }) },
          { path: '/recipes/:id', lazy: async () => ({ Component: (await import('../pages/RecipeDetail')).default }) },
          { path: '/recipes/:id/edit', lazy: async () => ({ Component: (await import('../pages/RecipeForm')).default }) },
          { path: '/plans', lazy: async () => ({ Component: (await import('../pages/Plans')).default }) },
          { path: '/plans/:id', lazy: async () => ({ Component: (await import('../pages/PlanDetail')).default }) },
          { path: '/reminders', lazy: async () => ({ Component: (await import('../pages/Reminders')).default }) },
          { path: '/account', lazy: async () => ({ Component: (await import('../pages/Account')).default }) },
          { path: '/admin', lazy: async () => ({ Component: (await import('../pages/Admin')).default }) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);
