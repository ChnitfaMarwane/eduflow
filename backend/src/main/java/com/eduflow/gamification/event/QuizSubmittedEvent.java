package com.eduflow.gamification.event;

import java.util.UUID;

public record QuizSubmittedEvent(
        UUID establishmentId,
        UUID learnerId,
        UUID courseId,
        String sourceKey,
        double scorePercentage,
        boolean passed,
        boolean practiceOnly
) {
}
