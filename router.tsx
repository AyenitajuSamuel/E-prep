import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type ComponentType } from 'react';
import { 
  createRouter, 
  createRoute, 
  createRootRouteWithContext, 
  Outlet, 
  redirect 
} from '@tanstack/react-router'
import { useRouterState } from '@tanstack/react-router'
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { toast, Toaster } from 'sonner';
import { ProtectedRoute } from './components/protectedRoute';
import AppNavigation from './components/AppNavigation';
import { useTheme } from './contexts/ThemeContext';

const AuthPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const QuizFlowPage = lazy(() => import('./pages/QuizFlowPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage'));
const PaymentCallbackPage = lazy(() => import('./pages/PaymentCallbackPage'));
const PaymentDetailsPage = lazy(() => import('./pages/PaymentDetailsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const AITutorPage = lazy(() => import('./pages/AITutorPage'));

const withRouteLoading = (Page: ComponentType) => function LazyRoutePage() {
  return (
    <Suspense fallback={<main className="route-loading-shell"><p role="status">Loading your study space…</p></main>}>
      <Page />
    </Suspense>
  );
};

const RoutedContent = () => {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const { user, loading } = useAuth();
  const { theme } = useTheme();
  const accessNoticeShownFor = useRef<string | null>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = pathname === '/' ? 'light' : theme;
  }, [pathname, theme]);

  useEffect(() => {
    if (loading || !user || user.user_metadata?.onboarding_completed !== false || pathname === '/auth') return;
    if (accessNoticeShownFor.current === user.id) return;

    const storageKey = `iw-new-user-access-notice:${user.id}`;
    try {
      if (window.localStorage.getItem(storageKey)) {
        accessNoticeShownFor.current = user.id;
        return;
      }
      window.localStorage.setItem(storageKey, 'shown');
    } catch {
      // Still show the notice when browser storage is unavailable.
    }

    accessNoticeShownFor.current = user.id;
    toast.info('Your three-day trial includes AI-generated and PDF quizzes. AI Tutor and past questions require a paid exam plan.', { duration: 5000 });
  }, [loading, pathname, user]);

  return (
    <>
      {pathname !== '/' && pathname !== '/auth' && <AppNavigation pathname={pathname} />}
      <Outlet />
    </>
  );
};


// 1. Define the Context Interface
// This tells the router what to expect in the context
interface MyRouterContext {
  auth: {
    isAuthenticated: boolean;
    user: any; // Replace 'any' with your User type
    isLoading: boolean;
  };
}

// 2. Define root route with Context
// We use createRootRouteWithContext so child routes know about 'auth'
const rootRoute = createRootRouteWithContext<MyRouterContext>()({
  component: () => (
    <AuthProvider>
      <RoutedContent />
      <Toaster />
    </AuthProvider>
  ),
});

// 3. Protected route
const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  component: ProtectedRoute, // component now handles auth logic
});


// 4. Define normal routes
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: withRouteLoading(LandingPage),
});

const dashboardRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/dashboard',
  component: withRouteLoading(DashboardPage),
});

export const quizRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/quiz',
  validateSearch: (search) => ({
    quizId: typeof search.quizId === 'string' ? search.quizId : undefined,
  }),
  component: withRouteLoading(QuizFlowPage),
});

const settingsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/settings',
  component: withRouteLoading(SettingsPage),
});

const aiTutorRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/ai-tutor',
  component: withRouteLoading(AITutorPage),
});

const adminRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/uzorisadmin',
  component: withRouteLoading(AdminPage),
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth',
  validateSearch: (search) => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  component: withRouteLoading(AuthPage),
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  component: withRouteLoading(ResetPasswordPage),
});

const subscriptionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/subscription',
  component: withRouteLoading(SubscriptionPage),
});

const paymentDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment',
  validateSearch: (search) => ({
    plan: typeof search.plan === 'string' ? search.plan : undefined,
    period: typeof search.period === 'string' ? search.period : undefined,
  }),
  component: withRouteLoading(PaymentDetailsPage),
});

const paymentCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment/callback',
  component: withRouteLoading(PaymentCallbackPage),
});

// 5. Build route tree
const routeTree = rootRoute.addChildren([
  indexRoute,
  protectedRoute.addChildren([dashboardRoute, quizRoute, aiTutorRoute, settingsRoute, adminRoute]),
  authRoute,
  resetPasswordRoute,
  subscriptionRoute,
  paymentDetailsRoute,
  paymentCallbackRoute,
]);

// 6. Create router
// We provide a default context here (it will be overridden in your main.tsx/App.tsx)
export const router = createRouter({
  routeTree,
});

// 7. Type safety registration
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
