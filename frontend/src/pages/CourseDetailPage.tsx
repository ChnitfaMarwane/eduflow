import { ArrowLeft, Award, Crown, GitBranch, Languages, Sparkles, Trophy, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdventureCourseMap } from '../components/game/AdventureCourseMap';
import { BossArenaModal } from '../components/game/BossArenaModal';
import { QuickRecapModal } from '../components/game/QuickRecapModal';
import { LessonResourceViewer, ResourceUploadDropzone } from '../features/content';
import { CloudTransition, type CloudPhase } from '../components/ui/CloudTransition';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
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
  CourseLeaderboardResponse,
  RankTier,
} from '../types/gamification';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameSkin } = useThemeMode();
  const { profile, refreshProfile, applyProfileUpdate } = useGamification();

  const isLearner = user?.role === 'LEARNER';

  const [adventureMap, setAdventureMap] = useState<CourseAdventureMap | null>(null);
  const [courseLeaderboard, setCourseLeaderboard] = useState<CourseLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [activeBattle, setActiveBattle] = useState<BossBattleStart | null>(null);
  const [preBattleSnapshot, setPreBattleSnapshot] = useState<{
    level: number;
    rankTier: RankTier;
  } | null>(null);
  const [newlyUnlockedModuleId, setNewlyUnlockedModuleId] = useState<string | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [worldCloudPhase, setWorldCloudPhase] = useState<CloudPhase>('closed');

  useEffect(() => {
    setWorldCloudPhase('closed');
    const timer = window.setTimeout(() => setWorldCloudPhase('open'), 120);
    return () => window.clearTimeout(timer);
  }, [courseId]);

  const loadCourseLeaderboard = useCallback(async () => {
    if (!courseId) return;
    try {
      const lb = await gamificationApi.getCourseLeaderboard(courseId, 10);
      if (lb && Array.isArray(lb.entries)) {
        setCourseLeaderboard(lb);
      }
    } catch {
      // Graceful fallback
    }
  }, [courseId]);

  const loadAdventureMap = useCallback(
    async (silent = false) => {
      if (!courseId) return;
      if (!silent) {
        setLoading(true);
      }
      try {
        const data = await gamificationApi.getCourseAdventureMap(courseId);
        setAdventureMap(data);
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [courseId]
  );

  useEffect(() => {
    void loadAdventureMap(false);
    void loadCourseLeaderboard();
  }, [loadAdventureMap, loadCourseLeaderboard]);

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
    await loadAdventureMap(true);
  };

  const handleCompleteLesson = async (lesson: AdventureLessonNode) => {
    await curriculumApi.updateLessonProgress(lesson.id, {
      status: 'COMPLETED',
      deltaActiveSeconds: 180,
      videoResumePositionSeconds: lesson.videoDurationSeconds,
      scorePercentage: 85,
    });
    setToast(isLearner ? t('courseDetail.xpClaimedToast') : t('courseDetail.progressSavedToast'));
    await loadAdventureMap(true);
    window.setTimeout(() => {
      void refreshProfile();
      void loadCourseLeaderboard();
    }, 300);
  };

  const handleChallengeBoss = async (boss: BossSummaryNode) => {
    setToast(null);
    setPreBattleSnapshot({
      level: profile?.level ?? 1,
      rankTier: profile?.rankTier ?? 'BRONZE',
    });
    const battle = await gamificationApi.startBossBattle(boss.bossId);
    setActiveBattle(battle);
  };

  const handleBossCompleted = (res: BossBattleSubmitResult) => {
    if (isLearner) {
      applyProfileUpdate(res.profile);
    }
    if (res.victory && res.unlockedNextModuleId) {
      setNewlyUnlockedModuleId(res.unlockedNextModuleId);
      window.setTimeout(() => setNewlyUnlockedModuleId(null), 5000);
    }
    // Silent refresh keeps BossArenaModal mounted cleanly on the Victory screen (never restarts the boss!)
    void loadAdventureMap(true);
    void loadCourseLeaderboard();
  };

  const handleCloseBossModal = () => {
    setActiveBattle(null);
    setPreBattleSnapshot(null);
    void loadAdventureMap(true);
    void loadCourseLeaderboard();
  };

  if (loading && !adventureMap) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
      </main>
    );
  }

  if (!adventureMap) {
    return null;
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
      {isGameSkin && <CloudTransition phase={worldCloudPhase} accent="student" />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          <span>{t('courseDetail.backToDashboard')}</span>
        </Link>
        <div className="flex items-center gap-3">
          {isLearner && (
            <button
              type="button"
              onClick={() => setShowRecap(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{t('recap.shortButton')}</span>
            </button>
          )}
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

        <h1 className="text-2xl font-bold text-slate-900">{adventureMap.courseTitle}</h1>

        <div>
          <div className="mb-1.5 flex justify-between text-xs font-bold text-slate-600">
            <span>
              {t('dashboard.lessonsProgress', {
                done: adventureMap.completedLessons,
                total: adventureMap.totalLessons,
                pct: adventureMap.progressPercentage,
              })}
            </span>
            {isLearner && adventureMap.gamificationEnabled && (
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

      {/* Local Course Leaderboard (Per-Course XP) */}
      <GameCard data-testid="course-leaderboard-card" className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className={isGameSkin ? 'h-5 w-5 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
            <h2 className="text-sm font-bold text-slate-900">
              {t('game.courseLeaderboardTitle', { course: adventureMap.courseTitle })}
            </h2>
          </div>
          {isLearner && courseLeaderboard && courseLeaderboard.myRank > 0 && (
            <span
              className={
                isGameSkin
                  ? 'rounded-full border border-amber-300 bg-amber-100 px-3 py-0.5 font-display text-xs font-bold text-amber-900'
                  : 'rounded-full border border-[#E2E8F0] bg-[#EFF6FF] px-3 py-0.5 text-xs font-semibold text-[#0056D2]'
              }
            >
              #{courseLeaderboard.myRank} · {courseLeaderboard.myCourseXp} XP
            </span>
          )}
        </div>

        {!courseLeaderboard || courseLeaderboard.entries.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            {t('game.courseLeaderboardEmpty')}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {courseLeaderboard.entries.map((entry) => (
              <div
                key={entry.userId}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2 text-xs ${
                  entry.isCurrentUser
                    ? isGameSkin
                      ? 'border-2 border-amber-300 bg-amber-50 font-bold'
                      : 'border border-[#0056D2] bg-[#EFF6FF] font-semibold'
                    : 'border border-slate-100 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center font-mono text-[11px] font-bold text-slate-500">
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
            ))}
          </div>
        )}
      </GameCard>

      {/* Adventure Course Map (GAME) or Clean Syllabus Accordion with Mastery Check (CLASSIC) */}
      <AdventureCourseMap
        adventureMap={adventureMap}
        newlyUnlockedModuleId={newlyUnlockedModuleId}
        onCompleteLesson={handleCompleteLesson}
        onSaveVideoResume={handleSaveVideoResume}
        onChallengeBoss={handleChallengeBoss}
      />

      {/* Phase 4 Course & Lesson Resources (SeaweedFS S3 + Local Fallback) */}
      {(user?.role === 'INSTRUCTOR' ||
        user?.role === 'PEDAGOGICAL_MANAGER' ||
        user?.role === 'ADMIN') ? (
        <ResourceUploadDropzone courseId={adventureMap.courseId} />
      ) : (
        <LessonResourceViewer courseId={adventureMap.courseId} />
      )}

      {/* Interactive Boss Arena / Classic Module Mastery Check Modal */}
      {activeBattle && (
        <BossArenaModal
          battle={activeBattle}
          previousLevel={preBattleSnapshot?.level}
          previousRankTier={preBattleSnapshot?.rankTier}
          onClose={handleCloseBossModal}
          onCompleted={handleBossCompleted}
        />
      )}

      {showRecap && isLearner && <QuickRecapModal onClose={() => setShowRecap(false)} />}
    </main>
  );
}
