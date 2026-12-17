import { motion } from 'framer-motion';
import { KeyRound, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { ApiError } from '../services/apiClient';
import type { Role } from '../types/eduflow';

const DEMO_ACCOUNTS: Array<{ email: string; role: Role }> = [
  { email: 'learner@eduflow.dev', role: 'LEARNER' },
  { email: 'instructor@eduflow.dev', role: 'INSTRUCTOR' },
  { email: 'manager@eduflow.dev', role: 'PEDAGOGICAL_MANAGER' },
  { email: 'proctor@eduflow.dev', role: 'PROCTOR' },
  { email: 'admin@eduflow.dev', role: 'ADMIN' },
];

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { isGameMode } = useThemeMode();
  const { login, register } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('learner@eduflow.dev');
  const [password, setPassword] = useState('EduFlow2026!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isRegister) {
        const lang = i18n.language === 'fr' ? 'fr' : 'en';
        await register(fullName, email, password, lang);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('auth.errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async (demoEmail: string) => {
    setIsRegister(false);
    setEmail(demoEmail);
    setPassword('EduFlow2026!');
    setSubmitting(true);
    setError(null);
    try {
      await login(demoEmail, 'EduFlow2026!');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('auth.errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = isGameMode
    ? 'w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none'
    : 'w-full rounded-lg border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900';

  return (
    <main className="mx-auto flex max-w-5xl flex-col items-center justify-center px-4 py-10 sm:px-6 lg:py-16">
      <div className="grid w-full gap-6 lg:grid-cols-5">
        {/* Login / Register Card */}
        <motion.section
          initial={isGameMode ? { opacity: 0, y: 12 } : false}
          animate={{ opacity: 1, y: 0 }}
          className={isGameMode ? 'game-card p-8 lg:col-span-3' : 'academic-card p-8 lg:col-span-3'}
        >
          <div className="mb-6 space-y-2">
            <span
              className={
                isGameMode
                  ? 'inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-300'
                  : 'inline-flex items-center gap-1.5 rounded-md border border-slate-900 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-900'
              }
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t('app.phaseBadge')}
            </span>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isRegister
                ? t('auth.registerTitle')
                : isGameMode
                  ? t('auth.signInTitle')
                  : t('auth.signInTitleAcademic')}
            </h1>
            <p className={isGameMode ? 'text-sm text-slate-400' : 'text-sm text-slate-700'}>
              {t('auth.signInSubtitle')}
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {isRegister && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide">
                  {t('auth.fullNameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide">
                {t('auth.emailLabel')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide">
                {t('auth.passwordLabel')}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            {error && (
              <div
                role="alert"
                className={
                  isGameMode
                    ? 'rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200'
                    : 'rounded-lg border-2 border-rose-800 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-900'
                }
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={
                isGameMode
                  ? 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:from-indigo-400 hover:to-violet-400 disabled:opacity-60'
                  : 'inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-slate-900 bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60'
              }
            >
              {isRegister ? <UserPlus className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
              <span>
                {submitting
                  ? t('auth.signingIn')
                  : isRegister
                    ? t('auth.registerButton')
                    : t('auth.signInButton')}
              </span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setIsRegister((prev) => !prev);
              setError(null);
            }}
            className={
              isGameMode
                ? 'mt-4 text-xs font-semibold text-indigo-300 hover:text-indigo-200'
                : 'mt-4 text-xs font-bold text-slate-900 underline'
            }
          >
            {isRegister ? t('auth.switchToLogin') : t('auth.switchToRegister')}
          </button>
        </motion.section>

        {/* 1-Click 5-Role Dev Account Switcher */}
        <section className={isGameMode ? 'game-card p-6 lg:col-span-2' : 'academic-card p-6 lg:col-span-2'}>
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck
              className={isGameMode ? 'h-5 w-5 text-emerald-400' : 'h-5 w-5 text-slate-900'}
              aria-hidden="true"
            />
            <h2 className="text-sm font-extrabold">{t('auth.demoAccountsTitle')}</h2>
          </div>
          <p className={isGameMode ? 'mb-4 text-xs text-slate-400' : 'mb-4 text-xs text-slate-700'}>
            {t('auth.demoHint')}
          </p>

          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={submitting}
                onClick={() => void handleDemoFill(acc.email)}
                className={
                  isGameMode
                    ? 'flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-left transition hover:border-indigo-400 hover:bg-slate-900'
                    : 'flex w-full items-center justify-between rounded-lg border-2 border-slate-900 bg-slate-50 px-3.5 py-2.5 text-left hover:bg-slate-200'
                }
              >
                <div>
                  <div className="text-xs font-extrabold">{t(`roles.${acc.role}`)}</div>
                  <div className={isGameMode ? 'font-mono text-[11px] text-slate-400' : 'font-mono text-[11px] text-slate-700'}>
                    {acc.email}
                  </div>
                </div>
                <span
                  className={
                    isGameMode
                      ? 'rounded-lg bg-indigo-500/20 px-2 py-0.5 text-[11px] font-bold text-indigo-300'
                      : 'rounded border border-slate-900 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-900'
                  }
                >
                  {t('auth.signInButton')}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
