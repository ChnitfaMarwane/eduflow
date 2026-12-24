import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_SKIN_STORAGE_KEY } from './context/ThemeModeContext';
import i18n, { LANGUAGE_STORAGE_KEY } from './i18n/i18n';
import App from './App';

describe('EduFlow Phase 2.5 Dual-Skin & Cloud Login App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage('en');
    window.history.pushState({}, '', '/');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/system/ping') {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                status: 'UP',
                service: 'EduFlow Platform API',
                version: '0.1.0-SNAPSHOT',
                apiVersion: 'v1',
                serverTimeUtc: '2026-12-17T18:00:00Z',
                activeProfiles: ['dev'],
              }),
          });
        }
        if (url === '/api/v1/auth/me') {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 'user-1',
                establishmentId: 'est-1',
                establishmentCode: 'EDUFLOW-MAIN',
                establishmentName: 'EduFlow Academy',
                email: 'learner@eduflow.dev',
                fullName: 'Amine Benali',
                role: 'LEARNER',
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
                cycleRewards: [
                  { day: 1, xp: 25, coins: 10, badge: 'DAILY_EXPLORER', megaChest: false, claimed: true, current: false },
                  { day: 2, xp: 40, coins: 15, badge: null, megaChest: false, claimed: true, current: false },
                  { day: 3, xp: 60, coins: 25, badge: null, megaChest: false, claimed: true, current: false },
                  { day: 4, xp: 85, coins: 35, badge: null, megaChest: false, claimed: false, current: true },
                  { day: 5, xp: 115, coins: 50, badge: null, megaChest: false, claimed: false, current: false },
                  { day: 6, xp: 160, coins: 70, badge: null, megaChest: false, claimed: false, current: false },
                  { day: 7, xp: 250, coins: 120, badge: 'SEVEN_DAY_CHAMPION', megaChest: true, claimed: false, current: false },
                ],
                activeMinutesToday: 12,
                activeHourTargetMinutes: 60,
                activeHourUnlocked: false,
                activeHourClaimed: false,
                activeHourXp: 120,
                activeHourCoins: 50,
              }),
          });
        }
        if (url === '/api/v1/gamification/rewards/daily-login') {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                rewardKind: 'DAILY_LOGIN',
                xpAwarded: 85,
                coinsAwarded: 35,
                profile: {
                  userId: 'user-1',
                  fullName: 'Amine Benali',
                  uiSkin: 'GAME',
                  xp: 1535,
                  level: 7,
                  currentLevelFloorXp: 1500,
                  nextLevelXp: 1750,
                  rankTier: 'GOLD',
                  avatarId: 'explorer-1',
                  coins: 215,
                  badges: ['FIRST_LESSON_STEP'],
                  leaderboardRank: 1,
                  loginStreak: 4,
                  longestStreak: 4,
                  cycleDay: 4,
                },
                rewardsStatus: {
                  todayUtc: '2026-12-17',
                  dailyLoginClaimed: true,
                  dailyLoginXp: 85,
                  dailyLoginCoins: 35,
                  dailyLoginBadge: null,
                  loginStreak: 4,
                  longestStreak: 4,
                  cycleDay: 4,
                  cycleRewards: [
                    { day: 1, xp: 25, coins: 10, badge: 'DAILY_EXPLORER', megaChest: false, claimed: true, current: false },
                    { day: 2, xp: 40, coins: 15, badge: null, megaChest: false, claimed: true, current: false },
                    { day: 3, xp: 60, coins: 25, badge: null, megaChest: false, claimed: true, current: false },
                    { day: 4, xp: 85, coins: 35, badge: null, megaChest: false, claimed: true, current: true },
                    { day: 5, xp: 115, coins: 50, badge: null, megaChest: false, claimed: false, current: false },
                    { day: 6, xp: 160, coins: 70, badge: null, megaChest: false, claimed: false, current: false },
                    { day: 7, xp: 250, coins: 120, badge: 'SEVEN_DAY_CHAMPION', megaChest: true, claimed: false, current: false },
                  ],
                  activeMinutesToday: 12,
                  activeHourTargetMinutes: 60,
                  activeHourUnlocked: false,
                  activeHourClaimed: false,
                  activeHourXp: 120,
                  activeHourCoins: 50,
                },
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
          json: () => Promise.resolve({ status: 'UP' }),
        });
      })
    );
  });

  it('renders the public Landing Page at / for unauthenticated visitors with search and 2-tier filters', async () => {
    window.history.pushState({}, '', '/');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByTestId('landing-page')).toBeInTheDocument();
    expect(screen.getByTestId('landing-login-btn')).toBeInTheDocument();
    expect(screen.getByTestId('landing-search-btn')).toBeInTheDocument();

    // Open course search modal
    await user.click(screen.getByTestId('landing-search-btn'));
    expect(await screen.findByTestId('landing-search-modal')).toBeInTheDocument();

    // Filter via Tier 1 level pill and Tier 2 track rail
    await user.keyboard('{Escape}');
    await user.click(screen.getByTestId('level-pill-intermediate'));
    await user.click(screen.getByTestId('track-tab-web-react'));
    expect(screen.getByTestId('track-tab-web-react')).toHaveAttribute('aria-selected', 'true');
  });

  it('defaults to English LTR on the Cloud Login Portal, switches to French in 1 click, and sweeps to Professor Portal', async () => {
    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.getAttribute('data-ui-skin')).toBe('game');
    expect(await screen.findByTestId('portal-heading')).toHaveTextContent('EduFlow');
    expect(screen.queryByTestId('professor-subtitle')).not.toBeInTheDocument();
    expect(screen.queryByText(/EduFlow2026!/)).not.toBeInTheDocument();

    // No Academic/Game toggle in navbar
    expect(screen.queryByTestId('theme-mode-toggle')).not.toBeInTheDocument();

    // Switch to French in 1 click
    await user.click(screen.getByTestId('language-switcher'));
    expect(document.documentElement.lang).toBe('fr');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(screen.getByTestId('portal-heading')).toHaveTextContent('EduFlow');
    expect(screen.queryByTestId('professor-subtitle')).not.toBeInTheDocument();
    expect(screen.getByText('Je suis professeur')).toBeInTheDocument();

    // Sweep clouds to Professor Portal
    await user.click(screen.getByTestId('portal-role-switch'));
    await waitFor(
      () => {
        expect(screen.getByTestId('professor-subtitle')).toHaveTextContent('Professeur');
      },
      { timeout: 1500 }
    );
    expect(screen.getByTestId('portal-heading')).toHaveTextContent('EduFlow');
    expect(screen.getByText('Je suis étudiant')).toBeInTheDocument();
    expect(screen.queryByText(/instructor@eduflow\.dev · EduFlow2026!/)).not.toBeInTheDocument();
  });

  it('switches between GAME and CLASSIC skins from Settings without hiding XP/Rank', async () => {
    window.localStorage.setItem('eduflow_access_token', 'fake-jwt');
    window.history.pushState({}, '', '/settings');
    const user = userEvent.setup();

    render(<App />);

    const skinToggle = await screen.findByTestId('game-ui-style-toggle');
    expect(document.documentElement.getAttribute('data-ui-skin')).toBe('game');

    // Toggle Game UI Style OFF -> CLASSIC skin
    await user.click(skinToggle);
    expect(document.documentElement.getAttribute('data-ui-skin')).toBe('classic');
    expect(window.localStorage.getItem(UI_SKIN_STORAGE_KEY)).toBe('CLASSIC');

    // Gamification telemetry (XP/Level/Rank) remains visibly rendered in Classic skin
    expect(screen.getByTestId('classic-xp-pill')).toBeInTheDocument();
  });

  it('renders 3 parallax depth layers in CloudTransition on the Login portal', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    const cloudOverlay = await screen.findByTestId('cloud-transition');
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="back"]').length).toBeGreaterThanOrEqual(2);
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="mid"]').length).toBeGreaterThanOrEqual(2);
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="front"]').length).toBeGreaterThanOrEqual(2);
  });

  it('shows Streak & 7-Day Daily Reward modal for learners and hides top HUD chest after claiming', async () => {
    window.localStorage.setItem('eduflow_access_token', 'fake-jwt');
    window.history.pushState({}, '', '/');
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByTestId('hud-streak-counter')).toHaveTextContent('3');
    const hudChestBtn = await screen.findByTestId('hud-daily-chest-btn');
    await user.click(hudChestBtn);

    // 7-day rolling modal shows all 7 days
    expect(await screen.findByTestId('daily-reward-modal')).toBeInTheDocument();
    expect(screen.getByTestId('daily-cycle-day-1')).toBeInTheDocument();
    expect(screen.getByTestId('daily-cycle-day-7')).toBeInTheDocument();

    // Claim Day 4 -> top HUD daily chest disappears immediately
    await user.click(screen.getByTestId('claim-daily-reward-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('hud-daily-chest-btn')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('hud-streak-counter')).toHaveTextContent('4');
  });

  it('hides XP bar, streak counter, daily chest, and quests for Professor (INSTRUCTOR) accounts', async () => {
    window.localStorage.setItem('eduflow_access_token', 'fake-prof-jwt');
    window.history.pushState({}, '', '/');

    const baseFetch = globalThis.fetch as ReturnType<typeof vi.fn>;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url === '/api/v1/auth/me') {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 'prof-1',
                establishmentId: 'est-1',
                establishmentCode: 'EDUFLOW-MAIN',
                establishmentName: 'EduFlow Academy',
                email: 'instructor@eduflow.dev',
                fullName: 'Dr. Sarah Jenkins',
                role: 'INSTRUCTOR',
                preferredLanguage: 'en',
                createdAt: '2026-12-17T18:00:00Z',
              }),
          });
        }
        return baseFetch(url, init);
      })
    );

    render(<App />);

    expect((await screen.findAllByText(/Dr\. Sarah Jenkins/)).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTestId('hud-xp-bar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hud-streak-counter')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hud-daily-chest-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('game-widgets-panel')).not.toBeInTheDocument();
  });

  it('toggles Landing Page between Student and Professor modes and routes Get Started to /signup', async () => {
    window.history.pushState({}, '', '/');
    const user = userEvent.setup();
    render(<App />);

    const landing = await screen.findByTestId('landing-page');
    expect(landing).toHaveAttribute('data-landing-role', 'student');
    expect(screen.getByTestId('hero-student-preview')).toBeInTheDocument();
    expect(screen.getByTestId('landing-signup-btn')).toHaveAttribute('href', '/signup');
    expect(screen.getByTestId('landing-login-btn')).toHaveAttribute('href', '/login');

    // Switch to Professor view via hero role toggle
    await user.click(screen.getByTestId('landing-role-toggle'));
    await waitFor(
      () => {
        expect(screen.getByTestId('landing-page')).toHaveAttribute('data-landing-role', 'professor');
      },
      { timeout: 1500 }
    );
    expect(await screen.findByTestId('hero-professor-preview', {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.getByTestId('landing-signup-btn')).toHaveAttribute('href', '/signup?role=professor');
    expect(screen.getByTestId('landing-login-btn')).toHaveAttribute('href', '/login?role=professor');

    // Clicking Get Started navigates straight to /signup?role=professor
    await user.click(screen.getByTestId('landing-signup-btn'));
    expect(await screen.findByTestId('signup-page')).toBeInTheDocument();
    expect(screen.getByTestId('professor-subtitle')).toHaveTextContent('Professor');
    expect(screen.getByTestId('switch-to-login-link')).toHaveAttribute('href', '/login?role=professor');
  });

  it('registers a new student account on /signup and transitions into the Dashboard', async () => {
    window.history.pushState({}, '', '/signup');
    const user = userEvent.setup();

    const baseFetch = globalThis.fetch as ReturnType<typeof vi.fn>;
    const fetchSpy = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url === '/api/v1/auth/register') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              accessToken: 'new-student-jwt',
              refreshToken: 'new-student-refresh',
              user: {
                id: 'user-new',
                establishmentId: 'est-1',
                establishmentCode: 'EDUFLOW-MAIN',
                establishmentName: 'EduFlow Academy',
                email: 'nadia@eduflow.dev',
                fullName: 'Nadia El Fassi',
                role: 'LEARNER',
                preferredLanguage: 'en',
                createdAt: '2026-12-22T15:00:00Z',
              },
            }),
        });
      }
      return baseFetch(url, init);
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(<App />);

    expect(await screen.findByTestId('signup-page')).toBeInTheDocument();
    expect(screen.getByTestId('portal-heading')).toHaveTextContent('EduFlow');
    expect(screen.queryByTestId('professor-subtitle')).not.toBeInTheDocument();
    expect(screen.getByTestId('switch-to-login-link')).toHaveAttribute('href', '/login');

    await user.type(screen.getByLabelText('Full Name'), 'Nadia El Fassi');
    await user.type(screen.getByLabelText('Email Address'), 'nadia@eduflow.dev');
    await user.type(screen.getByLabelText('Password'), 'SecurePass2026!');
    await user.type(screen.getByLabelText('Confirm Password'), 'MismatchPass!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    // Password mismatch validation blocks submission
    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.');

    // Fix confirm password and submit
    const confirmInput = screen.getByLabelText('Confirm Password');
    await user.clear(confirmInput);
    await user.type(confirmInput, 'SecurePass2026!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/register',
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({
              fullName: 'Nadia El Fassi',
              email: 'nadia@eduflow.dev',
              password: 'SecurePass2026!',
              preferredLanguage: 'en',
            }),
          })
        );
      },
      { timeout: 2500 }
    );

    // Transitions into authenticated learner Dashboard
    expect(await screen.findByTestId('hud-streak-counter', {}, { timeout: 2500 })).toBeInTheDocument();
  });
});
