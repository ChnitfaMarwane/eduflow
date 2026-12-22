import {
  Bell,
  Check,
  Eye,
  Flame,
  Globe,
  Lock,
  Mail,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { useThemeMode } from '../context/ThemeModeContext';
import type { SupportedLanguage } from '../i18n/i18n';

const PRIVACY_STORAGE_KEY = 'eduflow_privacy_prefs';

interface PrivacyPrefs {
  profileVisibility: 'public' | 'establishment' | 'private';
  showOnLeaderboard: boolean;
  showActivityCalendar: boolean;
  emailNotifications: boolean;
}

function loadPrivacyPrefs(): PrivacyPrefs {
  try {
    const raw = window.localStorage.getItem(PRIVACY_STORAGE_KEY);
    if (raw) {
      return {
        profileVisibility: 'establishment',
        showOnLeaderboard: true,
        showActivityCalendar: true,
        emailNotifications: true,
        ...JSON.parse(raw),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    profileVisibility: 'establishment',
    showOnLeaderboard: true,
    showActivityCalendar: true,
    emailNotifications: true,
  };
}

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, syncLanguagePreference } = useAuth();
  const { profile, rewardsStatus, syncUiSkinPreference } = useGamification();
  const { uiSkin, isGameSkin } = useThemeMode();
  const isLearner = user?.role === 'LEARNER';
  const loginStreak = rewardsStatus?.loginStreak ?? profile?.loginStreak ?? 0;
  const longestStreak = rewardsStatus?.longestStreak ?? profile?.longestStreak ?? 0;

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';

  const [displayName, setDisplayName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [accountSaved, setAccountSaved] = useState(false);
  const [privacy, setPrivacy] = useState<PrivacyPrefs>(loadPrivacyPrefs);
  const [privacySaved, setPrivacySaved] = useState(false);

  const handleSaveAccount = (e: FormEvent) => {
    e.preventDefault();
    setAccountSaved(true);
    window.setTimeout(() => setAccountSaved(false), 2400);
  };

  const updatePrivacy = (patch: Partial<PrivacyPrefs>) => {
    setPrivacy((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setPrivacySaved(true);
    window.setTimeout(() => setPrivacySaved(false), 2000);
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8" data-testid="manage-account-page">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {t('account.title', 'Manage Account')}
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          {t('account.subtitle', 'Update your profile identity, preferences, appearance, and privacy controls.')}
        </p>
      </div>

      {/* 1. Name & Email Card */}
      <GameCard className="p-6">
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">
                {t('account.identityTitle', 'Name & Email')}
              </h2>
            </div>
            {accountSaved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                {t('account.saved', 'Saved')}
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="account-name" className="mb-1 block text-xs font-bold text-slate-700">
                {t('account.fullNameLabel', 'Full Name')}
              </label>
              <input
                id="account-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="skin-input"
              />
            </div>

            <div>
              <label htmlFor="account-email" className="mb-1 block text-xs font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {t('auth.emailLabel', 'Email')}
                </span>
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="skin-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                {user ? t(`roles.${user.role}`) : ''} · {user?.establishmentName}
              </span>
              {isLearner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-700">
                  <Flame className="h-3 w-3 text-orange-500" />
                  {loginStreak}d (best {longestStreak}d)
                </span>
              )}
            </div>

            <button
              type="submit"
              className={
                isGameSkin
                  ? 'inline-flex items-center gap-1.5 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-2 font-display text-xs font-bold text-white shadow-sm hover:bg-sky-600 active:translate-y-0.5'
                  : 'inline-flex items-center gap-1.5 rounded-lg bg-[#0056D2] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700'
              }
            >
              <Save className="h-3.5 w-3.5" />
              {t('account.saveChanges', 'Save Changes')}
            </button>
          </div>
        </form>
      </GameCard>

      {/* 2. Preferences: Game Mode & Language */}
      <GameCard variant="quest" className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Palette className={isGameSkin ? 'h-5 w-5 text-amber-500' : 'h-5 w-5 text-[#0056D2]'} />
            <h2 className="text-base font-bold">{t('settings.gameStyleTitle')}</h2>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isGameSkin}
            data-testid="game-ui-style-toggle"
            onClick={() => void syncUiSkinPreference(isGameSkin ? 'CLASSIC' : 'GAME')}
            className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors ${
              isGameSkin
                ? 'border-emerald-600 bg-emerald-500'
                : 'border-slate-300 bg-slate-200'
            }`}
          >
            <span className="sr-only">{t('settings.gameStyleTitle')}</span>
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                isGameSkin ? 'translate-x-8' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Visual Skin Comparison Pills */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void syncUiSkinPreference('GAME')}
            className={`rounded-2xl border-2 p-4 text-left transition ${
              uiSkin === 'GAME'
                ? 'border-emerald-500 bg-emerald-50/70'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-amber-500" />
                {t('settings.skinGameLabel')}
              </span>
              {uiSkin === 'GAME' && <Check className="h-4 w-4 text-emerald-600" />}
            </div>
          </button>

          <button
            type="button"
            onClick={() => void syncUiSkinPreference('CLASSIC')}
            className={`rounded-2xl border-2 p-4 text-left transition ${
              uiSkin === 'CLASSIC'
                ? 'border-[#0056D2] bg-[#EFF6FF]'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-sans text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#0056D2]" />
                {t('settings.skinClassicLabel')}
              </span>
              {uiSkin === 'CLASSIC' && <Check className="h-4 w-4 text-[#0056D2]" />}
            </div>
          </button>
        </div>

        {/* Language + Notification Preference */}
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#0056D2]" />
              <h3 className="text-xs font-bold text-slate-800">{t('settings.languageTitle')}</h3>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void syncLanguagePreference('en')}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                  currentLang === 'en'
                    ? 'border-[#0056D2] bg-[#EFF6FF] text-[#0056D2]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                onClick={() => void syncLanguagePreference('fr')}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                  currentLang === 'fr'
                    ? 'border-[#0056D2] bg-[#EFF6FF] text-[#0056D2]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Français (FR)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-sky-600" />
              <div>
                <p className="text-xs font-bold text-slate-800">
                  {t('account.emailAlerts', 'Email & Streak Alerts')}
                </p>
                <p className="text-[11px] text-slate-500">
                  {t('account.emailAlertsDesc', 'Daily reminders and course updates')}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacy.emailNotifications}
              onClick={() => updatePrivacy({ emailNotifications: !privacy.emailNotifications })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                privacy.emailNotifications ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  privacy.emailNotifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </GameCard>

      {/* 3. Privacy Controls */}
      <GameCard className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              {t('account.privacyTitle', 'Privacy & Visibility')}
            </h2>
          </div>
          {privacySaved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {t('account.updated', 'Updated')}
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Eye className="h-3.5 w-3.5 text-slate-400" />
              {t('account.profileVisibility', 'Profile Visibility')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['public', 'establishment', 'private'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updatePrivacy({ profileVisibility: mode })}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold capitalize transition ${
                    privacy.profileVisibility === mode
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t(`account.visibility.${mode}`, mode)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-800">
                {t('account.showLeaderboard', 'Appear on Global League Leaderboard')}
              </p>
              <p className="text-[11px] text-slate-500">
                {t('account.showLeaderboardDesc', 'Allow classmates to see your XP rank and weekly progress')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacy.showOnLeaderboard}
              onClick={() => updatePrivacy({ showOnLeaderboard: !privacy.showOnLeaderboard })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                privacy.showOnLeaderboard ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  privacy.showOnLeaderboard ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-800">
                {t('account.showCalendar', 'Show Learning Activity Calendar')}
              </p>
              <p className="text-[11px] text-slate-500">
                {t('account.showCalendarDesc', 'Display your 52-week contribution heatmap on your profile')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacy.showActivityCalendar}
              onClick={() => updatePrivacy({ showActivityCalendar: !privacy.showActivityCalendar })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                privacy.showActivityCalendar ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  privacy.showActivityCalendar ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </GameCard>
    </main>
  );
}
