import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { useAxiosInterceptor } from './services/setupAxiosInterceptor';
import { ToastProvider } from './components/Toast';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Portfolio from './pages/Portfolio';
import Analytics from './pages/Analytics';
import Transactions from './pages/Transactions';
import Calculators from './pages/Calculators';
import SIPCalculator from './pages/calculators/SIPCalculator';
import RetirementPlanner from './pages/calculators/RetirementPlanner';
import LoanCalculator from './pages/calculators/LoanCalculator';
import AssetAllocation from './pages/calculators/AssetAllocation';
import CashflowPlanner from './pages/calculators/CashflowPlanner';
import SWPCalculator from './pages/calculators/SWPCalculator';
import FDCalculator from './pages/calculators/FDCalculator';
import RDCalculator from './pages/calculators/RDCalculator';
import PPFCalculator from './pages/calculators/PPFCalculator';
import Settings from './pages/Settings';
import Markets from './pages/Markets';
import StockDetail from './pages/StockDetail';
import DemoBanner from './demo/DemoBanner';
import { isDemo, exitDemo } from './demo/demoMode';
import { startDemoTour, stopDemoTour, isTourSeen } from './demo/demoTour';

function ProtectedRoute({ children }) {
  const { isSignedIn, isLoaded } = useAuth();
  if (isDemo()) return children; // demo visitors explore without an account
  if (!isLoaded) return null; // wait for Clerk to hydrate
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

  if (location.pathname === '/login' || location.pathname === '/') return null;

  return (
    <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />
      <div className="main-content">
        {demo && <DemoBanner />}
        <Routes>
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/portfolio" element={<ProtectedRoute><Portfolio /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
          <Route path="/markets" element={<ProtectedRoute><Markets /></ProtectedRoute>} />
          <Route path="/markets/stock/:symbol" element={<ProtectedRoute><StockDetail /></ProtectedRoute>} />
          <Route path="/transactions" element={<ProtectedRoute><Transactions /></ProtectedRoute>} />
          <Route path="/calculators" element={<ProtectedRoute><Calculators /></ProtectedRoute>} />
          <Route path="/calculators/sip" element={<ProtectedRoute><SIPCalculator /></ProtectedRoute>} />
          <Route path="/calculators/retirement" element={<ProtectedRoute><RetirementPlanner /></ProtectedRoute>} />
          <Route path="/calculators/loan" element={<ProtectedRoute><LoanCalculator /></ProtectedRoute>} />
          <Route path="/calculators/asset-allocation" element={<ProtectedRoute><AssetAllocation /></ProtectedRoute>} />
          <Route path="/calculators/cashflow" element={<ProtectedRoute><CashflowPlanner /></ProtectedRoute>} />
          <Route path="/calculators/swp" element={<ProtectedRoute><SWPCalculator /></ProtectedRoute>} />
          <Route path="/calculators/fd" element={<ProtectedRoute><FDCalculator /></ProtectedRoute>} />
          <Route path="/calculators/rd" element={<ProtectedRoute><RDCalculator /></ProtectedRoute>} />
          <Route path="/calculators/ppf" element={<ProtectedRoute><PPFCalculator /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<AppLayout />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
