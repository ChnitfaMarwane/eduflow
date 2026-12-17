package com.eduflow.gamification.event;

import java.time.LocalDate;
import java.util.UUID;

public record ActiveMinuteRecordedEvent(
        UUID establishmentId,
        UUID learnerId,
        LocalDate activityDate,
        int totalActiveMinutesToday
) {
}
