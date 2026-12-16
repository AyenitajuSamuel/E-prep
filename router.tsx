import { useEffect, useLayoutEffect, useRef } from 'react';
import { 
  createRouter, 
  createRoute, 
  createRootRouteWithContext, 
  Outlet, 
  redirect 
} from '@tanstack/react-router'
import { useRouterState } from '@tanstack/react-router'
import AuthPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import QuizFlowPage from './pages/QuizFlowPage';
import SettingsPage from './pages/SettingsPage';
import LandingPage from './pages/LandingPage';
import SubscriptionPage from './pages/SubscriptionPage';
import PaymentCallbackPage from './pages/PaymentCallbackPage';
import PaymentDetailsPage from './pages/PaymentDetailsPage';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { toast, Toaster } from 'sonner';
import { ProtectedRoute } from './components/protectedRoute';
import AdminPage from './pages/AdminPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import AITutorPage from './pages/AITutorPage';
import AppNavigation from './components/AppNavigation';
import { useTheme } from './contexts/ThemeContext';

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
  component: LandingPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/dashboard',
  component: DashboardPage,
});

export const quizRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/quiz',
  validateSearch: (search) => ({
    quizId: typeof search.quizId === 'string' ? search.quizId : undefined,
  }),
  component: QuizFlowPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/settings',
  component: SettingsPage,
});

const aiTutorRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/ai-tutor',
  component: AITutorPage,
});

const adminRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/uzorisadmin',
  component: AdminPage,
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth',
  validateSearch: (search) => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  component: AuthPage,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  component: ResetPasswordPage,
});

const subscriptionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/subscription',
  component: SubscriptionPage,
});

const paymentDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment',
  validateSearch: (search) => ({
    plan: typeof search.plan === 'string' ? search.plan : undefined,
    period: typeof search.period === 'string' ? search.period : undefined,
  }),
  component: PaymentDetailsPage,
});

const paymentCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment/callback',
  component: PaymentCallbackPage,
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
