import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { GamificationProvider } from '../context/GamificationContext';
import { ThemeModeProvider, UI_SKIN_STORAGE_KEY } from '../context/ThemeModeContext';
import i18n from '../i18n/i18n';
import { DashboardPage } from './DashboardPage';

function stubDashboardFetch(role: 'LEARNER' | 'INSTRUCTOR' = 'LEARNER') {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((url: string) => {
      if (url === '/api/v1/auth/me') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: role === 'LEARNER' ? 'user-1' : 'prof-1',
              establishmentId: 'est-1',
              establishmentCode: 'EDUFLOW-MAIN',
              establishmentName: 'EduFlow Academy',
              email: role === 'LEARNER' ? 'learner@eduflow.dev' : 'instructor@eduflow.dev',
              fullName: role === 'LEARNER' ? 'Amine Benali' : 'Dr. Sarah Jenkins',
              role,
              preferredLanguage: 'en',
              createdAt: '2026-12-17T18:00:00Z',
            }),
        });
      }
      if (url.startsWith('/api/v1/courses')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      if (url === '/api/v1/gamification/profile' || url === '/api/v1/gamification/profile/preferences') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              userId: 'user-1',
              fullName: 'Amine Benali',
              uiSkin: window.localStorage.getItem(UI_SKIN_STORAGE_KEY) === 'CLASSIC' ? 'CLASSIC' : 'GAME',
              xp: 1450,
              level: 6,
              currentLevelFloorXp: 1250,
              nextLevelXp: 1500,
              rankTier: 'SILVER',
              avatarId: 'explorer-1',
              coins: 180,
              badges: ['FIRST_LESSON_STEP'],
              leaderboardRank: 2,
              loginStreak: 3,
              longestStreak: 3,
              cycleDay: 4,
            }),
        });
      }
      if (url === '/api/v1/gamification/rewards/status') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              todayUtc: '2026-12-17',
              dailyLoginClaimed: false,
              dailyLoginXp: 85,
              dailyLoginCoins: 35,
              dailyLoginBadge: null,
              loginStreak: 3,
              longestStreak: 3,
              cycleDay: 4,
              cycleRewards: [],
              activeMinutesToday: 12,
              activeHourTargetMinutes: 60,
              activeHourUnlocked: false,
              activeHourClaimed: false,
              activeHourXp: 120,
              activeHourCoins: 50,
            }),
        });
      }
      if (url.startsWith('/api/v1/gamification/leaderboard')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              tierFilter: 'ALL',
              myRank: 2,
              myXp: 1450,
              myRankTier: 'SILVER',
              entries: [],
            }),
        });
      }
      if (url === '/api/v1/gamification/quests') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([]),
      });
    })
  );
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <ThemeModeProvider>
        <AuthProvider>
          <GamificationProvider>
            <DashboardPage />
          </GamificationProvider>
        </AuthProvider>
      </ThemeModeProvider>
    </MemoryRouter>
  );
}

describe('DashboardPage Rewards-before-Courses layout', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('eduflow_access_token', 'fake-jwt');
    await i18n.changeLanguage('en');
  });

  it('renders Rewards panel before Courses section for learners in GAME skin', async () => {
    window.localStorage.setItem(UI_SKIN_STORAGE_KEY, 'GAME');
    stubDashboardFetch('LEARNER');

    renderDashboard();

    const rewardsSection = await screen.findByTestId('game-widgets-panel');
    const coursesSection = await screen.findByTestId('dashboard-courses-section');

    expect(
      rewardsSection.compareDocumentPosition(coursesSection) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('renders Rewards panel before Courses section for learners in CLASSIC skin', async () => {
    window.localStorage.setItem(UI_SKIN_STORAGE_KEY, 'CLASSIC');
    stubDashboardFetch('LEARNER');

    renderDashboard();

    const rewardsSection = await screen.findByTestId('game-widgets-panel');
    const coursesSection = await screen.findByTestId('dashboard-courses-section');

    expect(
      rewardsSection.compareDocumentPosition(coursesSection) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('keeps Rewards panel hidden for INSTRUCTOR accounts while rendering Courses section', async () => {
    stubDashboardFetch('INSTRUCTOR');

    renderDashboard();

    expect(await screen.findByTestId('dashboard-courses-section')).toBeInTheDocument();
    expect(screen.queryByTestId('game-widgets-panel')).not.toBeInTheDocument();
  });
});
