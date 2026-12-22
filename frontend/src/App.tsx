import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GameHUD } from './components/ui/GameHUD';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CloudTransitionProvider, useCloudTransition } from './context/CloudTransitionContext';
import { GamificationProvider } from './context/GamificationContext';
import { ThemeModeProvider } from './context/ThemeModeContext';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExamsPage } from './pages/ExamsPage';
import { ExamTakePage } from './pages/ExamTakePage';
import { GradingPage } from './pages/GradingPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ManagePage } from './pages/ManagePage';
import { ProctorRoomPage } from './pages/ProctorRoomPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { SignUpPage } from './pages/SignUpPage';
import { SkillTreePage } from './pages/SkillTreePage';
import { ClassroomsPage } from './features/classroom';
import { CertificatesPage } from './features/certificate/CertificatesPage';
import { VerifyCertificatePage } from './features/certificate/VerifyCertificatePage';
import { ShopPage } from './features/shop/ShopPage';
import { fetchSystemTelemetry, type SystemTelemetry } from './services/systemApi';

function AppShell() {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const { phase: cloudPhase, setPhase: setCloudPhase } = useCloudTransition();
  const location = useLocation();
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [checking, setChecking] = useState(true);

  // Keep the Landing Page crisp on cold load; sweep clouds open on authenticated cold loads
  // without interrupting an active lightspeed warp-in from LoginPage or SignUpPage.
  useEffect(() => {
    if (authLoading) return;
    const isAuthRoute = location.pathname === '/login' || location.pathname === '/signup';
    if (!user && !isAuthRoute && cloudPhase === 'closed') {
      setCloudPhase('idle');
      return;
    }
    if (user && cloudPhase === 'closed') {
      const timer = window.setTimeout(() => setCloudPhase('open'), 120);
      return () => window.clearTimeout(timer);
    }
  }, [authLoading, user, location.pathname, cloudPhase, setCloudPhase]);

  const refreshHealth = useCallback(async () => {
    setChecking(true);
    const result = await fetchSystemTelemetry();
    setTelemetry(result);
    setChecking(false);
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const apiState = checking ? 'checking' : telemetry?.reachable ? 'online' : 'offline';
  const canManage =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';
  const canProctor = canManage || user?.role === 'PROCTOR';
  const isLearner = user?.role === 'LEARNER';
  const isFocusExamRoute = /^\/exams\/[^/]+\/take$/.test(location.pathname);
  const isPublicVerifyRoute = /^\/verify\/[^/]+$/.test(location.pathname);

  // Public unauthenticated certificate verification page
  if (isPublicVerifyRoute) {
    return (
      <Routes>
        <Route path="/verify/:code" element={<VerifyCertificatePage />} />
      </Routes>
    );
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-10 text-sm font-semibold text-slate-600">
        {t('auth.signingIn')}
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Official proctored exams always render in distraction-free Fullscreen Focus Mode
  if (isFocusExamRoute) {
    return (
      <Routes>
        <Route path="/exams/:examId/take" element={<ExamTakePage />} />
      </Routes>
    );
  }

  return (
    <GameHUD apiState={apiState}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/skill-tree" element={<SkillTreePage />} />
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />
        <Route path="/exams" element={<ExamsPage />} />
        <Route
          path="/exams/:examId/proctor"
          element={canProctor ? <ProctorRoomPage /> : <Navigate to="/exams" replace />}
        />
        <Route
          path="/exams/:examId/grading"
          element={canManage ? <GradingPage /> : <Navigate to="/exams" replace />}
        />
        <Route path="/manage" element={canManage ? <ManagePage /> : <Navigate to="/" replace />} />
        <Route path="/classrooms" element={<ClassroomsPage />} />
        <Route path="/certificates" element={<CertificatesPage />} />
        <Route path="/shop" element={isLearner ? <ShopPage /> : <Navigate to="/" replace />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/account" element={<SettingsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </GameHUD>
  );
}

export default function App() {
  return (
    <ThemeModeProvider>
      <AuthProvider>
        <GamificationProvider>
          <CloudTransitionProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AppShell />
            </BrowserRouter>
          </CloudTransitionProvider>
        </GamificationProvider>
      </AuthProvider>
    </ThemeModeProvider>
  );
}
