import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { LANGUAGE_STORAGE_KEY } from './i18n/i18n';
import App from './App';

describe('EduFlow Phase 1 App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage('en');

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
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'UP' }),
        });
      })
    );
  });

  it('defaults to English (en) with LTR layout and switches instantly to French (fr) in 1 click', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(await screen.findByText('Enter the Academy')).toBeInTheDocument();

    const switcher = screen.getByTestId('language-switcher');
    await user.click(switcher);

    expect(document.documentElement.lang).toBe('fr');
    expect(document.documentElement.dir).toBe('ltr');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(screen.getByText("Entrer dans l'Académie")).toBeInTheDocument();
  });

  it('toggles between Game UI mode and Academic Focus High-Contrast mode', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('Enter the Academy');
    expect(document.body.classList.contains('mode-game')).toBe(true);

    const toggle = screen.getByTestId('theme-mode-toggle');
    await user.click(toggle);

    expect(document.body.classList.contains('mode-academic')).toBe(true);
    expect(screen.getByText('Sign In to EduFlow')).toBeInTheDocument();
  });
});
