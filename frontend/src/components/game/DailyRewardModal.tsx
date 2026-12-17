import { motion } from 'framer-motion';
import { CheckCircle2, Coins, Crown, Flame, Gift, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../ui/GameButton';

interface DailyRewardModalProps {
  onClose: () => void;
}

const DEFAULT_CYCLE_DAYS = [
  { day: 1, xp: 25, coins: 10, badge: 'DAILY_EXPLORER', megaChest: false, claimed: false, current: true },
  { day: 2, xp: 40, coins: 15, badge: null, megaChest: false, claimed: false, current: false },
  { day: 3, xp: 60, coins: 25, badge: null, megaChest: false, claimed: false, current: false },
  { day: 4, xp: 85, coins: 35, badge: null, megaChest: false, claimed: false, current: false },
  { day: 5, xp: 115, coins: 50, badge: null, megaChest: false, claimed: false, current: false },
  { day: 6, xp: 160, coins: 70, badge: null, megaChest: false, claimed: false, current: false },
  { day: 7, xp: 250, coins: 120, badge: 'SEVEN_DAY_CHAMPION', megaChest: true, claimed: false, current: false },
];

export function DailyRewardModal({ onClose }: DailyRewardModalProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { rewardsStatus, claimDailyLogin } = useGamification();
  const [claiming, setClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState(false);

  const cycleRewards =
    rewardsStatus?.cycleRewards && rewardsStatus.cycleRewards.length === 7
      ? rewardsStatus.cycleRewards
      : DEFAULT_CYCLE_DAYS;

  const isClaimedToday = Boolean(rewardsStatus?.dailyLoginClaimed);
  const streak = rewardsStatus?.loginStreak ?? 0;
  const activeDay = rewardsStatus?.cycleDay ?? 1;

  const handleClaim = async () => {
    setClaiming(true);
    const ok = await claimDailyLogin();
    setClaiming(false);
    if (ok) {
      setJustClaimed(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('hud.dailyChest')}
      data-testid="daily-reward-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={
          isGameSkin
            ? 'relative w-full max-w-2xl overflow-hidden rounded-3xl border-4 border-amber-300 bg-[#FFFDF7] shadow-2xl'
            : 'relative w-full max-w-2xl overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl'
        }
      >
        {/* Header */}
        <div
          className={
            isGameSkin
              ? 'flex items-center justify-between bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 px-6 py-4 text-white'
              : 'flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 text-slate-900'
          }
        >
          <div className="flex items-center gap-3">
            <div
              className={
                isGameSkin
                  ? 'flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur'
                  : 'flex h-9 w-9 items-center justify-center rounded-lg bg-[#0056D2] text-white'
              }
            >
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className={isGameSkin ? 'font-display text-lg font-bold' : 'text-base font-bold'}>
                {t('rewards.sevenDayTitle')}
              </h2>
              <p className={isGameSkin ? 'text-xs text-amber-50' : 'text-xs text-slate-500'}>
                {t('rewards.sevenDaySubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              data-testid="modal-streak-pill"
              className={
                isGameSkin
                  ? 'inline-flex items-center gap-1 rounded-full bg-slate-950/25 px-3 py-1 font-display text-xs font-bold text-white'
                  : 'inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800'
              }
            >
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              {t('rewards.streakCount', { count: streak })}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('boss.close')}
              className={
                isGameSkin
                  ? 'rounded-xl bg-white/20 p-1.5 text-white hover:bg-white/30'
                  : 'rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100'
              }
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 7-Day Escalating Reward Track */}
        <div className="p-6 space-y-5">
          <p className="text-xs font-semibold text-slate-600">{t('rewards.escalatingPitch')}</p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {cycleRewards.map((item) => {
              const isTodayTarget = item.day === activeDay;
              const isMega = item.megaChest;

              return (
                <div
                  key={item.day}
                  data-testid={`daily-cycle-day-${item.day}`}
                  className={`relative flex flex-col justify-between rounded-2xl border-2 p-3 transition ${
                    isMega ? 'col-span-2 sm:col-span-2' : ''
                  } ${
                    item.claimed
                      ? 'border-emerald-300 bg-emerald-50/80'
                      : isTodayTarget
                        ? isGameSkin
                          ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-yellow-100 ring-2 ring-amber-300/60 shadow-md'
                          : 'border-[#0056D2] bg-[#EFF6FF]'
                        : isMega
                          ? 'border-amber-200 bg-gradient-to-br from-amber-50/70 via-orange-50/60 to-rose-50/60'
                          : 'border-slate-200 bg-slate-50/70 opacity-85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                      {t('rewards.dayLabel', { day: item.day })}
                    </span>
                    {item.claimed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : isMega ? (
                      <Crown className="h-4 w-4 text-amber-500" />
                    ) : isTodayTarget ? (
                      <Sparkles className="h-4 w-4 text-amber-500" />
                    ) : null}
                  </div>

                  <div className="mt-2 space-y-0.5">
                    {isMega && (
                      <p className="font-display text-xs font-extrabold text-amber-800">
                        {t('rewards.megaChestLabel')}
                      </p>
                    )}
                    <p className="font-mono text-sm font-extrabold text-slate-900">+{item.xp} XP</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                      <Coins className="h-3 w-3" />+{item.coins} {t('game.coins')}
                    </p>
                    {item.badge && (
                      <p className="mt-1 inline-block rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-950">
                        + {t('rewards.bonusBadgeTag')}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {justClaimed && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-800"
            >
              {t('rewards.claimedTodayBanner', { day: activeDay, streak })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span className="text-[11px] font-medium text-slate-500">
              {t('rewards.missedDayNote')}
            </span>
            <div className="flex items-center gap-2">
              {!isClaimedToday ? (
                <GameButton
                  type="button"
                  variant="reward"
                  size="md"
                  disabled={claiming}
                  data-testid="claim-daily-reward-btn"
                  onClick={() => void handleClaim()}
                >
                  <Gift className="h-4 w-4" />
                  <span>
                    {claiming
                      ? t('boss.submitting')
                      : t('rewards.claimDayButton', {
                          day: activeDay,
                          xp: rewardsStatus?.dailyLoginXp ?? 25,
                        })}
                  </span>
                </GameButton>
              ) : (
                <GameButton type="button" variant="play" size="md" onClick={onClose}>
                  {t('hud.gotIt')}
                </GameButton>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
