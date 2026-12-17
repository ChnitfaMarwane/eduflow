package com.eduflow.gamification.event;

import java.util.UUID;

public record FinalBossDefeatedEvent(
        UUID establishmentId,
        UUID learnerId,
        UUID courseId,
        UUID bossId,
        double scorePercentage,
        boolean ambushWon
) {
}
