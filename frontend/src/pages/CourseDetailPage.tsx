import { ArrowLeft, GitBranch, Languages, Sparkles, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdventureCourseMap } from '../components/game/AdventureCourseMap';
import { BossArenaModal } from '../components/game/BossArenaModal';
import { QuickRecapModal } from '../components/game/QuickRecapModal';
import { GameCard } from '../components/ui/GameCard';
import { useGamification } from '../context/GamificationContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import { gamificationApi } from '../services/gamificationApi';
import type {
  AdventureLessonNode,
  BossBattleStart,
  BossBattleSubmitResult,
  BossSummaryNode,
  CourseAdventureMap,
} from '../types/gamification';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { refreshProfile, applyProfileUpdate } = useGamification();

  const [adventureMap, setAdventureMap] = useState<CourseAdventureMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [activeBattle, setActiveBattle] = useState<BossBattleStart | null>(null);
  const [newlyUnlockedModuleId, setNewlyUnlockedModuleId] = useState<string | null>(null);
  const [showRecap, setShowRecap] = useState(false);

  const loadAdventureMap = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const data = await gamificationApi.getCourseAdventureMap(courseId);
      setAdventureMap(data);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadAdventureMap();
  }, [loadAdventureMap]);

  const handleSaveVideoResume = async (lesson: AdventureLessonNode) => {
    const nextPos = Math.min(
      lesson.videoDurationSeconds > 0 ? lesson.videoDurationSeconds : 600,
      lesson.videoResumePositionSeconds + 30
    );
    await curriculumApi.updateLessonProgress(lesson.id, {
      status: lesson.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
      deltaActiveSeconds: 30,
      videoResumePositionSeconds: nextPos,
      scorePercentage: lesson.scorePercentage,
    });
    setToast(t('courseDetail.progressSavedToast'));
    await loadAdventureMap();
  };

  const handleCompleteLesson = async (lesson: AdventureLessonNode) => {
    await curriculumApi.updateLessonProgress(lesson.id, {
      status: 'COMPLETED',
      deltaActiveSeconds: 180,
      videoResumePositionSeconds: lesson.videoDurationSeconds,
      scorePercentage: 85,
    });
    setToast(t('courseDetail.xpClaimedToast'));
    await loadAdventureMap();
    window.setTimeout(() => void refreshProfile(), 250);
  };

  const handleChallengeBoss = async (boss: BossSummaryNode) => {
    setToast(null);
    const battle = await gamificationApi.startBossBattle(boss.bossId);
    setActiveBattle(battle);
  };

  const handleBossCompleted = (res: BossBattleSubmitResult) => {
    applyProfileUpdate(res.profile);
    if (res.victory && res.unlockedNextModuleId) {
      setNewlyUnlockedModuleId(res.unlockedNextModuleId);
      window.setTimeout(() => setNewlyUnlockedModuleId(null), 5000);
    }
    void loadAdventureMap();
  };

  if (loading || !adventureMap) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          <span>{t('courseDetail.backToDashboard')}</span>
        </Link>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowRecap(true)}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{t('recap.shortButton')}</span>
          </button>
          <Link
            to="/skill-tree"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:underline"
          >
            <GitBranch className="h-4 w-4" />
            <span>{t('courseDetail.backToSkillTree')}</span>
          </Link>
        </div>
      </div>

      {/* Course Header Banner */}
      <GameCard variant="quest" className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[#0056D2]">
              {adventureMap.courseCode}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] uppercase text-slate-700">
              <Languages className="h-3 w-3" />
              {t('dashboard.courseLanguage', { lang: adventureMap.courseLanguage.toUpperCase() })}
            </span>
          </div>

          <span
            className={
              isGameSkin
                ? 'inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-100 px-3 py-1 font-display text-xs font-bold text-amber-900'
                : 'inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-slate-700'
            }
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {t('adventure.chaptersClearedSummary', {
              done: adventureMap.defeatedChapterBosses,
              total: adventureMap.totalChapters,
            })}
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">{adventureMap.courseTitle}</h1>
          {adventureMap.courseDescription && (
            <p className="mt-1.5 text-sm text-slate-600">{adventureMap.courseDescription}</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs font-bold text-slate-600">
            <span>
              {t('dashboard.lessonsProgress', {
                done: adventureMap.completedLessons,
                total: adventureMap.totalLessons,
                pct: adventureMap.progressPercentage,
              })}
            </span>
            {adventureMap.gamificationEnabled && (
              <span className="text-amber-600">+50 XP / stage</span>
            )}
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              style={{ width: `${adventureMap.progressPercentage}%` }}
              className={
                isGameSkin
                  ? 'h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-500 transition-all duration-500'
                  : 'h-full rounded-full bg-[#0056D2] transition-all duration-300'
              }
            />
          </div>
        </div>
      </GameCard>

      {toast && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Adventure Course Map (GAME) or Clean Syllabus Accordion with Mastery Check (CLASSIC) */}
      <AdventureCourseMap
        adventureMap={adventureMap}
        newlyUnlockedModuleId={newlyUnlockedModuleId}
        onCompleteLesson={handleCompleteLesson}
        onSaveVideoResume={handleSaveVideoResume}
        onChallengeBoss={handleChallengeBoss}
      />

      {/* Interactive Boss Arena / Classic Module Mastery Check Modal */}
      {activeBattle && (
        <BossArenaModal
          battle={activeBattle}
          onClose={() => setActiveBattle(null)}
          onCompleted={handleBossCompleted}
        />
      )}

      {showRecap && <QuickRecapModal onClose={() => setShowRecap(false)} />}
    </main>
  );
}
