package com.eduflow.proctoring.service;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Requirement C8 (CDC3 + SPEC precedence rule #3):
 * 1. Similarity detection between submissions via character/word n-gram cosine similarity.
 * 2. Abnormal response-time statistical indicators (suspiciously fast answers & cohort z-score anomalies).
 */
@Service
public class SimilarityDetectionService {

    private static final int WORD_SHINGLE_SIZE = 3;
    private static final long SUSPICIOUSLY_FAST_MS = 2_500L;

    /**
     * Computes cosine similarity in [0.0, 1.0] between two normalized text/code submissions
     * using word n-grams (falling back to 1-grams for short answers).
     */
    public double computeTextCosineSimilarity(String textA, String textB) {
        if (textA == null || textB == null) return 0.0;
        String normA = normalize(textA);
        String normB = normalize(textB);
        if (normA.isEmpty() || normB.isEmpty()) return 0.0;
        if (normA.equals(normB)) return 1.0;

        Map<String, Integer> vecA = buildNgramVector(normA);
        Map<String, Integer> vecB = buildNgramVector(normB);

        double dot = 0.0;
        for (Map.Entry<String, Integer> entry : vecA.entrySet()) {
            Integer bVal = vecB.get(entry.getKey());
            if (bVal != null) {
                dot += entry.getValue() * bVal;
            }
        }
        double normMagA = Math.sqrt(vecA.values().stream().mapToDouble(v -> (double) v * v).sum());
        double normMagB = Math.sqrt(vecB.values().stream().mapToDouble(v -> (double) v * v).sum());
        if (normMagA == 0.0 || normMagB == 0.0) return 0.0;

        return Math.round((dot / (normMagA * normMagB)) * 1000.0) / 1000.0;
    }

    /**
     * Counts abnormal response-time flags across a candidate's answers given cohort timing statistics.
     * Flags answers faster than SUSPICIOUSLY_FAST_MS (>0ms recorded) OR faster than (cohortMean - 2*stdDev).
     */
    public int countAbnormalResponseTimes(List<Long> candidateTimesMs, List<Long> cohortTimesMs) {
        if (candidateTimesMs == null || candidateTimesMs.isEmpty()) return 0;

        double mean = 0.0;
        double stdDev = 0.0;
        List<Long> validCohort = cohortTimesMs == null ? List.of() : cohortTimesMs.stream().filter(t -> t != null && t > 0).toList();
        if (validCohort.size() >= 4) {
            mean = validCohort.stream().mapToDouble(Long::doubleValue).average().orElse(0.0);
            double finalMean = mean;
            double variance = validCohort.stream().mapToDouble(t -> Math.pow(t - finalMean, 2)).average().orElse(0.0);
            stdDev = Math.sqrt(variance);
        }

        double lowerOutlierThreshold = (stdDev > 0 && mean > 2 * stdDev) ? (mean - 2.0 * stdDev) : 0.0;
        int flags = 0;
        for (Long ms : candidateTimesMs) {
            if (ms == null || ms <= 0) continue;
            if (ms < SUSPICIOUSLY_FAST_MS || (lowerOutlierThreshold > 0 && ms < lowerOutlierThreshold)) {
                flags++;
            }
        }
        return flags;
    }

    /**
     * Transparent composite Risk Score (0-100) combining incidents, abnormal response timing, and similarity.
     */
    public int computeRiskScore(int highIncidents, int mediumIncidents, int abnormalTimingCount, double maxSimilarityScore) {
        int score = 0;
        score += highIncidents * 20;
        score += mediumIncidents * 10;
        score += abnormalTimingCount * 12;
        if (maxSimilarityScore >= 0.85) {
            score += 40;
        } else if (maxSimilarityScore >= 0.65) {
            score += 22;
        } else if (maxSimilarityScore >= 0.45) {
            score += 10;
        }
        return Math.min(100, score);
    }

    private String normalize(String text) {
        return text.toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{N}\\s]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private Map<String, Integer> buildNgramVector(String normalized) {
        String[] tokens = normalized.split(" ");
        Map<String, Integer> freq = new HashMap<>();
        int n = tokens.length >= WORD_SHINGLE_SIZE ? WORD_SHINGLE_SIZE : 1;
        for (int i = 0; i <= tokens.length - n; i++) {
            StringBuilder sb = new StringBuilder();
            for (int j = 0; j < n; j++) {
                if (j > 0) sb.append(' ');
                sb.append(tokens[i + j]);
            }
            freq.merge(sb.toString(), 1, Integer::sum);
        }
        return freq;
    }
}
