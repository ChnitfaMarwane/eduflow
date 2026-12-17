import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { curriculumApi } from '../../services/curriculumApi';
import type { CourseSummary } from '../../types/eduflow';
import { certificateApi } from './certificateApi';
import type { Certificate } from './types';

export function CertificatesPage() {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();

  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [claimingCourseId, setClaimingCourseId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [certs, courseList] = await Promise.all([
        certificateApi.listMyCertificates(),
        curriculumApi.listCourses(false).catch(() => [] as CourseSummary[]),
      ]);
      setCertificates(certs);
      setCourses(courseList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('certificate.loadError', 'Unable to load your certificates.')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const issuedCourseIds = useMemo(
    () => new Set(certificates.map((c) => c.courseId)),
    [certificates]
  );

  const claimableCourses = useMemo(
    () =>
      courses.filter(
        (course) =>
          !issuedCourseIds.has(course.id) &&
          (course.myEnrollmentStatus === 'ACTIVE' || course.myEnrollmentStatus === 'COMPLETED')
      ),
    [courses, issuedCourseIds]
  );

  const handleClaim = async (courseId: string) => {
    setClaimingCourseId(courseId);
    setError(null);
    setStatusMessage(null);
    try {
      const issued = await certificateApi.claimCourseCertificate(courseId);
      setCertificates((prev) => {
        const exists = prev.some((c) => c.id === issued.id);
        return exists ? prev : [issued, ...prev];
      });
      setStatusMessage(
        t('certificate.claimSuccess', 'Certificate issued and cryptographically signed!')
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'certificate.claimError',
              'Complete all course lessons or defeat the Final Boss to claim this certificate.'
            )
      );
    } finally {
      setClaimingCourseId(null);
    }
  };

  const handleDownloadPdf = async (cert: Certificate) => {
    setDownloadingId(cert.id);
    setError(null);
    try {
      await certificateApi.downloadPdf(cert.id, cert.verificationCode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('certificate.downloadError', 'Unable to download certificate PDF.')
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyVerifyLink = async (cert: Certificate) => {
    const shareUrl = `${window.location.origin}/verify/${cert.verificationCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedCode(cert.verificationCode);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const formatDate = (iso: string) => {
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
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Award className={`h-7 w-7 ${isGameSkin ? 'text-amber-500' : 'text-[#0056D2]'}`} />
            <h1
              className={`text-2xl font-bold tracking-tight ${
                isGameSkin ? 'font-display text-slate-900' : 'text-slate-900'
              }`}
            >
              {t('certificate.pageTitle', 'Verifiable Certificates')}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {t(
              'certificate.pageSubtitle',
              'Download cryptographically signed PDF diplomas with scannable QR verification codes.'
            )}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Issued Certificates */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-800">
          {t('certificate.myCertificates', 'My Earned Certificates')} ({certificates.length})
        </h2>

        {loading ? (
          <GameCard className="p-8 text-center text-sm text-slate-500">
            {t('certificate.loading', 'Loading certificates...')}
          </GameCard>
        ) : certificates.length === 0 ? (
          <GameCard variant="parchment" className="p-8 text-center">
            <Award className="mx-auto h-10 w-10 text-amber-400" />
            <p className="mt-3 text-base font-semibold text-slate-800">
              {t('certificate.emptyTitle', 'No certificates issued yet')}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t(
                'certificate.emptySubtitle',
                'Complete all lessons in a course or defeat its Final Boss to earn your verified diploma.'
              )}
            </p>
          </GameCard>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {certificates.map((cert) => {
              const isRevoked = cert.status === 'REVOKED';
              return (
                <GameCard
                  key={cert.id}
                  variant={isRevoked ? 'default' : 'parchment'}
                  className="flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {cert.courseCode}
                        </span>
                        <h3 className="mt-2 text-lg font-bold text-slate-900">
                          {cert.courseTitle}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          isRevoked
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {isRevoked ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {isRevoked
                          ? t('certificate.statusRevoked', 'Revoked')
                          : t('certificate.statusValid', 'Verified')}
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white/80 p-3 text-xs border border-slate-100">
                      <div>
                        <dt className="font-medium text-slate-500">
                          {t('certificate.issuedOn', 'Issued On')}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {formatDate(cert.issuedAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-500">
                          {t('certificate.finalScore', 'Final Score')}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {cert.finalScore !== null ? `${cert.finalScore.toFixed(1)}%` : '—'}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="font-medium text-slate-500">
                          {t('certificate.verificationCode', 'Verification Code')}
                        </dt>
                        <dd className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                          {cert.verificationCode}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <GameButton
                      variant="play"
                      size="sm"
                      disabled={downloadingId === cert.id}
                      onClick={() => void handleDownloadPdf(cert)}
                    >
                      <Download className="h-4 w-4" />
                      {downloadingId === cert.id
                        ? t('certificate.downloading', 'Generating PDF...')
                        : t('certificate.downloadPdf', 'Download PDF')}
                    </GameButton>

                    <GameButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleCopyVerifyLink(cert)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedCode === cert.verificationCode
                        ? t('certificate.copied', 'Copied!')
                        : t('certificate.copyVerifyLink', 'Copy Link')}
                    </GameButton>

                    <Link
                      to={`/verify/${cert.verificationCode}`}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {t('certificate.openVerification', 'Verify')}
                    </Link>
                  </div>
                </GameCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Eligible / Enrolled Courses to Claim */}
      {claimableCourses.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className={`h-5 w-5 ${isGameSkin ? 'text-amber-500' : 'text-[#0056D2]'}`} />
            <h2 className="text-lg font-bold text-slate-800">
              {t('certificate.eligibleCourses', 'Claim Course Certificates')}
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {claimableCourses.map((course) => {
              const completedAll = course.progressPercentage >= 100 && course.totalLessons > 0;
              return (
                <GameCard key={course.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {course.code}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {Math.round(course.progressPercentage)}% ({course.completedLessons}/
                        {course.totalLessons})
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-sm font-bold text-slate-900">
                      {course.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {completedAll
                        ? t('certificate.readyToClaim', 'All lessons completed — ready to claim!')
                        : t(
                            'certificate.claimHint',
                            'Claimable after completing all lessons or defeating the Final Boss.'
                          )}
                    </p>
                  </div>

                  <GameButton
                    variant={completedAll ? 'reward' : 'ghost'}
                    size="sm"
                    disabled={claimingCourseId === course.id}
                    onClick={() => void handleClaim(course.id)}
                  >
                    <Award className="h-4 w-4" />
                    {claimingCourseId === course.id
                      ? t('certificate.claiming', 'Claiming...')
                      : t('certificate.claimButton', 'Claim')}
                  </GameButton>
                </GameCard>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
