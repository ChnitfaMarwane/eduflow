import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameCard } from '../../components/ui/GameCard';
import { certificateApi } from './certificateApi';
import type { CertificateVerificationResult } from './types';

export function VerifyCertificatePage() {
  const { code = '' } = useParams<{ code: string }>();
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();

  const [result, setResult] = useState<CertificateVerificationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!code.trim()) {
      setLoading(false);
      setError(t('certificate.missingCode', 'No verification code was provided.'));
      return;
    }

    setLoading(true);
    setError(null);
    certificateApi
      .verifyCertificate(code)
      .then((res) => {
        if (active) setResult(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : t('certificate.verifyError', 'Unable to verify certificate right now.')
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code, t]);

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0056D2]">
            <Award className="h-8 w-8" />
          </div>
          <h1
            className={`mt-3 text-2xl font-bold text-slate-900 ${
              isGameSkin ? 'font-display' : ''
            }`}
          >
            {t('certificate.verifyPageTitle', 'EduFlow Certificate Verification')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t(
              'certificate.verifyPageSubtitle',
              'Cryptographic HMAC-SHA256 authenticity check for EduFlow Academy credentials.'
            )}
          </p>
        </div>

        <GameCard variant={result?.valid ? 'parchment' : 'default'} className="p-6 sm:p-8">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              {t('certificate.verifying', 'Verifying cryptographic signature...')}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <XCircle className="h-12 w-12 text-rose-500" />
              <p className="text-base font-bold text-slate-900">
                {t('certificate.verifyFailedTitle', 'Verification Unavailable')}
              </p>
              <p className="text-sm text-slate-600">{error}</p>
            </div>
          ) : result ? (
            <div className="space-y-6">
              {/* Status Banner */}
              {result.valid && result.status === 'VALID' && (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h2 className="text-base font-bold text-emerald-900">
                      {t('certificate.verifiedBadge', 'Authentic & Verified Certificate')}
                    </h2>
                    <p className="mt-0.5 text-xs text-emerald-800">{result.message}</p>
                  </div>
                </div>
              )}

              {result.status === 'REVOKED' && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
                  <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
                  <div>
                    <h2 className="text-base font-bold text-amber-900">
                      {t('certificate.revokedBadge', 'Certificate Revoked')}
                    </h2>
                    <p className="mt-0.5 text-xs text-amber-800">{result.message}</p>
                  </div>
                </div>
              )}

              {result.status === 'INVALID' && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4">
                  {result.tampered ? (
                    <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <h2 className="text-base font-bold text-rose-900">
                      {result.tampered
                        ? t('certificate.tamperedWarning', 'Tamper Alert — Invalid Signature')
                        : t('certificate.invalidBadge', 'Invalid Certificate Code')}
                    </h2>
                    <p className="mt-0.5 text-xs text-rose-800">{result.message}</p>
                  </div>
                </div>
              )}

              {/* Details Grid */}
              <dl className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {t('certificate.verificationCode', 'Verification Code')}
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {result.verificationCode || code}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {t('certificate.statusLabel', 'Status')}
                  </dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    {result.valid && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    {result.status}
                  </dd>
                </div>

                {result.learnerFullName && (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('certificate.recipient', 'Recipient')}
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">
                      {result.learnerFullName}
                    </dd>
                  </div>
                )}

                {result.courseTitle && (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('certificate.course', 'Course')}
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">
                      {result.courseTitle}
                      {result.courseCode ? ` (${result.courseCode})` : ''}
                    </dd>
                  </div>
                )}

                {result.issuedAt && (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('certificate.issuedOn', 'Issued On')}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {formatDate(result.issuedAt)}
                    </dd>
                  </div>
                )}

                {result.finalScore !== null && (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('certificate.finalScore', 'Final Score')}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {result.finalScore.toFixed(1)}%
                    </dd>
                  </div>
                )}

                {result.revokedAt && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium uppercase tracking-wide text-rose-600">
                      {t('certificate.revokedOn', 'Revoked On')}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-rose-800">
                      {formatDate(result.revokedAt)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          ) : null}
        </GameCard>

        <div className="text-center">
          <Link
            to="/"
            className="text-sm font-semibold text-[#0056D2] hover:underline"
          >
            {t('certificate.backToEduFlow', 'Return to EduFlow')}
          </Link>
        </div>
      </div>
    </div>
  );
}
