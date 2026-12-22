import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { useAxiosInterceptor } from './services/setupAxiosInterceptor';
import { ToastProvider } from './components/Toast';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DemoBanner from './demo/DemoBanner';
import { isDemo, exitDemo } from './demo/demoMode';
import { startDemoTour, stopDemoTour, isTourSeen } from './demo/demoTour';

// Each page is its own chunk, so a phone downloads only the page it opens
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));

const PAGES = {
  '/dashboard': lazy(() => import('./pages/Dashboard')),
  '/portfolio': lazy(() => import('./pages/Portfolio')),
  '/analytics': lazy(() => import('./pages/Analytics')),
  '/markets': lazy(() => import('./pages/Markets')),
  '/markets/stock/:symbol': lazy(() => import('./pages/StockDetail')),
  '/transactions': lazy(() => import('./pages/Transactions')),
  '/calculators': lazy(() => import('./pages/Calculators')),
  '/calculators/sip': lazy(() => import('./pages/calculators/SIPCalculator')),
  '/calculators/retirement': lazy(() => import('./pages/calculators/RetirementPlanner')),
  '/calculators/loan': lazy(() => import('./pages/calculators/LoanCalculator')),
  '/calculators/asset-allocation': lazy(() => import('./pages/calculators/AssetAllocation')),
  '/calculators/cashflow': lazy(() => import('./pages/calculators/CashflowPlanner')),
  '/calculators/swp': lazy(() => import('./pages/calculators/SWPCalculator')),
  '/calculators/fd': lazy(() => import('./pages/calculators/FDCalculator')),
  '/calculators/rd': lazy(() => import('./pages/calculators/RDCalculator')),
  '/calculators/ppf': lazy(() => import('./pages/calculators/PPFCalculator')),
  '/settings': lazy(() => import('./pages/Settings')),
};

const Loading = () => <div className="loading-spinner" role="status" aria-label="Loading"><div className="spinner"></div></div>;

/** React Router keeps the scroll position between pages; a new page should start at the top. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function ProtectedRoute({ children }) {
  const { isSignedIn, isLoaded } = useAuth();
  if (isDemo()) return children; // demo visitors explore without an account
  if (!isLoaded) return <Loading />; // wait for Clerk to hydrate
  if (!isSignedIn) return <Navigate to="/login" replace />;
  return children;
}

const SIDEBAR_COLLAPSED_KEY = 'mm.sidebarCollapsed';

function AppLayout() {
  useAxiosInterceptor();
  const location = useLocation();
  const navigate = useNavigate();
  const { isSignedIn } = useAuth();
  const demo = isDemo();

  // A demo visitor who signs up / signs in leaves demo mode; reload so pages fetch their real data.
  useEffect(() => {
    if (isSignedIn && isDemo()) {
      stopDemoTour();
      exitDemo();
      window.location.assign('/dashboard');
    }
  }, [isSignedIn]);

  // Auto-start the walkthrough the first time a demo visitor lands on the dashboard.
  useEffect(() => {
    if (demo && !isSignedIn && location.pathname === '/dashboard' && !isTourSeen()) {
      startDemoTour(navigate);
    }
  }, [demo, isSignedIn, location.pathname, navigate]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  );

  useEffect(() => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  return (
    <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${demo ? 'has-demo-banner' : ''}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />
      <main className="main-content">
        {demo && <DemoBanner />}
        <Suspense fallback={<><Header title="" /><Loading /></>}>
          <Routes>
            {Object.entries(PAGES).map(([path, Page]) => (
              <Route key={path} path={path} element={<ProtectedRoute><Page /></ProtectedRoute>} />
            ))}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ScrollToTop />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/*" element={<AppLayout />} />
          </Routes>
        </Suspense>
      </ToastProvider>
    </BrowserRouter>
  );
}
