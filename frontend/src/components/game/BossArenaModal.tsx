import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Heart,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GameButton } from '../ui/GameButton';
import { useThemeMode } from '../../context/ThemeModeContext';
import { gamificationApi } from '../../services/gamificationApi';
import type {
  BossBattleStart,
  BossBattleSubmitResult,
  BossQuestionView,
  RankTier,
} from '../../types/gamification';

interface BossArenaModalProps {
  battle: BossBattleStart;
  previousLevel?: number;
  previousRankTier?: RankTier;
  onClose: () => void;
  onCompleted: (result: BossBattleSubmitResult) => void;
}

const CONFETTI_PIECES = [
  { id: 1, x: -130, y: -75, color: '#F59E0B', delay: 0 },
  { id: 2, x: -85, y: -95, color: '#10B981', delay: 0.05 },
  { id: 3, x: -35, y: -110, color: '#38BDF8', delay: 0.1 },
  { id: 4, x: 35, y: -108, color: '#A855F7', delay: 0.08 },
  { id: 5, x: 90, y: -92, color: '#F43F5E', delay: 0.04 },
  { id: 6, x: 135, y: -70, color: '#FBBF24', delay: 0.12 },
  { id: 7, x: -105, y: -45, color: '#34D399', delay: 0.14 },
  { id: 8, x: 110, y: -48, color: '#60A5FA', delay: 0.06 },
];

interface FloatingDamage {
  id: number;
  label: string;
  critical: boolean;
}

export function BossArenaModal({
  battle,
  previousLevel,
  previousRankTier,
  onClose,
  onCompleted,
}: BossArenaModalProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();

  // Combine standard questions + optional ambush question at the end
  const allQuestions: BossQuestionView[] = useMemo(() => {
    const list = [...battle.questions];
    if (battle.ambushTriggered && battle.ambushQuestion) {
      list.push(battle.ambushQuestion);
    }
    return list;
  }, [battle]);

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [ambushAnswer, setAmbushAnswer] = useState<string | null>(null);

  // Interactive visual combat telemetry (GAME skin)
  const [bossHp, setBossHp] = useState(battle.maxHp);
  const [bossShakeKey, setBossShakeKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const [playerHearts, setPlayerHearts] = useState(3);
  const [floatingDmg, setFloatingDmg] = useState<FloatingDamage[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BossBattleSubmitResult | null>(null);

  const currentQuestion = allQuestions[stepIndex];
  const isAmbushStep = Boolean(currentQuestion?.ambushCritical);
  const totalSteps = allQuestions.length;

  const selectedForCurrent = currentQuestion
    ? isAmbushStep
      ? ambushAnswer
      : answers[currentQuestion.id] ?? null
    : null;

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion || submitting || result) return;
    if (isAmbushStep) {
      setAmbushAnswer(optionId);
    } else {
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
    }
  };

  const triggerHitAnimation = (isCritical: boolean) => {
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    const baseHit = Math.max(15, Math.round(battle.maxHp / Math.max(1, battle.questions.length)));
    const dmg = isCritical ? baseHit * 2 : baseHit;
    setBossHp((prev) => Math.max(0, prev - dmg));
    setBossShakeKey((k) => k + 1);

    const id = Date.now() + Math.random();
    setFloatingDmg((prev) => [
      ...prev.slice(-3),
      { id, label: isCritical ? `-${dmg} CRIT x2!` : `-${dmg} HP`, critical: isCritical },
    ]);
    window.setTimeout(() => {
      setFloatingDmg((prev) => prev.filter((d) => d.id !== id));
    }, 950);
  };

  const handleNextOrSubmit = async () => {
    if (!currentQuestion || !selectedForCurrent) return;

    if (isGameSkin) {
      triggerHitAnimation(isAmbushStep);
    }

    if (stepIndex < totalSteps - 1) {
      setStepIndex((i) => i + 1);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const submitRes = await gamificationApi.submitBossBattle(battle.bossId, {
        answers,
        ambushQuestionId: battle.ambushTriggered && battle.ambushQuestion ? battle.ambushQuestion.id : null,
        ambushSelectedOptionId: ambushAnswer,
      });

      if (isGameSkin) {
        if (submitRes.victory) {
          setBossHp(0);
        } else {
          const missed = submitRes.totalQuestions - submitRes.correctCount;
          setPlayerHearts(Math.max(0, 3 - missed));
          setBossHp(Math.max(20, Math.round((battle.maxHp * (100 - submitRes.scorePercentage)) / 100)));
        }
      }

      setResult(submitRes);
      onCompleted(submitRes);
    } catch {
      setError(t('boss.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  const hpPct = Math.max(0, Math.min(100, Math.round((bossHp / Math.max(1, battle.maxHp)) * 100)));
  const leveledUp = Boolean(
    result?.victory &&
      previousLevel !== undefined &&
      result.profile &&
      result.profile.level > previousLevel
  );
  const rankedUp = Boolean(
    result?.victory &&
      previousRankTier !== undefined &&
      result.profile &&
      result.profile.rankTier !== previousRankTier
  );

  // =========================================================================
  // CLASSIC SKIN — Clean, Calm "Module Mastery Check (Test Out)"
  // =========================================================================
  if (!isGameSkin) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={battle.title}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      >
        <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0056D2]">
                {battle.bossType === 'FINAL_BOSS'
                  ? t('boss.classicFinalTitle')
                  : t('boss.classicModuleTitle')}
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900">{battle.title}</h2>
              <p className="text-xs text-slate-500">
                {t('boss.passThresholdInfo', { pct: battle.passThresholdPct })}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('boss.close')}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {result ? (
            <div className="mt-5 space-y-5">
              <div
                className={`rounded-xl border p-5 ${
                  result.victory
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-2 text-base font-bold">
                  {result.victory ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600" />
                  )}
                  <span>
                    {result.victory ? t('boss.classicPassedTitle') : t('boss.classicFailedTitle')}
                  </span>
                </div>
                <p className="mt-1.5 text-sm">
                  {t('boss.scoreSummary', {
                    correct: result.correctCount,
                    total: result.totalQuestions,
                    pct: result.scorePercentage,
                  })}
                </p>
                {result.victory && result.skippedLessonsCount > 0 && (
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    {t('boss.autoCompletedNotice', { count: result.skippedLessonsCount })}
                  </p>
                )}
                {result.victory && result.unlockedNextModuleTitle && (
                  <p className="mt-1 text-xs font-semibold text-[#0056D2]">
                    {t('boss.unlockedChapterNotice', { title: result.unlockedNextModuleTitle })}
                  </p>
                )}
                {result.xpAwarded > 0 && (
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    +{result.xpAwarded} XP
                    {result.fastTrackSkip && battle.fastTrackBonusXp > 0
                      ? ` (${t('boss.fastTrackBonusIncluded', { bonus: battle.fastTrackBonusXp })})`
                      : ''}
                    {' · '}+{result.coinsAwarded} {t('game.coins')}
                  </p>
                )}
                {leveledUp && result.profile && (
                  <p className="mt-1 text-xs font-bold text-[#0056D2]">
                    {t('boss.levelUpNotice', { from: previousLevel, to: result.profile.level })}
                  </p>
                )}
                {rankedUp && result.profile && (
                  <p className="mt-1 text-xs font-bold text-amber-700">
                    {t('boss.rankUpNotice', {
                      rank: t(`ranks.${result.profile.rankTier}`),
                    })}
                  </p>
                )}
                {result.victory && result.unlockedFinalBoss && (
                  <p className="mt-1 text-xs font-bold text-amber-700">
                    {t('boss.unlockedFinalBossNotice')}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                {result.feedback.map((fb, idx) => (
                  <div
                    key={fb.questionId}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      {fb.correct ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600" />
                      )}
                      <span>Q{idx + 1}</span>
                    </div>
                    {fb.explanation && <p className="mt-1 text-slate-600">{fb.explanation}</p>}
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <GameButton
                  type="button"
                  variant="nav"
                  data-testid="boss-victory-back-btn"
                  onClick={onClose}
                >
                  {t('boss.backToCourse')}
                </GameButton>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Clean progress bar */}
              <div>
                <div className="mb-1.5 flex justify-between text-xs font-medium text-slate-600">
                  <span>
                    {t('boss.questionCounter', { current: stepIndex + 1, total: totalSteps })}
                  </span>
                  {isAmbushStep && (
                    <span className="font-semibold text-amber-700">{t('boss.classicBonusQuestion')}</span>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    style={{ width: `${Math.round(((stepIndex + 1) / totalSteps) * 100)}%` }}
                    className="h-full bg-[#0056D2] transition-all"
                  />
                </div>
              </div>

              {currentQuestion && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-slate-900">{currentQuestion.prompt}</p>
                  <div className="space-y-2">
                    {currentQuestion.options.map((opt) => {
                      const chosen = selectedForCurrent === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectOption(opt.id)}
                          className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-xs font-medium transition ${
                            chosen
                              ? 'border-[#0056D2] bg-[#EFF6FF] text-[#0056D2]'
                              : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-bold uppercase">
                            {opt.id}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                <span className="text-xs text-slate-500">
                  {battle.remainingUncompletedLessons > 0
                    ? t('boss.classicSkipHint', { count: battle.remainingUncompletedLessons })
                    : t('boss.classicMasteryHint')}
                </span>
                <GameButton
                  type="button"
                  variant="nav"
                  disabled={!selectedForCurrent || submitting}
                  onClick={() => void handleNextOrSubmit()}
                >
                  {submitting
                    ? t('boss.submitting')
                    : stepIndex < totalSteps - 1
                      ? t('boss.nextQuestion')
                      : t('boss.finishCheck')}
                </GameButton>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // GAME SKIN — Interactive Boss Arena with HP Bar, Shake, Combo & Victory Chest
  // =========================================================================
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={battle.title}
      data-testid="boss-arena-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-4 border-amber-300 bg-[#FFFDF7] shadow-2xl"
      >
        {/* Top Animated Boss Card & HP Bar */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('boss.close')}
            className="absolute right-4 top-4 z-20 rounded-xl bg-white/10 p-1.5 text-white/80 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-wrap items-center gap-4">
            {/* Boss Avatar with Hit-Shake Animation */}
            <motion.div
              key={bossShakeKey}
              animate={
                bossShakeKey > 0
                  ? { x: [0, -10, 10, -7, 7, 0], rotate: [0, -5, 5, -2, 0] }
                  : { y: [0, -4, 0] }
              }
              transition={
                bossShakeKey > 0
                  ? { duration: 0.4 }
                  : { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }
              }
              className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/80 bg-gradient-to-br from-rose-500/40 via-purple-600/40 to-amber-500/30 text-4xl shadow-lg"
            >
              <span aria-hidden="true">{battle.avatarEmoji}</span>
              {battle.bossType === 'FINAL_BOSS' && (
                <Crown className="absolute -top-3 h-6 w-6 text-amber-300 drop-shadow" />
              )}
            </motion.div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/30 px-2.5 py-0.5 font-display text-[11px] font-bold text-rose-200">
                  <Swords className="h-3 w-3" />
                  {battle.bossType === 'FINAL_BOSS' ? t('boss.finalBossBadge') : t('boss.chapterBossBadge')}
                </span>
                {combo >= 2 && (
                  <motion.span
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-amber-950"
                  >
                    <Flame className="h-3 w-3" />
                    {t('boss.comboStreak', { count: combo })}
                  </motion.span>
                )}
              </div>

              <div>
                <h2 className="font-display text-xl font-bold leading-tight">{battle.title}</h2>
                {battle.subtitle && <p className="text-xs text-indigo-200">{battle.subtitle}</p>}
              </div>

              {/* Boss HP Bar */}
              <div className="relative">
                <div className="mb-1 flex justify-between text-[11px] font-bold text-rose-200">
                  <span>BOSS HP</span>
                  <span className="font-mono">
                    {bossHp} / {battle.maxHp}
                  </span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded-full border border-rose-300/40 bg-slate-950/80">
                  <motion.div
                    animate={{ width: `${hpPct}%` }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400"
                  />
                </div>

                {/* Floating Damage Numbers */}
                <AnimatePresence>
                  {floatingDmg.map((dmg) => (
                    <motion.span
                      key={dmg.id}
                      initial={{ opacity: 1, y: 0, scale: 0.9 }}
                      animate={{ opacity: 0, y: -36, scale: dmg.critical ? 1.35 : 1.1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.85 }}
                      className={`pointer-events-none absolute right-2 top-0 font-display text-sm font-extrabold drop-shadow ${
                        dmg.critical ? 'text-amber-300' : 'text-rose-300'
                      }`}
                    >
                      {dmg.label}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Player Shield / Hearts Bar */}
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-display font-bold text-sky-200">
              <Shield className="h-4 w-4 text-sky-300" />
              <span>{t('boss.playerShield')}</span>
              <div className="ml-1 flex items-center gap-1">
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`h-4 w-4 ${
                      h <= playerHearts ? 'fill-rose-400 text-rose-400' : 'text-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>
            <span className="font-mono text-[11px] font-bold text-amber-200">
              +{battle.xpReward} XP {battle.remainingUncompletedLessons > 0 ? `(+${battle.fastTrackBonusXp} Skip Bonus)` : ''}
            </span>
          </div>
        </div>

        {/* Body: Victory Chest Modal OR Active Question Combat */}
        <div className="p-6">
          {result ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-5"
            >
              {/* Victory Chest / Defeat Banner with Confetti Sparkles */}
              <div
                data-testid={result.victory ? 'boss-victory-modal' : 'boss-defeat-modal'}
                className={`relative overflow-hidden rounded-3xl border-2 p-6 text-center ${
                  result.victory
                    ? 'border-amber-300 bg-gradient-to-b from-amber-50 via-yellow-50 to-emerald-50'
                    : 'border-rose-300 bg-rose-50'
                }`}
              >
                {result.victory && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    {CONFETTI_PIECES.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
                        animate={{
                          opacity: [0, 1, 1, 0],
                          x: p.x,
                          y: p.y,
                          scale: [0.4, 1.2, 1],
                          rotate: [0, 160, 320],
                        }}
                        transition={{ duration: 1.4, delay: p.delay, ease: 'easeOut' }}
                        style={{ backgroundColor: p.color }}
                        className="absolute h-2.5 w-2.5 rounded-sm"
                      />
                    ))}
                  </div>
                )}

                <motion.div
                  initial={result.victory ? { scale: 0.6, rotate: -12 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 16 }}
                  className="relative z-10 mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-b-4 border-amber-600 bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-lg"
                >
                  {result.victory ? <Trophy className="h-8 w-8" /> : <Swords className="h-8 w-8" />}
                </motion.div>
                {result.victory && (
                  <span className="relative z-10 mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-0.5 font-display text-[11px] font-extrabold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t('boss.defeatedBadge')}
                  </span>
                )}
                <h3 className="relative z-10 font-display text-2xl font-bold text-slate-900">
                  {result.victory ? t('boss.victoryChestTitle') : t('boss.defeatTitle')}
                </h3>
                <p className="relative z-10 mt-1 text-sm font-semibold text-slate-700">
                  {t('boss.scoreSummary', {
                    correct: result.correctCount,
                    total: result.totalQuestions,
                    pct: result.scorePercentage,
                  })}
                </p>

                {/* Reward Pills */}
                {result.victory && (
                  <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {result.xpAwarded > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-100 px-3.5 py-1 font-display text-xs font-bold text-amber-900">
                        <Sparkles className="h-4 w-4 text-amber-600" />
                        +{result.xpAwarded} XP
                        {result.fastTrackSkip && battle.fastTrackBonusXp > 0 && (
                          <span className="text-[10px] text-amber-700">
                            ({t('boss.fastTrackBonusIncluded', { bonus: battle.fastTrackBonusXp })})
                          </span>
                        )}
                      </span>
                    )}
                    {result.coinsAwarded > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-yellow-300 bg-yellow-100 px-3.5 py-1 font-display text-xs font-bold text-yellow-900">
                        <Coins className="h-4 w-4 text-yellow-600" />
                        +{result.coinsAwarded} {t('game.coins')}
                      </span>
                    )}
                    {leveledUp && result.profile && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-sky-300 bg-sky-100 px-3.5 py-1 font-display text-xs font-extrabold text-sky-900">
                        <Crown className="h-4 w-4 text-sky-600" />
                        {t('boss.levelUpNotice', { from: previousLevel, to: result.profile.level })}
                      </span>
                    )}
                    {rankedUp && result.profile && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-indigo-300 bg-indigo-100 px-3.5 py-1 font-display text-xs font-extrabold text-indigo-900">
                        <Award className="h-4 w-4 text-indigo-600" />
                        {t('boss.rankUpNotice', { rank: t(`ranks.${result.profile.rankTier}`) })}
                      </span>
                    )}
                    {result.ambushCorrect && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-purple-300 bg-purple-100 px-3.5 py-1 font-display text-xs font-bold text-purple-900">
                        <Zap className="h-4 w-4 text-purple-600" />
                        {t('boss.criticalHitBadge')}
                      </span>
                    )}
                  </div>
                )}

                {/* Fast-Track Auto-Completed Badge */}
                {result.victory && result.skippedLessonsCount > 0 && (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-100 px-4 py-2 text-xs font-bold text-emerald-900">
                    <Award className="h-4 w-4 text-emerald-600" />
                    <span>{t('boss.autoCompletedNotice', { count: result.skippedLessonsCount })}</span>
                  </div>
                )}

                {/* Newly Unlocked Chapter / Final Boss Citadel */}
                {result.victory && result.unlockedNextModuleTitle && (
                  <div className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-indigo-700">
                    <Unlock className="h-4 w-4" />
                    <span>{t('boss.unlockedChapterNotice', { title: result.unlockedNextModuleTitle })}</span>
                  </div>
                )}
                {result.victory && result.unlockedFinalBoss && (
                  <div className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-amber-700">
                    <Crown className="h-4 w-4" />
                    <span>{t('boss.unlockedFinalBossNotice')}</span>
                  </div>
                )}
              </div>

              {/* Battle Recap Feedback */}
              <div className="space-y-2">
                {result.feedback.map((fb, idx) => (
                  <div
                    key={fb.questionId}
                    className={`rounded-2xl border p-3 text-xs ${
                      fb.correct ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                      {fb.correct ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      <span>
                        {t('boss.attackLabel', { num: idx + 1 })} —{' '}
                        {fb.correct ? t('boss.hitLabel') : t('boss.missLabel')}
                      </span>
                    </div>
                    {fb.explanation && <p className="mt-1 text-slate-700">{fb.explanation}</p>}
                  </div>
                ))}
              </div>

              <div className="flex justify-center">
                <GameButton
                  type="button"
                  variant="play"
                  size="lg"
                  data-testid="boss-victory-back-btn"
                  onClick={onClose}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t('boss.returnToMap')}</span>
                </GameButton>
              </div>
            </motion.div>
          ) : (
            <div className="space-y-4">
              {/* Glowing Critical Hit / Ambush Question Banner */}
              {isAmbushStep && (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-100 via-yellow-100 to-orange-100 px-4 py-3 text-amber-950 shadow-md"
                >
                  <Zap className="h-6 w-6 shrink-0 animate-bounce text-amber-600" />
                  <div>
                    <p className="font-display text-sm font-extrabold">{t('boss.ambushBannerTitle')}</p>
                    <p className="text-xs font-semibold text-amber-900">{t('boss.ambushBannerDesc')}</p>
                  </div>
                </motion.div>
              )}

              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>{t('boss.questionCounter', { current: stepIndex + 1, total: totalSteps })}</span>
                <span>{t('boss.passThresholdInfo', { pct: battle.passThresholdPct })}</span>
              </div>

              {currentQuestion && (
                <div className="space-y-3">
                  <p className="font-display text-base font-bold text-slate-900">
                    {currentQuestion.prompt}
                  </p>
                  <div className="grid gap-2.5">
                    {currentQuestion.options.map((opt) => {
                      const chosen = selectedForCurrent === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectOption(opt.id)}
                          className={`flex w-full items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-left text-sm font-bold transition active:translate-y-0.5 ${
                            chosen
                              ? isAmbushStep
                                ? 'border-amber-500 bg-amber-50 text-amber-950'
                                : 'border-emerald-500 bg-emerald-50 text-emerald-950'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/50'
                          }`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-display text-xs font-extrabold uppercase text-slate-700">
                            {opt.id}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-semibold text-slate-500">
                  {battle.remainingUncompletedLessons > 0
                    ? t('boss.fastTrackHint', { count: battle.remainingUncompletedLessons })
                    : t('boss.challengeReadyHint')}
                </span>
                <GameButton
                  type="button"
                  variant={isAmbushStep ? 'reward' : 'play'}
                  size="md"
                  disabled={!selectedForCurrent || submitting}
                  onClick={() => void handleNextOrSubmit()}
                >
                  <Swords className="h-4 w-4" />
                  <span>
                    {submitting
                      ? t('boss.submitting')
                      : stepIndex < totalSteps - 1
                        ? t('boss.strikeNext')
                        : t('boss.finalStrike')}
                  </span>
                </GameButton>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
