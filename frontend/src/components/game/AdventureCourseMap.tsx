import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Crown,
  FastForward,
  Flame,
  Lightbulb,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatedBackdrop } from '../ui/AnimatedBackdrop';
import { GameButton } from '../ui/GameButton';
import { GameCard } from '../ui/GameCard';
import { BossCharacter } from './BossCharacter';
import { useThemeMode } from '../../context/ThemeModeContext';
import type {
  AdventureChapterNode,
  AdventureLessonNode,
  BossSummaryNode,
  CourseAdventureMap,
} from '../../types/gamification';

interface AdventureCourseMapProps {
  adventureMap: CourseAdventureMap;
  newlyUnlockedModuleId: string | null;
  onCompleteLesson: (lesson: AdventureLessonNode) => Promise<void>;
  onSaveVideoResume: (lesson: AdventureLessonNode) => Promise<void>;
  onChallengeBoss: (boss: BossSummaryNode) => Promise<void>;
}

const ZONE_THEMES = [
  {
    header: 'from-indigo-500 via-blue-600 to-sky-600',
    zoneBg: 'from-indigo-50/90 via-sky-50/70 to-blue-50/80',
    border: 'border-indigo-300',
    trail: '#4F46E5',
    nodeBg: 'from-indigo-500 to-blue-600',
    badge: 'bg-indigo-100 text-indigo-900',
  },
  {
    header: 'from-sky-500 via-cyan-600 to-blue-600',
    zoneBg: 'from-sky-50/90 via-cyan-50/60 to-blue-50/80',
    border: 'border-sky-300',
    trail: '#0284C7',
    nodeBg: 'from-sky-500 to-blue-600',
    badge: 'bg-sky-100 text-sky-900',
  },
  {
    header: 'from-violet-500 via-purple-500 to-fuchsia-600',
    zoneBg: 'from-violet-50/90 via-purple-50/60 to-fuchsia-50/70',
    border: 'border-violet-300',
    trail: '#7C3AED',
    nodeBg: 'from-violet-500 to-purple-600',
    badge: 'bg-violet-100 text-violet-900',
  },
  {
    header: 'from-amber-500 via-orange-500 to-rose-500',
    zoneBg: 'from-amber-50/90 via-orange-50/60 to-rose-50/70',
    border: 'border-amber-300',
    trail: '#D97706',
    nodeBg: 'from-amber-500 to-orange-600',
    badge: 'bg-amber-100 text-amber-900',
  },
  {
    header: 'from-rose-500 via-red-500 to-orange-600',
    zoneBg: 'from-rose-50/90 via-red-50/60 to-amber-50/70',
    border: 'border-rose-300',
    trail: '#E11D48',
    nodeBg: 'from-rose-500 to-red-600',
    badge: 'bg-rose-100 text-rose-900',
  },
];

// Horizontal percentage offsets creating a winding S-curve stepping-stone trail
const WINDING_OFFSETS = ['16%', '46%', '74%', '50%', '22%', '48%'];

export function AdventureCourseMap({
  adventureMap,
  newlyUnlockedModuleId,
  onCompleteLesson,
  onSaveVideoResume,
  onChallengeBoss,
}: AdventureCourseMapProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();

  const [selectedLesson, setSelectedLesson] = useState<AdventureLessonNode | null>(null);
  const [busyLessonId, setBusyLessonId] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    adventureMap.chapters.forEach((ch, idx) => {
      init[ch.moduleId] = ch.unlocked || idx === 0;
    });
    return init;
  });

  const handleComplete = async (lesson: AdventureLessonNode) => {
    setBusyLessonId(lesson.id);
    try {
      await onCompleteLesson(lesson);
      setSelectedLesson(null);
    } finally {
      setBusyLessonId(null);
    }
  };

  const handleSaveVideo = async (lesson: AdventureLessonNode) => {
    setBusyLessonId(lesson.id);
    try {
      await onSaveVideoResume(lesson);
    } finally {
      setBusyLessonId(null);
    }
  };

  // =========================================================================
  // CLASSIC SKIN — Clean, Calm Professional Syllabus Accordion + Mastery Check
  // =========================================================================
  if (!isGameSkin) {
    return (
      <section data-testid="classic-syllabus-view" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">{t('courseDetail.modulesTitle')}</h2>
          <span className="text-xs text-slate-500">
            {t('adventure.chaptersClearedSummary', {
              done: adventureMap.defeatedChapterBosses,
              total: adventureMap.totalChapters,
            })}
          </span>
        </div>

        <div className="space-y-3">
          {adventureMap.chapters.map((chapter) => {
            const expanded = expandedModules[chapter.moduleId] ?? chapter.unlocked;
            const toggle = () =>
              setExpandedModules((prev) => ({ ...prev, [chapter.moduleId]: !expanded }));

            return (
              <GameCard key={chapter.moduleId} className="overflow-hidden">
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${
                    chapter.unlocked ? 'bg-white' : 'bg-slate-50 opacity-75'
                  }`}
                >
                  <button
                    type="button"
                    onClick={toggle}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{chapter.title}</h3>
                        {chapter.bossDefeated ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {t('adventure.classicMastered')}
                          </span>
                        ) : !chapter.unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            <Lock className="h-3 w-3" />
                            {t('adventure.lockedChapterBadge')}
                          </span>
                        ) : null}
                      </div>
                      {chapter.description && (
                        <p className="mt-0.5 text-xs text-slate-500">{chapter.description}</p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-slate-500">
                      {chapter.completedLessonsCount}/{chapter.totalLessonsCount}
                    </span>
                    {chapter.chapterBoss && (
                      <GameButton
                        type="button"
                        variant={chapter.bossDefeated ? 'ghost' : 'nav'}
                        size="sm"
                        disabled={!chapter.unlocked}
                        data-testid={`classic-mastery-btn-${chapter.orderIndex}`}
                        onClick={() => void onChallengeBoss(chapter.chapterBoss!)}
                      >
                        {chapter.bossDefeated
                          ? t('adventure.classicRetakeMastery')
                          : t('adventure.classicTestOutButton')}
                      </GameButton>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
                    {!chapter.unlocked ? (
                      <p className="text-xs font-medium text-slate-600">
                        {t('adventure.classicLockedNotice')}
                      </p>
                    ) : (
                      chapter.lessons.map((lesson, idx) => {
                        const done = lesson.status === 'COMPLETED';
                        const skipped = lesson.completionSource === 'COMPLETED_BY_BOSS_SKIP';
                        return (
                          <div
                            key={lesson.id}
                            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
                              done
                                ? 'border-emerald-300 bg-emerald-50/80'
                                : 'border-[#E2E8F0] bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <Play className="h-4 w-4 shrink-0 text-[#0056D2]" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {idx + 1}. {lesson.title}
                                  </span>
                                  {skipped && (
                                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0056D2]">
                                      {t('adventure.testedOutBadge')}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-slate-500">
                                  {lesson.lessonType} · {lesson.estimatedMinutes} min
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <GameButton
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedLesson(lesson)}
                              >
                                {t('adventure.openLessonButton')}
                              </GameButton>
                              {!done && (
                                <GameButton
                                  type="button"
                                  variant="nav"
                                  size="sm"
                                  disabled={busyLessonId === lesson.id}
                                  onClick={() => void handleComplete(lesson)}
                                >
                                  {t('courseDetail.completeLessonButton')}
                                </GameButton>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </GameCard>
            );
          })}
        </div>

        {/* Classic Final Mastery Check */}
        {adventureMap.finalBoss && (
          <GameCard className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0056D2]">
                {t('boss.classicFinalTitle')}
              </p>
              <h3 className="text-base font-bold text-slate-900">{adventureMap.finalBoss.title}</h3>
              <p className="text-xs text-slate-500">
                {adventureMap.finalBoss.unlocked
                  ? t('adventure.classicFinalReady')
                  : t('adventure.classicFinalLocked')}
              </p>
            </div>
            <GameButton
              type="button"
              variant="nav"
              disabled={!adventureMap.finalBoss.unlocked}
              onClick={() => void onChallengeBoss(adventureMap.finalBoss!)}
            >
              {adventureMap.finalBoss.defeated
                ? t('adventure.classicRetakeMastery')
                : t('adventure.classicFinalButton')}
            </GameButton>
          </GameCard>
        )}

        {selectedLesson && (
          <LessonScrollModal
            lesson={selectedLesson}
            isGameSkin={false}
            busy={busyLessonId === selectedLesson.id}
            onClose={() => setSelectedLesson(null)}
            onComplete={() => void handleComplete(selectedLesson)}
            onSaveVideo={() => void handleSaveVideo(selectedLesson)}
          />
        )}
      </section>
    );
  }

  // =========================================================================
  // GAME SKIN — Scrolling Winding Adventure Course Map + Chapter Boss Zones
  // =========================================================================
  return (
    <section data-testid="adventure-course-map" className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-slate-900">
          {t('adventure.mapHeading')}
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-100 px-3.5 py-1 font-display text-xs font-bold text-amber-950">
          <Trophy className="h-4 w-4 text-amber-600" />
          {t('adventure.bossesDefeatedCount', {
            done: adventureMap.defeatedChapterBosses,
            total: adventureMap.totalChapters,
          })}
        </span>
      </div>

      {/* Themed Chapter Zones along the Winding Adventure Trail */}
      <div className="space-y-8">
        {adventureMap.chapters.map((chapter: AdventureChapterNode, chIdx: number) => {
          const theme = ZONE_THEMES[chIdx % ZONE_THEMES.length];
          const justUnlocked = newlyUnlockedModuleId === chapter.moduleId;
          const boss = chapter.chapterBoss;

          return (
            <motion.div
              key={chapter.moduleId}
              initial={justUnlocked ? { scale: 0.96, opacity: 0.5 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              data-testid={`adventure-chapter-${chapter.orderIndex}`}
              className={`relative overflow-hidden rounded-3xl border-2 bg-gradient-to-b shadow-lg ${
                chapter.unlocked
                  ? `${theme.border} ${theme.zoneBg}`
                  : 'border-slate-300 from-slate-100 to-slate-200/90 opacity-80'
              }`}
            >
              {/* Chain-Breaking Unlock Celebration Banner */}
              <AnimatePresence>
                {justUnlocked && (
                  <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center gap-2 bg-emerald-500 px-4 py-2 font-display text-xs font-bold text-white"
                  >
                    <Unlock className="h-4 w-4" />
                    <span>{t('adventure.chainsBrokenBanner')}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Zone Header Banner */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r p-5 text-white ${
                  chapter.unlocked ? theme.header : 'from-slate-600 via-slate-700 to-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-xl bg-white/20 px-2.5 py-0.5 font-display text-xs font-bold backdrop-blur">
                      {t('adventure.zoneLabel', { num: chapter.orderIndex })}
                    </span>
                    {chapter.bossDefeated ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-amber-950">
                        <Crown className="h-3.5 w-3.5" />
                        {t('adventure.chapterConquered')}
                      </span>
                    ) : !chapter.unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/50 px-2.5 py-0.5 font-display text-[11px] font-bold text-slate-200">
                        <Lock className="h-3 w-3" />
                        {t('adventure.lockedChapterBadge')}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="font-display text-lg font-bold">{chapter.title}</h3>
                </div>

                {/* Direct Challenge / Fast-Track Skip Ahead Action */}
                {boss && chapter.unlocked && (
                  <GameButton
                    type="button"
                    variant={chapter.bossDefeated ? 'nav' : 'reward'}
                    size="sm"
                    data-testid={`challenge-boss-btn-${chapter.orderIndex}`}
                    onClick={() => void onChallengeBoss(boss)}
                  >
                    <Swords className="h-4 w-4" />
                    <span>
                      {chapter.bossDefeated
                        ? t('adventure.rematchBossButton')
                        : boss.remainingUncompletedLessons > 0
                          ? t('adventure.challengeBossSkipAhead')
                          : t('adventure.challengeBossNow')}
                    </span>
                  </GameButton>
                )}
              </div>

              {/* Winding Stepping-Stone Trail */}
              <div className="relative overflow-hidden px-4 py-7 sm:px-8">
                {chapter.unlocked && <AnimatedBackdrop variant="map" accent="game" />}
                {!chapter.unlocked ? (
                  /* Dimmed Chains & Padlock Overlay for Locked Chapters */
                  <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-400 bg-slate-300/80 text-slate-700 shadow-inner">
                      <Lock className="h-8 w-8" />
                    </div>
                    <p className="max-w-md font-display text-sm font-bold text-slate-700">
                      {t('adventure.lockedChapterMessage', { prev: chapter.orderIndex - 1 })}
                    </p>
                  </div>
                ) : (
                  <div className="relative mx-auto max-w-2xl space-y-5">
                    {/* Decorative Dashed SVG Winding Path Spine */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 400 500"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                    >
                      <path
                        d="M 100 35 C 240 90, 310 150, 290 215 C 260 285, 110 315, 130 390 C 145 440, 200 465, 200 495"
                        fill="none"
                        stroke={theme.trail}
                        strokeWidth="6"
                        strokeDasharray="12 10"
                        strokeLinecap="round"
                        className="ef-dash-flow"
                      />
                    </svg>

                    {/* 5+ Stepping-Stone Lesson Nodes */}
                    {chapter.lessons.map((lesson, idx) => {
                      const done = lesson.status === 'COMPLETED';
                      const skipped = lesson.completionSource === 'COMPLETED_BY_BOSS_SKIP';
                      const leftOffset = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];

                      return (
                        <div
                          key={lesson.id}
                          className="relative z-10 flex items-center"
                          style={{ paddingLeft: `min(${leftOffset}, 36%)` }}
                        >
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setSelectedLesson(lesson)}
                            className={`group flex w-full max-w-md items-center gap-3.5 rounded-2xl border-2 border-b-4 p-3.5 text-left shadow-md transition ${
                              done
                                ? 'border-emerald-500 bg-emerald-50/95 hover:border-emerald-600'
                                : 'border-slate-300 bg-white/95 hover:border-sky-400'
                            }`}
                          >
                            <div
                              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 font-display text-sm font-extrabold text-white shadow ${
                                done
                                  ? 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-emerald-600'
                                  : 'border-slate-800 bg-gradient-to-br from-slate-600 to-indigo-700'
                              }`}
                            >
                              {done ? <CheckCircle2 className="h-6 w-6" /> : idx + 1}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-display text-sm font-bold text-slate-900">
                                  {lesson.title}
                                </span>
                                {skipped && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                    <FastForward className="h-3 w-3" />
                                    {t('adventure.fastTrackedBadge')}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                                <span>{lesson.lessonType}</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Clock className="h-3 w-3" />
                                  {lesson.estimatedMinutes} min
                                </span>
                                {!done && adventureMap.gamificationEnabled && (
                                  <span className="text-amber-600">+50 XP</span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`rounded-xl px-2.5 py-1 font-display text-[11px] font-bold ${
                                done
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-sky-100 text-sky-900 group-hover:bg-amber-200 group-hover:text-amber-950'
                              }`}
                            >
                              {done ? t('courseDetail.completedBadge') : t('adventure.playStep')}
                            </span>
                          </motion.button>
                        </div>
                      );
                    })}

                    {/* Armored Chapter Boss Arena Node */}
                    {boss && (
                      <div className="relative z-10 pt-3">
                        <div
                          className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 p-5 shadow-xl ${
                            boss.defeated
                              ? 'border-emerald-400 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white'
                              : 'border-amber-400 bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white'
                          }`}
                        >
                          <div className="flex items-center gap-4">
                            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/80 bg-slate-950/60 p-1.5 shadow-inner">
                              <BossCharacter
                                themeKey={boss.themeKey}
                                avatarEmoji={boss.avatarEmoji}
                                isFinal={false}
                              />
                              {boss.defeated ? (
                                <CheckCircle2 className="absolute -bottom-2 -right-2 h-6 w-6 rounded-full bg-emerald-500 text-white" />
                              ) : (
                                <Shield className="absolute -bottom-2 -right-2 h-6 w-6 rounded-full bg-amber-500 p-1 text-amber-950" />
                              )}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold text-amber-300">
                                  <Flame className="h-3 w-3" />
                                  {t('boss.chapterBossBadge')}
                                </span>
                                {boss.bestScorePct !== null && (
                                  <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px] font-bold">
                                    Best: {boss.bestScorePct}%
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1 font-display text-base font-bold">{boss.title}</h4>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-amber-200">
                                  +{boss.xpReward + (boss.remainingUncompletedLessons > 0 && !boss.defeated ? boss.fastTrackBonusXp : 0)} XP
                                </span>
                                {boss.remainingUncompletedLessons > 0 && !boss.defeated && (
                                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-emerald-200">
                                    ⚡ Skip {boss.remainingUncompletedLessons}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <GameButton
                            type="button"
                            variant={boss.defeated ? 'nav' : 'reward'}
                            size="md"
                            onClick={() => void onChallengeBoss(boss)}
                          >
                            <Swords className="h-4 w-4" />
                            <span>
                              {boss.defeated
                                ? t('adventure.rematchBossButton')
                                : t('adventure.enterBossArena')}
                            </span>
                          </GameButton>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {/* Final Boss Citadel */}
        {adventureMap.finalBoss && (
          <div
            data-testid="final-boss-citadel"
            className={`relative overflow-hidden rounded-3xl border-4 p-6 shadow-2xl ${
              adventureMap.finalBoss.unlocked
                ? 'border-amber-400 bg-gradient-to-br from-amber-950 via-purple-950 to-slate-950 text-white'
                : 'border-slate-400 bg-slate-800/90 text-slate-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border-2 border-amber-300 bg-slate-950/60 p-1.5 shadow-lg">
                  {adventureMap.finalBoss.unlocked ? (
                    <BossCharacter
                      themeKey={adventureMap.finalBoss.themeKey}
                      avatarEmoji={adventureMap.finalBoss.avatarEmoji}
                      isFinal
                    />
                  ) : (
                    <Lock className="h-9 w-9 text-slate-400" />
                  )}
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-3 py-0.5 font-display text-xs font-extrabold text-amber-300">
                    <Crown className="h-3.5 w-3.5" />
                    {t('adventure.finalCitadelBadge')}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-bold">
                    {adventureMap.finalBoss.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    {adventureMap.finalBoss.unlocked
                      ? adventureMap.finalBoss.subtitle
                      : t('adventure.finalCitadelLocked', {
                          done: adventureMap.defeatedChapterBosses,
                          total: adventureMap.totalChapters,
                        })}
                  </p>
                </div>
              </div>

              <GameButton
                type="button"
                variant="reward"
                size="lg"
                disabled={!adventureMap.finalBoss.unlocked}
                onClick={() => void onChallengeBoss(adventureMap.finalBoss!)}
              >
                <Swords className="h-4 w-4" />
                <span>
                  {adventureMap.finalBoss.defeated
                    ? t('adventure.rematchBossButton')
                    : t('adventure.challengeFinalBoss')}
                </span>
              </GameButton>
            </div>
          </div>
        )}
      </div>

      {/* Framed Lesson Scroll Modal when clicking a Stepping-Stone Node */}
      {selectedLesson && (
        <LessonScrollModal
          lesson={selectedLesson}
          isGameSkin={true}
          busy={busyLessonId === selectedLesson.id}
          onClose={() => setSelectedLesson(null)}
          onComplete={() => void handleComplete(selectedLesson)}
          onSaveVideo={() => void handleSaveVideo(selectedLesson)}
        />
      )}
    </section>
  );
}

function LessonScrollModal({
  lesson,
  isGameSkin,
  busy,
  onClose,
  onComplete,
  onSaveVideo,
}: {
  lesson: AdventureLessonNode;
  isGameSkin: boolean;
  busy: boolean;
  onClose: () => void;
  onComplete: () => void;
  onSaveVideo: () => void;
}) {
  const { t } = useTranslation();
  const done = lesson.status === 'COMPLETED';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lesson.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
    >
      <div
        className={
          isGameSkin
            ? 'max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-4 border-amber-300 bg-[#FFFDF8] p-6 shadow-2xl space-y-4'
            : 'max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4'
        }
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0056D2]">
              {lesson.lessonType} · {lesson.estimatedMinutes} min
            </span>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">{lesson.title}</h3>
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

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
          {lesson.contentMarkdown}
        </div>

        {lesson.keyTakeaways.length > 0 && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-sky-900">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>{t('courseDetail.keyTakeawaysTitle')}</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
              {lesson.keyTakeaways.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          {lesson.videoDurationSeconds > 0 && (
            <GameButton type="button" variant="ghost" size="sm" disabled={busy} onClick={onSaveVideo}>
              {t('courseDetail.saveProgressButton')}
            </GameButton>
          )}
          <GameButton type="button" variant="play" size="sm" disabled={busy} onClick={onComplete}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {done
                ? t('courseDetail.completedBadge')
                : isGameSkin
                  ? t('courseDetail.completeStageXpButton')
                  : t('courseDetail.completeLessonButton')}
            </span>
          </GameButton>
        </div>
      </div>
    </div>
  );
}
