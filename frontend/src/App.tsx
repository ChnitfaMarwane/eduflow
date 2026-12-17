import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeModeProvider, useThemeMode } from './context/ThemeModeContext';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExamsPage } from './pages/ExamsPage';
import { ExamTakePage } from './pages/ExamTakePage';
import { GradingPage } from './pages/GradingPage';
import { LoginPage } from './pages/LoginPage';
import { ManagePage } from './pages/ManagePage';
import { ProctorRoomPage } from './pages/ProctorRoomPage';
import { SkillTreePage } from './pages/SkillTreePage';
import { fetchSystemTelemetry, type SystemTelemetry } from './services/systemApi';

function AppShell() {
  const { t } = useTranslation();
  const { isGameMode } = useThemeMode();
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

  return (
    <div className="flex min-h-screen flex-col">
      {!isFocusExamRoute && <Navbar apiState={apiState} />}

      <div className="flex-1">
        {authLoading ? (
          <div className="mx-auto max-w-5xl p-10 text-center text-sm opacity-70">
            {t('auth.signingIn')}
          </div>
        ) : !user ? (
          <LoginPage />
        ) : (
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/skill-tree" element={<SkillTreePage />} />
            <Route path="/courses/:courseId" element={<CourseDetailPage />} />
            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/exams/:examId/take" element={<ExamTakePage />} />
            <Route
              path="/exams/:examId/proctor"
              element={canProctor ? <ProctorRoomPage /> : <Navigate to="/exams" replace />}
            />
            <Route
              path="/exams/:examId/grading"
              element={canManage ? <GradingPage /> : <Navigate to="/exams" replace />}
            />
            <Route path="/manage" element={canManage ? <ManagePage /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </div>

      {!isFocusExamRoute && (
        <footer
          className={
            isGameMode
              ? 'border-t border-slate-800/80 bg-slate-950 py-4 text-center text-xs text-slate-400'
              : 'border-t-2 border-slate-900 bg-slate-50 py-4 text-center text-xs font-semibold text-slate-900'
          }
        >
          {t('footer.complianceNote')}
        </footer>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeModeProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ThemeModeProvider>
  );
}
