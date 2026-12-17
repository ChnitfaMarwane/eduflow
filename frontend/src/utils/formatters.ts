import type { SupportedLanguage } from '../i18n/i18n';

function toLocaleTag(lang: string): string {
  return (lang as SupportedLanguage) === 'fr' ? 'fr-FR' : 'en-US';
}

export function formatLocalizedDateTime(dateInput: Date | string, lang: string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(toLocaleTag(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatLocalizedGrade(score: number, maxScore: number, lang: string): string {
  const formatter = new Intl.NumberFormat(toLocaleTag(lang), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return `${formatter.format(score)} / ${formatter.format(maxScore)}`;
}
