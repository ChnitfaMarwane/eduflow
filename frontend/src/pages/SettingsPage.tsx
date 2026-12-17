import { Award, Check, Flame, Globe, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { useThemeMode } from '../context/ThemeModeContext';
import type { SupportedLanguage } from '../i18n/i18n';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, syncLanguagePreference } = useAuth();
  const { profile, rewardsStatus, syncUiSkinPreference } = useGamification();
  const { uiSkin, isGameSkin } = useThemeMode();
  const isLearner = user?.role === 'LEARNER';
  const loginStreak = rewardsStatus?.loginStreak ?? profile?.loginStreak ?? 0;
  const longestStreak = rewardsStatus?.longestStreak ?? profile?.longestStreak ?? 0;

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('settings.subtitle')}</p>
      </div>

      {/* Game UI Style Toggle Card */}
      <GameCard variant="quest" className="p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Palette className={isGameSkin ? 'h-5 w-5 text-amber-500' : 'h-5 w-5 text-[#0056D2]'} />
              <h2 className="text-base font-bold">{t('settings.gameStyleTitle')}</h2>
            </div>
            <p className="max-w-xl text-xs text-slate-600">{t('settings.gameStyleDesc')}</p>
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
            <p className="mt-1.5 text-xs text-slate-600">{t('settings.skinGameDesc')}</p>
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
            <p className="mt-1.5 text-xs text-slate-600">{t('settings.skinClassicDesc')}</p>
          </button>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
          <Award className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{t('settings.gamificationAlwaysOnNote')}</span>
        </div>
      </GameCard>

      {/* Interface Language & Account Info */}
      <div className="grid gap-5 sm:grid-cols-2">
        <GameCard className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#0056D2]" />
            <h2 className="text-sm font-bold">{t('settings.languageTitle')}</h2>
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
        </GameCard>

        <GameCard className="p-5 space-y-2">
          <h2 className="text-sm font-bold">{t('settings.accountTitle')}</h2>
          <p className="text-xs text-slate-600">
            <strong>{user?.fullName}</strong> ({user?.email})
          </p>
          <p className="text-xs text-slate-500">
            {user ? t(`roles.${user.role}`) : ''} · {user?.establishmentName}
          </p>
          {isLearner && (
            <div
              data-testid="profile-streak-card"
              className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/80 px-3 py-2 text-xs font-bold text-orange-900"
            >
              <Flame className="h-4 w-4 text-orange-500" />
              <span>{t('rewards.streakCount', { count: loginStreak })}</span>
              <span className="text-orange-300">•</span>
              <span className="font-semibold text-orange-700">
                {t('rewards.longestStreakLabel', { count: longestStreak })}
              </span>
            </div>
          )}
        </GameCard>
      </div>
    </main>
  );
}
