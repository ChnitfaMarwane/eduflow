import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GameHUD } from './components/ui/GameHUD';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GamificationProvider } from './context/GamificationContext';
import { ThemeModeProvider } from './context/ThemeModeContext';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExamsPage } from './pages/ExamsPage';
import { ExamTakePage } from './pages/ExamTakePage';
import { GradingPage } from './pages/GradingPage';
import { LoginPage } from './pages/LoginPage';
import { ManagePage } from './pages/ManagePage';
import { ProctorRoomPage } from './pages/ProctorRoomPage';
import { SettingsPage } from './pages/SettingsPage';
import { SkillTreePage } from './pages/SkillTreePage';
import { fetchSystemTelemetry, type SystemTelemetry } from './services/systemApi';

function AppShell() {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [checking, setChecking] = useState(true);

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
  const isFocusExamRoute = /^\/exams\/[^/]+\/take$/.test(location.pathname);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-10 text-sm font-semibold text-slate-600">
        {t('auth.signingIn')}
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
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
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppShell />
          </BrowserRouter>
        </GamificationProvider>
      </AuthProvider>
    </ThemeModeProvider>
  );
}
