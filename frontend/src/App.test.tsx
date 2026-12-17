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
                dailyLoginXp: 50,
                dailyLoginCoins: 20,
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
          json: () => Promise.resolve({ status: 'UP' }),
        });
      })
    );
  });

  it('defaults to English LTR on the Cloud Login Portal, switches to French in 1 click, and sweeps to Professor Portal', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.getAttribute('data-ui-skin')).toBe('game');
    expect(await screen.findByText('Student Adventure Portal')).toBeInTheDocument();

    // No Academic/Game toggle in navbar
    expect(screen.queryByTestId('theme-mode-toggle')).not.toBeInTheDocument();

    // Switch to French in 1 click
    await user.click(screen.getByTestId('language-switcher'));
    expect(document.documentElement.lang).toBe('fr');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(screen.getByText('Portail Aventure Étudiant')).toBeInTheDocument();
    expect(screen.getByText('Je suis professeur')).toBeInTheDocument();

    // Sweep clouds to Professor Portal
    await user.click(screen.getByTestId('portal-role-switch'));
    await waitFor(
      () => {
        expect(screen.getByText('Portail Commandement Professeur')).toBeInTheDocument();
      },
      { timeout: 1500 }
    );
    expect(screen.getByText('Je suis étudiant')).toBeInTheDocument();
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
    render(<App />);
    const cloudOverlay = await screen.findByTestId('cloud-transition');
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="back"]').length).toBeGreaterThanOrEqual(2);
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="mid"]').length).toBeGreaterThanOrEqual(2);
    expect(cloudOverlay.querySelectorAll('[data-cloud-layer="front"]').length).toBeGreaterThanOrEqual(2);
  });
});
