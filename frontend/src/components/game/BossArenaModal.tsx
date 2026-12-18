import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { BattleStage, type BattleFx, type PotionState } from './BattleStage';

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

const HERO_MAX_HP = 100;
const POTION_HEAL_AMOUNT = 35;
const HITS_TO_DEFEAT = 5;
const WRONG_FOR_POTION = 2;
const NORMAL_PLAYER_DAMAGE = 25;
const AMBUSH_PLAYER_DAMAGE = 30;
const STRIKE_PAUSE_MS_GAME = 1050;
const STRIKE_PAUSE_MS_CLASSIC = 520;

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
  const [answerHistory, setAnswerHistory] = useState<
    Array<{ questionId: string; optionId: string; ambush: boolean }>
  >([]);

  // Live RPG combat telemetry (real-time per-answer HP & 2-wrong-answers Heal Potion)
  const [heroHp, setHeroHp] = useState(HERO_MAX_HP);
  const [bossHp, setBossHp] = useState(battle.maxHp);
  const [combo, setCombo] = useState(0);
  const [wrongSincePotion, setWrongSincePotion] = useState(0);
  const [battleFx, setBattleFx] = useState<BattleFx | null>(null);
  const [striking, setStriking] = useState(false);

  const potionReady = wrongSincePotion >= WRONG_FOR_POTION;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BossBattleSubmitResult | null>(null);

  const fxSeqRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    };
  }, []);

  const currentQuestion = allQuestions[stepIndex];
  const isAmbushStep = Boolean(currentQuestion?.ambushCritical);
  const totalSteps = allQuestions.length;

  const selectedForCurrent = currentQuestion
    ? isAmbushStep
      ? ambushAnswer
      : answers[currentQuestion.id] ?? null
    : null;

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion || submitting || striking || result) return;
    if (isAmbushStep) {
      setAmbushAnswer(optionId);
    } else {
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
    }
  };

  const handleNextOrSubmit = async () => {
    if (!currentQuestion || !selectedForCurrent || submitting || striking) return;

    setStriking(true);
    setError(null);

    const hitsRequired = Math.min(HITS_TO_DEFEAT, Math.max(1, battle.questions.length));
    const baseHit = Math.max(15, Math.ceil(battle.maxHp / hitsRequired));
    const currentPotionReady = potionReady;

    // Live strike evaluation directly against the backend — never fakes a hit on wrong answers
    let strike: { correct: boolean; bossDamage: number; playerDamage: number; healAmount: number };
    try {
      const checkRes = await gamificationApi.checkBossStrike(battle.bossId, {
        questionId: currentQuestion.id,
        optionId: selectedForCurrent,
        ambush: isAmbushStep,
        potionReady: currentPotionReady,
      });
      strike = {
        correct: Boolean(checkRes.correct),
        bossDamage: Math.max(0, checkRes.bossDamage ?? 0),
        playerDamage: Math.max(0, checkRes.playerDamage ?? 0),
        healAmount: Math.max(0, checkRes.healAmount ?? 0),
      };
    } catch {
      if (!unmountedRef.current) {
        setError(t('boss.submitError'));
        setStriking(false);
      }
      return;
    }

    if (unmountedRef.current) return;

    const nextHistory = [
      ...answerHistory,
      { questionId: currentQuestion.id, optionId: selectedForCurrent, ambush: isAmbushStep },
    ];
    setAnswerHistory(nextHistory);

    let nextHeroHp = heroHp;
    let nextBossHp = bossHp;

    if (strike.correct) {
      if (currentPotionReady) {
        // Heal Potion earned after 2 wrong answers: heals Hero, deals 0 damage to Boss!
        const heal = strike.healAmount > 0 ? strike.healAmount : POTION_HEAL_AMOUNT;
        nextHeroHp = Math.min(HERO_MAX_HP, heroHp + heal);
        setHeroHp(nextHeroHp);
        setWrongSincePotion(0);
        setCombo((c) => c + 1);

        fxSeqRef.current += 1;
        setBattleFx({
          id: fxSeqRef.current,
          type: 'potion',
          heal,
        });
      } else {
        // Direct strike on Boss!
        const dmg = strike.bossDamage > 0 ? strike.bossDamage : isAmbushStep ? baseHit * 2 : baseHit;
        nextBossHp = Math.max(0, bossHp - dmg);
        setBossHp(nextBossHp);
        setCombo((c) => c + 1);

        fxSeqRef.current += 1;
        setBattleFx({
          id: fxSeqRef.current,
          type: 'heroStrike',
          damage: dmg,
          critical: isAmbushStep,
        });
      }
    } else {
      // Wrong answer: Boss immediately counterattacks and damages Hero in real time!
      setCombo(0);
      const pDmg =
        strike.playerDamage > 0
          ? strike.playerDamage
          : isAmbushStep
            ? AMBUSH_PLAYER_DAMAGE
            : NORMAL_PLAYER_DAMAGE;
      nextHeroHp = Math.max(0, heroHp - pDmg);
      setHeroHp(nextHeroHp);
      setWrongSincePotion((w) => w + 1);

      fxSeqRef.current += 1;
      setBattleFx({
        id: fxSeqRef.current,
        type: 'bossStrike',
        damage: pDmg,
      });
    }

    // Pause briefly so the learner sees the full strike/heal/counterattack animation & HP bar update
    await new Promise<void>((resolve) => {
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        resolve();
      }, isGameSkin ? STRIKE_PAUSE_MS_GAME : STRIKE_PAUSE_MS_CLASSIC);
    });

    if (unmountedRef.current) return;

    const battleOverInRealtime = nextBossHp <= 0 || nextHeroHp <= 0 || stepIndex >= totalSteps - 1;
    if (!battleOverInRealtime) {
      setStepIndex((i) => i + 1);
      setStriking(false);
      return;
    }

    setSubmitting(true);
    try {
      const nextAnswers = isAmbushStep
        ? answers
        : { ...answers, [currentQuestion.id]: selectedForCurrent };
      const submitRes = await gamificationApi.submitBossBattle(battle.bossId, {
        answers: nextAnswers,
        ambushQuestionId: battle.ambushTriggered && battle.ambushQuestion ? battle.ambushQuestion.id : null,
        ambushSelectedOptionId: isAmbushStep ? selectedForCurrent : ambushAnswer,
        answerHistory: nextHistory,
      });

      if (unmountedRef.current) return;

      if (isGameSkin) {
        if (submitRes.victory) {
          setBossHp(0);
        } else if (nextHeroHp <= 0) {
          setHeroHp(0);
        }
      }

      setResult(submitRes);
      onCompleted(submitRes);
    } catch {
      if (!unmountedRef.current) {
        setError(t('boss.submitError'));
      }
    } finally {
      if (!unmountedRef.current) {
        setSubmitting(false);
        setStriking(false);
      }
    }
  };

  const battleOutcome = result ? (result.victory ? 'victory' : 'defeat') : null;
  const potionState: PotionState = potionReady && !result ? 'ready' : 'hidden';
  const busy = submitting || striking;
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
              {/* Clean animated progress & feedback bar */}
              <BattleStage
                battle={battle}
                isGameSkin={false}
                heroHp={heroHp}
                heroMaxHp={HERO_MAX_HP}
                bossHp={bossHp}
                combo={combo}
                fx={battleFx}
                outcome={battleOutcome}
                stepIndex={stepIndex}
                totalSteps={totalSteps}
                isAmbushStep={isAmbushStep}
              />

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
                  disabled={!selectedForCurrent || busy}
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
        {/* Top Animated RPG Battle Arena */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-4 text-white">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/30 px-2.5 py-0.5 font-display text-[11px] font-bold text-rose-200">
                  <Swords className="h-3 w-3" />
                  {battle.bossType === 'FINAL_BOSS' ? t('boss.finalBossBadge') : t('boss.chapterBossBadge')}
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-200">
                  +{battle.xpReward} XP
                  {battle.remainingUncompletedLessons > 0 ? ` (+${battle.fastTrackBonusXp} Skip Bonus)` : ''}
                </span>
              </div>
              <h2 className="mt-1 truncate font-display text-lg font-bold leading-tight">{battle.title}</h2>
              {battle.subtitle && <p className="truncate text-xs text-indigo-200">{battle.subtitle}</p>}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('boss.close')}
              className="shrink-0 rounded-xl bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <BattleStage
            battle={battle}
            isGameSkin
            heroHp={heroHp}
            heroMaxHp={HERO_MAX_HP}
            bossHp={bossHp}
            combo={combo}
            fx={battleFx}
            outcome={battleOutcome}
            stepIndex={stepIndex}
            totalSteps={totalSteps}
            isAmbushStep={isAmbushStep}
            potionState={potionState}
            potionHeal={POTION_HEAL_AMOUNT}
          />
        </div>

        {/* Body: Victory Chest Modal OR Active Question Combat */}
        <div className="p-5">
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
                {potionReady ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    🧪 {t('boss.potionNextAnswerHint', 'Right answer = Heal +35 HP')}
                  </span>
                ) : (
                  <span />
                )}
                <GameButton
                  type="button"
                  variant={potionReady ? 'play' : isAmbushStep ? 'reward' : 'play'}
                  size="md"
                  disabled={!selectedForCurrent || busy}
                  onClick={() => void handleNextOrSubmit()}
                >
                  <Swords className="h-4 w-4" />
                  <span>
                    {submitting
                      ? t('boss.submitting')
                      : striking
                        ? t('boss.striking', 'Striking...')
                        : potionReady
                          ? t('boss.healAction', 'Answer & Heal')
                          : t('boss.strikeNext')}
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
