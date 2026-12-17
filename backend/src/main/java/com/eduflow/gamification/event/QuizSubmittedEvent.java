package com.eduflow.gamification.event;

import java.util.UUID;

public record QuizSubmittedEvent(
        UUID establishmentId,
        UUID learnerId,
        UUID courseId,
        String sourceKey,
        double scorePercentage,
        boolean passed,
        boolean practiceOnly,
        int questionsAnswered
) {
    public QuizSubmittedEvent(
            UUID establishmentId,
            UUID learnerId,
            UUID courseId,
            String sourceKey,
            double scorePercentage,
            boolean passed,
            boolean practiceOnly
    ) {
        this(establishmentId, learnerId, courseId, sourceKey, scorePercentage, passed, practiceOnly, 1);
    }
}
