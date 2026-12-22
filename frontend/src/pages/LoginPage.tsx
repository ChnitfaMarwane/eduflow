import { motion } from 'framer-motion';
import { ArrowLeft, Crown, Globe, GraduationCap, KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatedBackdrop } from '../components/ui/AnimatedBackdrop';
import { GameButton } from '../components/ui/GameButton';
import { useAuth } from '../context/AuthContext';
import { useCloudTransition } from '../context/CloudTransitionContext';
import { useThemeMode } from '../context/ThemeModeContext';
import type { SupportedLanguage } from '../i18n/i18n';
import { ApiError } from '../services/apiClient';

const DEFAULT_CREDENTIALS = {
  student: { email: 'learner@eduflow.dev', password: 'EduFlow2026!' },
  professor: { email: 'instructor@eduflow.dev', password: 'EduFlow2026!' },
} as const;

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { login, syncLanguagePreference } = useAuth();
  const {
    phase: cloudPhase,
    setPhase: setCloudPhase,
    setAccent: setCloudAccent,
    triggerWarpInAndRun,
  } = useCloudTransition();

  const [searchParams] = useSearchParams();
  const initialRole: 'student' | 'professor' =
    searchParams.get('role') === 'professor' ? 'professor' : 'student';

  const [portalRole, setPortalRole] = useState<'student' | 'professor'>(initialRole);
  const [email, setEmail] = useState<string>(DEFAULT_CREDENTIALS[initialRole].email);
  const [password, setPassword] = useState<string>(DEFAULT_CREDENTIALS[initialRole].password);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';
  const isProfessor = portalRole === 'professor';

  // Part the small clouds with a lightspeed burst on initial cold load
  useEffect(() => {
    setCloudAccent(initialRole);
    if (cloudPhase === 'closed') {
      const timer = window.setTimeout(() => setCloudPhase('open'), 180);
      return () => window.clearTimeout(timer);
    }
  }, [cloudPhase, initialRole, setCloudAccent, setCloudPhase]);

  const handleLanguageSwitch = () => {
    const nextLang: SupportedLanguage = currentLang === 'en' ? 'fr' : 'en';
    void syncLanguagePreference(nextLang);
  };

  // Reverse-warp clouds closed -> swap Student / Professor portal -> lightspeed burst open
  const handleTogglePortal = () => {
    setError(null);
    setCloudPhase('warp-out');
    const next = portalRole === 'student' ? 'professor' : 'student';
    window.setTimeout(() => {
      setPortalRole(next);
      setEmail(DEFAULT_CREDENTIALS[next].email);
      setPassword(DEFAULT_CREDENTIALS[next].password);
      setCloudAccent(next);
      setCloudPhase('open');
    }, 520);
  };

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      // Forward full-screen lightspeed warp: holds smoothly at peak until login resolves,
      // then breaks through into the world once with zero double-login flash!
      await triggerWarpInAndRun(() => login(loginEmail, loginPassword).then(() => undefined), portalRole);
    } catch (err) {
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
      {/* Live Animated Sky / Aurora / Floating Particles Backdrop */}
      <AnimatedBackdrop variant="login" accent={isGameSkin ? portalRole : 'classic'} />

      {/* Illustrated Sky / Floating Island Backdrop (Game Skin) */}
      {isGameSkin && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="ef-orb-drift-a absolute left-12 top-14 h-28 w-28 rounded-full bg-amber-200/80 blur-xl" />
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="ef-hill-sway absolute bottom-0 left-[-2%] h-44 w-[104%] opacity-90"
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

      {/* Top-Left Back to Home Link */}
      <div className="fixed left-4 top-4 z-40">
        <Link
          to="/"
          className={
            isGameSkin
              ? 'inline-flex items-center gap-1.5 rounded-2xl border-2 border-white/80 border-b-4 border-b-sky-300 bg-white/95 px-3.5 py-2 font-display text-xs font-bold text-slate-800 shadow-md transition hover:bg-white active:translate-y-0.5'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50'
          }
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('app.name')}</span>
        </Link>
      </div>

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
            ? `relative z-10 w-full max-w-md rounded-3xl border-2 bg-white p-7 ${
                isProfessor
                  ? 'border-indigo-200 shadow-[0_8px_0_rgba(99,102,241,0.28)]'
                  : 'border-slate-200 shadow-[0_8px_0_rgba(148,163,184,0.4)]'
              }`
            : 'relative z-10 w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-7 shadow-sm'
        }
      >
        {/* Crest & Portal Title */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className={
              isGameSkin
                ? 'animate-float-slow mb-3 flex h-16 w-16 items-center justify-center rounded-3xl border-b-4 border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500 text-white shadow-lg'
                : 'mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0056D2] text-white'
            }
          >
            <GraduationCap className="h-8 w-8" aria-hidden="true" />
          </div>

          <h1
            data-testid="portal-heading"
            className={
              isGameSkin
                ? 'font-display text-2xl font-bold tracking-tight text-slate-900'
                : 'font-sans text-xl font-bold tracking-tight text-slate-900'
            }
          >
            {t('app.name')}
          </h1>
          {isProfessor && (
            <p
              data-testid="professor-subtitle"
              className="mt-1 text-xs font-semibold text-indigo-600"
            >
              {t('auth.professorLabel', 'Professor')}
            </p>
          )}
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        {/* Link to Sign Up */}
        <div className="mt-4 text-center">
          <Link
            to={isProfessor ? '/signup?role=professor' : '/signup'}
            data-testid="switch-to-signup-link"
            className={`text-xs font-bold underline-offset-4 hover:underline ${
              isProfessor ? 'text-indigo-600 hover:text-indigo-700' : 'text-sky-700 hover:text-sky-800'
            }`}
          >
            {t('auth.switchToRegisterLink')}
          </Link>
        </div>

        {/* Professor / Student Cloud-Sweep Portal Switch */}
        <div className="mt-4 border-t border-slate-200/80 pt-4 text-center">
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
      </motion.main>
    </div>
  );
}
