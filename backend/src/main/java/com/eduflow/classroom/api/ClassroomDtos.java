package com.eduflow.classroom.api;

import com.eduflow.classroom.domain.ClassroomStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class ClassroomDtos {

    private ClassroomDtos() {
    }

    public record CreateClassroomRequest(
            @NotNull UUID courseId,
            UUID groupId,
            @NotBlank @Size(max = 255) String title,
            @Size(max = 2000) String description,
            @NotNull Instant scheduledStart,
            Instant scheduledEnd,
            @Size(max = 255) String jitsiDomain
    ) {
    }

    public record ClassroomResponse(
            UUID id,
            UUID courseId,
            String courseCode,
            String courseTitle,
            UUID groupId,
            String groupName,
            UUID hostInstructorId,
            String hostInstructorName,
            String title,
            String description,
            String roomSlug,
            String jitsiDomain,
            ClassroomStatus status,
            Instant scheduledStart,
            Instant scheduledEnd,
            Instant startedAt,
            Instant endedAt,
            long activeParticipantsCount,
            Instant createdAt
    ) {
    }

    public record AttendanceEntryResponse(
            UUID id,
            UUID classroomId,
            UUID learnerId,
            String learnerName,
            String learnerEmail,
            Instant joinedAt,
            Instant leftAt,
            int durationSeconds
    ) {
    }
}
