package com.eduflow.classroom.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "virtual_classrooms")
public class VirtualClassroom extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "group_id")
    private UUID groupId;

    @Column(name = "host_instructor_id", nullable = false)
    private UUID hostInstructorId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "room_slug", nullable = false, unique = true, length = 128)
    private String roomSlug;

    @Column(name = "jitsi_domain", nullable = false, length = 255)
    private String jitsiDomain = "meet.jit.si";

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 24)
    private ClassroomStatus status = ClassroomStatus.SCHEDULED;

    @Column(name = "scheduled_start", nullable = false)
    private Instant scheduledStart;

    @Column(name = "scheduled_end")
    private Instant scheduledEnd;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    public UUID getCourseId() {
        return courseId;
    }

    public void setCourseId(UUID courseId) {
        this.courseId = courseId;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public void setGroupId(UUID groupId) {
        this.groupId = groupId;
    }

    public UUID getHostInstructorId() {
        return hostInstructorId;
    }

    public void setHostInstructorId(UUID hostInstructorId) {
        this.hostInstructorId = hostInstructorId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getRoomSlug() {
        return roomSlug;
    }

    public void setRoomSlug(String roomSlug) {
        this.roomSlug = roomSlug;
    }

    public String getJitsiDomain() {
        return jitsiDomain;
    }

    public void setJitsiDomain(String jitsiDomain) {
        this.jitsiDomain = jitsiDomain;
    }

    public ClassroomStatus getStatus() {
        return status;
    }

    public void setStatus(ClassroomStatus status) {
        this.status = status;
    }

    public Instant getScheduledStart() {
        return scheduledStart;
    }

    public void setScheduledStart(Instant scheduledStart) {
        this.scheduledStart = scheduledStart;
    }

    public Instant getScheduledEnd() {
        return scheduledEnd;
    }

    public void setScheduledEnd(Instant scheduledEnd) {
        this.scheduledEnd = scheduledEnd;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public void setEndedAt(Instant endedAt) {
        this.endedAt = endedAt;
    }
}
