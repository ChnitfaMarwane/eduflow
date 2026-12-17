package com.eduflow.gamification.event;

import java.util.UUID;

public record LessonCompletedEvent(
        UUID establishmentId,
        UUID learnerId,
        UUID courseId,
        UUID moduleId,
        UUID lessonId,
        String lessonStableKey,
        boolean skippedByBoss
) {
}
