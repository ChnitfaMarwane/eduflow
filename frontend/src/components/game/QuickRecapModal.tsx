import { motion } from 'framer-motion';
import { CheckCircle2, Lightbulb, Sparkles, X, XCircle, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GameButton } from '../ui/GameButton';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { gamificationApi } from '../../services/gamificationApi';
import type { QuickRecap, QuickRecapAnswerResponse } from '../../types/gamification';

interface QuickRecapModalProps {
  onClose: () => void;
}

export function QuickRecapModal({ onClose }: QuickRecapModalProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { applyProfileUpdate } = useGamification();

  const [recap, setRecap] = useState<QuickRecap | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [answerResult, setAnswerResult] = useState<QuickRecapAnswerResponse | null>(null);

  useEffect(() => {
    void gamificationApi
      .getQuickRecap()
      .then(setRecap)
      .catch(() => setRecap(null))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async () => {
    if (!recap?.lessonId || !selected) return;
    setSubmitting(true);
    try {
      const res = await gamificationApi.submitQuickRecapAnswer(recap.lessonId, selected);
      setAnswerResult(res);
      applyProfileUpdate(res.profile);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('recap.title')}
      data-testid="quick-recap-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={
          isGameSkin
            ? 'max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border-4 border-sky-300 bg-[#FFFDF8] p-6 shadow-2xl'
            : 'max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl'
        }
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className={
                isGameSkin
                  ? 'flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow'
                  : 'flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0056D2]'
              }
            >
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">{t('recap.title')}</h2>
              <p className="text-xs text-slate-500">{t('recap.subtitle')}</p>
            </div>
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

        {loading ? (
          <div className="py-10 text-center text-xs font-semibold text-slate-500">
            {t('recap.loading')}
          </div>
        ) : !recap || !recap.available ? (
          <div className="space-y-4 py-8 text-center">
            <p className="text-sm font-semibold text-slate-600">{t('recap.empty')}</p>
            <GameButton type="button" variant="nav" onClick={onClose}>
              {t('boss.close')}
            </GameButton>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[#0056D2]">
                {recap.courseCode}
              </span>
              <span className="text-slate-700">{recap.lessonTitle}</span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
                <Sparkles className="h-3 w-3" />+{recap.bonusXp} XP
              </span>
            </div>

            {/* 3 Key Takeaways */}
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-sky-900">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <span>{t('recap.takeawaysHeading')}</span>
              </div>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-700">
                {recap.keyTakeaways.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            {/* Flash Recall Question */}
            <div className="space-y-2.5">
              <p className="text-sm font-bold text-slate-900">{recap.questionPrompt}</p>
              <div className="space-y-2">
                {recap.options.map((opt) => {
                  const isSelected = selected === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(answerResult)}
                      onClick={() => setSelected(opt.id)}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                        isSelected
                          ? 'border-[#0056D2] bg-[#EFF6FF] text-[#0056D2]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.text}
                    </button>
                  );
                })}
              </div>
            </div>

            {answerResult && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
                  answerResult.correct
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-rose-300 bg-rose-50 text-rose-800'
                }`}
              >
                {answerResult.correct ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      {t('recap.correctResult', {
                        xp: answerResult.xpAwarded,
                        coins: answerResult.coinsAwarded,
                      })}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600" />
                    <span>{t('recap.incorrectResult')}</span>
                  </>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              {answerResult ? (
                <GameButton type="button" variant="play" onClick={onClose}>
                  {t('boss.close')}
                </GameButton>
              ) : (
                <GameButton
                  type="button"
                  variant="play"
                  disabled={!selected || submitting}
                  onClick={() => void handleSubmit()}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t('recap.submitButton')}</span>
                </GameButton>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
