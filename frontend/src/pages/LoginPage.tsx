import { motion } from 'framer-motion';
import { Crown, Globe, GraduationCap, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CloudTransition, type CloudPhase } from '../components/ui/CloudTransition';
import { GameButton } from '../components/ui/GameButton';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import type { SupportedLanguage } from '../i18n/i18n';
import { ApiError } from '../services/apiClient';
import type { Role } from '../types/eduflow';

const QUICK_DEV_ACCOUNTS: Array<{ email: string; role: Role; tag?: string }> = [
  { email: 'learner@eduflow.dev', role: 'LEARNER', tag: 'Advanced' },
  { email: 'fresh@eduflow.dev', role: 'LEARNER', tag: 'Fresh' },
  { email: 'instructor@eduflow.dev', role: 'INSTRUCTOR' },
  { email: 'manager@eduflow.dev', role: 'PEDAGOGICAL_MANAGER' },
  { email: 'proctor@eduflow.dev', role: 'PROCTOR' },
  { email: 'admin@eduflow.dev', role: 'ADMIN' },
];

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { login, syncLanguagePreference } = useAuth();

  const [portalRole, setPortalRole] = useState<'student' | 'professor'>('student');
  const [cloudPhase, setCloudPhase] = useState<CloudPhase>('closed');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDevHelper, setShowDevHelper] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';
  const isProfessor = portalRole === 'professor';

  // Part the clouds smoothly on initial load
  useEffect(() => {
    const timer = window.setTimeout(() => setCloudPhase('open'), 180);
    return () => window.clearTimeout(timer);
  }, []);

  const handleLanguageSwitch = () => {
    const nextLang: SupportedLanguage = currentLang === 'en' ? 'fr' : 'en';
    void syncLanguagePreference(nextLang);
  };

  // Sweep clouds closed -> swap Student / Professor portal -> part clouds open
  const handleTogglePortal = () => {
    setError(null);
    setCloudPhase('closed');
    window.setTimeout(() => {
      setPortalRole((prev) => (prev === 'student' ? 'professor' : 'student'));
      setCloudPhase('open');
    }, 520);
  };

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setSubmitting(true);
    setError(null);
    setCloudPhase('closed');
    try {
      await new Promise((r) => window.setTimeout(r, 340));
      await login(loginEmail, loginPassword);
    } catch (err) {
      setCloudPhase('open');
      setError(err instanceof ApiError ? err.message : t('auth.errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLogin(email, password);
  };

  return (
    <div
      className={
        isGameSkin
          ? isProfessor
            ? 'relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-indigo-300 via-violet-200 to-sky-100 px-4 py-10'
            : 'relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-sky-300 via-sky-200 to-emerald-100 px-4 py-10'
          : 'relative flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-4 py-10'
      }
    >
      {/* Animated Parting Clouds Overlay */}
      <CloudTransition phase={cloudPhase} accent={portalRole} />

      {/* Illustrated Sky / Floating Island Backdrop (Game Skin) */}
      {isGameSkin && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-12 top-14 h-24 w-24 rounded-full bg-amber-200/80 blur-xl" />
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 h-44 w-full opacity-90"
          >
            <path
              fill={isProfessor ? '#C7D2FE' : '#BBF7D0'}
              d="M0,224L60,208C120,192,240,160,360,170.7C480,181,600,235,720,234.7C840,235,960,181,1080,170.7C1200,160,1320,192,1380,208L1440,224L1440,320L0,320Z"
            />
            <path
              fill={isProfessor ? '#A5B4FC' : '#86EFAC'}
              d="M0,256L80,245.3C160,235,320,213,480,218.7C640,224,800,256,960,250.7C1120,245,1280,203,1360,181.3L1440,160L1440,320L0,320Z"
            />
          </svg>
        </div>
      )}

      {/* Corner 1-Click EN / FR Language Switcher */}
      <div className="fixed right-4 top-4 z-40">
        <button
          type="button"
          onClick={handleLanguageSwitch}
          aria-label={t('nav.languageSwitcherLabel')}
          data-testid="language-switcher"
          className={
            isGameSkin
              ? 'inline-flex items-center gap-1.5 rounded-2xl border-2 border-white/80 border-b-4 border-b-sky-300 bg-white/95 px-3.5 py-2 font-display text-xs font-bold text-slate-800 shadow-md transition hover:bg-white active:translate-y-0.5'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50'
          }
        >
          <Globe className="h-4 w-4 text-[#0056D2]" aria-hidden="true" />
          <span className={currentLang === 'en' ? 'text-[#0056D2] underline' : 'opacity-60'}>
            EN
          </span>
          <span>/</span>
          <span className={currentLang === 'fr' ? 'text-[#0056D2] underline' : 'opacity-60'}>
            FR
          </span>
        </button>
      </div>

      {/* Minimal Floating Login Card */}
      <motion.main
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className={
          isGameSkin
            ? `relative z-10 w-full max-w-md rounded-3xl border-4 bg-[#FFFDF8] p-7 shadow-2xl ${
                isProfessor
                  ? 'border-indigo-300 shadow-indigo-900/20'
                  : 'border-sky-300 shadow-sky-900/20'
              }`
            : 'relative z-10 w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-7 shadow-sm'
        }
      >
        {/* Crest & Portal Title */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className={
              isGameSkin
                ? `animate-float-slow mb-3 flex h-16 w-16 items-center justify-center rounded-3xl border-b-4 text-white shadow-lg ${
                    isProfessor
                      ? 'border-indigo-800 bg-gradient-to-br from-violet-500 to-indigo-600'
                      : 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500'
                  }`
                : 'mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0056D2] text-white'
            }
          >
            {isProfessor ? (
              <Crown className="h-8 w-8" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-8 w-8" aria-hidden="true" />
            )}
          </div>

          <h1
            data-testid="portal-heading"
            className={
              isGameSkin
                ? 'font-display text-2xl font-bold tracking-tight text-slate-900'
                : 'font-sans text-xl font-bold tracking-tight text-slate-900'
            }
          >
            {isProfessor ? t('auth.professorPortalTitle') : t('auth.studentPortalTitle')}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500">{t('app.name')}</p>
        </div>

        {/* Minimal Form: Email + Password + Login */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-bold text-slate-700">
              {t('auth.emailLabel')}
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isProfessor ? 'instructor@eduflow.dev' : 'learner@eduflow.dev'}
              className="skin-input"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-bold text-slate-700">
              {t('auth.passwordLabel')}
            </label>
            <input
              id="login-password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="skin-input"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700"
            >
              {error}
            </div>
          )}

          <GameButton
            type="submit"
            disabled={submitting}
            variant={isProfessor ? 'guild' : 'play'}
            size="lg"
            className="w-full"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? t('auth.signingIn') : t('auth.signInButton')}</span>
          </GameButton>
        </form>

        {/* Professor / Student Cloud-Sweep Portal Switch */}
        <div className="mt-5 border-t border-slate-200/80 pt-4 text-center">
          <button
            type="button"
            data-testid="portal-role-switch"
            onClick={handleTogglePortal}
            className={
              isGameSkin
                ? `inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-2.5 font-display text-xs font-bold transition active:translate-y-0.5 ${
                    isProfessor
                      ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                      : 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                  }`
                : 'inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-slate-50 px-4 py-2 text-xs font-semibold text-[#0056D2] hover:bg-slate-100'
            }
          >
            {isProfessor ? (
              <>
                <GraduationCap className="h-4 w-4" />
                <span>{t('auth.imAStudent')}</span>
              </>
            ) : (
              <>
                <Crown className="h-4 w-4" />
                <span>{t('auth.imAProfessor')}</span>
              </>
            )}
          </button>
        </div>

        {/* Discreet Collapsible Dev Quick-Access Drawer */}
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => setShowDevHelper((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-600"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{t('auth.devQuickAccess')}</span>
          </button>

          {showDevHelper && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-left">
              {QUICK_DEV_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => void performLogin(acc.email, 'EduFlow2026!')}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50"
                >
                  <div className="truncate font-bold">
                    {t(`roles.${acc.role}`)}
                    {acc.tag ? ` (${acc.tag})` : ''}
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-500">{acc.email}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.main>
    </div>
  );
}
