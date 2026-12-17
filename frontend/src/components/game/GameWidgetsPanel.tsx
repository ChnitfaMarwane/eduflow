import {
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  ScrollText,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DailyRewardModal } from './DailyRewardModal';
import { GameButton } from '../ui/GameButton';
import { GameCard } from '../ui/GameCard';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { gamificationApi } from '../../services/gamificationApi';
import type { DailyQuest, LeaderboardResponse } from '../../types/gamification';

interface GameWidgetsPanelProps {
  onOpenQuickRecap: () => void;
}

const TIERS = ['ALL', 'DIAMOND', 'GOLD', 'SILVER', 'BRONZE'] as const;

export function GameWidgetsPanel({ onOpenQuickRecap }: GameWidgetsPanelProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const {
    rewardsStatus,
    claimDailyLogin,
    claimActiveHour,
    applyProfileUpdate,
    applyRewardsUpdate,
  } = useGamification();

  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [quests, setQuests] = useState<DailyQuest[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);

  const loadWidgets = useCallback(async () => {
    try {
      const [lb, q] = await Promise.all([
        gamificationApi.getLeaderboard(tierFilter, 8),
        gamificationApi.listQuests(),
      ]);
      if (lb && Array.isArray(lb.entries)) setLeaderboard(lb);
      if (Array.isArray(q)) setQuests(q);
    } catch {
      // Graceful fallback when API unreachable
    }
  }, [tierFilter]);

  useEffect(() => {
    void loadWidgets();
  }, [loadWidgets]);

  const handleClaimDaily = async () => {
    setBusyAction('daily');
    setNotice(null);
    const ok = await claimDailyLogin();
    if (ok) {
      setNotice(t('game.dailyClaimedToast'));
      await loadWidgets();
    }
    setBusyAction(null);
  };

  const handleClaimActiveHour = async () => {
    setBusyAction('hour');
    setNotice(null);
    const ok = await claimActiveHour();
    if (ok) {
      setNotice(t('game.activeHourClaimedToast'));
      await loadWidgets();
    }
    setBusyAction(null);
  };

  const handleClaimQuest = async (questId: string) => {
    setBusyAction(questId);
    setNotice(null);
    try {
      const res = await gamificationApi.claimQuest(questId);
      applyProfileUpdate(res.profile);
      applyRewardsUpdate(res.rewardsStatus);
      setNotice(t('game.questClaimedToast', { xp: res.xpAwarded, coins: res.coinsAwarded }));
      await loadWidgets();
    } finally {
      setBusyAction(null);
    }
  };

  const activeMin = rewardsStatus?.activeMinutesToday ?? 0;
  const targetMin = rewardsStatus?.activeHourTargetMinutes ?? 60;
  const activePct = Math.min(100, Math.round((activeMin / Math.max(1, targetMin)) * 100));

  return (
    <section data-testid="game-widgets-panel" className="space-y-4">
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
        >
          {notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* 1. Daily Login + 1-Hour Active Learning Reward Chest + Quick Recap */}
        <GameCard variant="quest" className="flex flex-col justify-between p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className={isGameSkin ? 'h-5 w-5 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
                <h3 className="text-sm font-bold text-slate-900">{t('game.rewardsPanelTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={onOpenQuickRecap}
                data-testid="open-quick-recap-btn"
                className={
                  isGameSkin
                    ? 'inline-flex items-center gap-1 rounded-xl border-b-2 border-sky-700 bg-sky-500 px-2.5 py-1 font-display text-[11px] font-bold text-white hover:brightness-105'
                    : 'inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#0056D2] hover:bg-blue-100'
                }
              >
                <Zap className="h-3 w-3" />
                <span>{t('recap.shortButton')}</span>
              </button>
            </div>

            {/* 7-Day Rolling Daily Login Chest + Streak */}
            <div
              className={
                isGameSkin
                  ? 'rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5'
                  : 'rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5'
              }
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  {t('rewards.dayOfSeven', { day: rewardsStatus?.cycleDay ?? 1 })}
                </span>
                <span className="text-amber-700">
                  +{rewardsStatus?.dailyLoginXp ?? 25} XP · +{rewardsStatus?.dailyLoginCoins ?? 10}{' '}
                  {t('game.coins')}
                </span>
              </div>

              {/* Compact 7-day dots preview */}
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const item = rewardsStatus?.cycleRewards?.find((c) => c.day === day);
                  const claimed = Boolean(item?.claimed);
                  const current = (rewardsStatus?.cycleDay ?? 1) === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setDailyModalOpen(true)}
                      title={`Day ${day}${item ? `: +${item.xp} XP` : ''}`}
                      className={`rounded-lg py-1 text-center font-mono text-[10px] font-bold transition ${
                        claimed
                          ? 'bg-emerald-500 text-white'
                          : current
                            ? isGameSkin
                              ? 'border border-amber-500 bg-amber-300 text-amber-950'
                              : 'border border-[#0056D2] bg-[#EFF6FF] text-[#0056D2]'
                            : day === 7
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      D{day}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <GameButton
                  type="button"
                  variant={rewardsStatus?.dailyLoginClaimed ? 'ghost' : 'reward'}
                  size="sm"
                  className="flex-1"
                  disabled={Boolean(rewardsStatus?.dailyLoginClaimed) || busyAction === 'daily'}
                  onClick={() => void handleClaimDaily()}
                >
                  {rewardsStatus?.dailyLoginClaimed ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{t('game.claimedLabel')}</span>
                    </>
                  ) : (
                    <>
                      <Gift className="h-3.5 w-3.5" />
                      <span>{t('game.claimDailyChestButton')}</span>
                    </>
                  )}
                </GameButton>
                <GameButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDailyModalOpen(true)}
                >
                  {t('rewards.viewAllSeven')}
                </GameButton>
              </div>
            </div>

            {/* 1-Hour Verified Active Learning Bonus */}
            <div
              className={
                isGameSkin
                  ? 'rounded-2xl border-2 border-sky-200 bg-sky-50/70 p-3.5 space-y-2'
                  : 'rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2'
              }
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#0056D2]" />
                  {t('game.activeHourTitle')}
                </span>
                <span className="font-mono text-[11px] text-slate-600">
                  {activeMin}/{targetMin} min
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${activePct}%` }}
                  className={
                    isGameSkin
                      ? 'h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all'
                      : 'h-full rounded-full bg-[#0056D2] transition-all'
                  }
                />
              </div>
              <GameButton
                type="button"
                variant={rewardsStatus?.activeHourUnlocked && !rewardsStatus?.activeHourClaimed ? 'play' : 'ghost'}
                size="sm"
                className="w-full"
                disabled={
                  !rewardsStatus?.activeHourUnlocked ||
                  Boolean(rewardsStatus?.activeHourClaimed) ||
                  busyAction === 'hour'
                }
                onClick={() => void handleClaimActiveHour()}
              >
                {rewardsStatus?.activeHourClaimed
                  ? t('game.claimedLabel')
                  : rewardsStatus?.activeHourUnlocked
                    ? t('game.claimActiveHourButton', { xp: rewardsStatus.activeHourXp })
                    : t('game.activeHourLockedLabel', { remaining: Math.max(0, targetMin - activeMin) })}
              </GameButton>
            </div>
          </div>
        </GameCard>

        {/* 2. Optional Course-Based Daily Quests */}
        <GameCard variant="parchment" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ScrollText className={isGameSkin ? 'h-5 w-5 text-emerald-600' : 'h-4 w-4 text-[#0056D2]'} />
              <h3 className="text-sm font-bold text-slate-900">{t('game.dailyQuestsTitle')}</h3>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">{t('game.optionalTag')}</span>
          </div>

          <div className="space-y-2.5">
            {quests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{t('game.noQuestsYet')}</p>
            ) : (
              quests.map((q) => {
                const pct = Math.min(100, Math.round((q.currentCount / Math.max(1, q.targetCount)) * 100));
                return (
                  <div
                    key={q.id}
                    className={
                      isGameSkin
                        ? 'rounded-2xl border-2 border-slate-200 bg-white p-3 space-y-2'
                        : 'rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2'
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{q.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {q.currentCount}/{q.targetCount} · +{q.xpReward} XP · +{q.coinsReward}{' '}
                          <Coins className="inline h-3 w-3 text-amber-500" />
                        </p>
                      </div>
                      {q.completed && !q.claimed ? (
                        <GameButton
                          type="button"
                          variant="reward"
                          size="sm"
                          disabled={busyAction === q.id}
                          onClick={() => void handleClaimQuest(q.id)}
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>{t('game.claimButton')}</span>
                        </GameButton>
                      ) : q.claimed ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          {t('game.claimedLabel')}
                        </span>
                      ) : null}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        style={{ width: `${pct}%` }}
                        className={
                          q.completed
                            ? 'h-full rounded-full bg-emerald-500'
                            : isGameSkin
                              ? 'h-full rounded-full bg-amber-400'
                              : 'h-full rounded-full bg-[#0056D2]'
                        }
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GameCard>

        {/* 3. Real-Time Redis Leagues & Leaderboard */}
        <GameCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className={isGameSkin ? 'h-5 w-5 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
              <h3 className="text-sm font-bold text-slate-900">{t('game.leaderboardTitle')}</h3>
            </div>
            {leaderboard && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                #{leaderboard.myRank}
              </span>
            )}
          </div>

          {/* Tier Filter Pills */}
          <div className="flex flex-wrap gap-1">
            {TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                  tierFilter === tier
                    ? isGameSkin
                      ? 'bg-amber-400 text-amber-950'
                      : 'bg-[#0056D2] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tier === 'ALL' ? t('game.tierAll') : t(`ranks.${tier}`)}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {!leaderboard || leaderboard.entries.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{t('game.leaderboardEmpty')}</p>
            ) : (
              leaderboard.entries.map((entry) => (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                    entry.isCurrentUser
                      ? isGameSkin
                        ? 'border-2 border-amber-300 bg-amber-50 font-bold'
                        : 'border border-[#0056D2] bg-[#EFF6FF] font-semibold'
                      : 'border border-slate-100 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-center font-mono text-[11px] font-bold text-slate-500">
                      {entry.rank === 1 ? (
                        <Crown className="inline h-4 w-4 text-amber-500" />
                      ) : (
                        `#${entry.rank}`
                      )}
                    </span>
                    <span className="truncate text-slate-900">{entry.fullName}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                      <Award className="h-3 w-3" />
                      {t(`ranks.${entry.rankTier}`)}
                    </span>
                    <span className="font-mono font-bold text-slate-800">{entry.xp} XP</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </GameCard>
      </div>
      {dailyModalOpen && <DailyRewardModal onClose={() => setDailyModalOpen(false)} />}
    </section>
  );
}
