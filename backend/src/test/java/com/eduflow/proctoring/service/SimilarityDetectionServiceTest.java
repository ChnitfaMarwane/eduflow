package com.eduflow.proctoring.service;

import com.eduflow.proctoring.domain.RiskLevel;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SimilarityDetectionServiceTest {

    private final SimilarityDetectionService service = new SimilarityDetectionService();

    @Test
    @DisplayName("Detects high n-gram cosine similarity on near-identical responses and low similarity on distinct ones")
    void computesCosineSimilarityAccurately() {
        String a = "A cycle in a directed graph creates circular dependencies so topological sorting cannot order vertices.";
        String b = "A cycle in a directed graph creates circular dependencies so topological sorting cannot order nodes.";
        String c = "Hash maps achieve constant lookup time using buckets and uniform hashing functions.";

        double nearSim = service.computeTextCosineSimilarity(a, b);
        double distinctSim = service.computeTextCosineSimilarity(a, c);

        assertThat(nearSim).isGreaterThan(0.75);
        assertThat(distinctSim).isLessThan(0.15);
        assertThat(service.computeTextCosineSimilarity(a, a)).isEqualTo(1.0);
    }

    @Test
    @DisplayName("Flags suspiciously fast answers and statistical timing outliers")
    void flagsAbnormalResponseTimes() {
        List<Long> cohort = List.of(15_000L, 18_000L, 16_000L, 20_000L, 17_500L, 19_000L);
        List<Long> suspicious = List.of(1_200L, 17_000L, 800L);

        assertThat(service.countAbnormalResponseTimes(suspicious, cohort)).isEqualTo(2);
    }

    @Test
    @DisplayName("Computes composite Risk Score mapping cleanly to GREEN, AMBER, and RED levels")
    void computesCompositeRiskLevels() {
        int green = service.computeRiskScore(0, 1, 0, 0.10);
        int amber = service.computeRiskScore(1, 1, 1, 0.20);
        int red = service.computeRiskScore(2, 0, 1, 0.88);

        assertThat(RiskLevel.fromScore(green)).isEqualTo(RiskLevel.GREEN);
        assertThat(RiskLevel.fromScore(amber)).isEqualTo(RiskLevel.AMBER);
        assertThat(RiskLevel.fromScore(red)).isEqualTo(RiskLevel.RED);
        assertThat(red).isLessThanOrEqualTo(100);
    }
}
