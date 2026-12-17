package com.eduflow.gamification.event;

import java.util.UUID;

public record ChapterBossDefeatedEvent(
        UUID establishmentId,
        UUID learnerId,
        UUID courseId,
        UUID moduleId,
        UUID bossId,
        double scorePercentage,
        boolean fastTrack,
        int skippedLessonsCount,
        boolean ambushWon
) {
}
