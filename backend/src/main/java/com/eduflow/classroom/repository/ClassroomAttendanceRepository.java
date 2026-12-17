package com.eduflow.classroom.repository;

import com.eduflow.classroom.domain.ClassroomAttendance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassroomAttendanceRepository extends JpaRepository<ClassroomAttendance, UUID> {
    List<ClassroomAttendance> findAllByClassroomIdAndEstablishmentIdOrderByJoinedAtDesc(UUID classroomId, UUID establishmentId);
    List<ClassroomAttendance> findAllByClassroomIdAndLeftAtIsNull(UUID classroomId);
    Optional<ClassroomAttendance> findFirstByClassroomIdAndLearnerIdAndLeftAtIsNullOrderByJoinedAtDesc(UUID classroomId, UUID learnerId);
    Optional<ClassroomAttendance> findFirstByClassroomIdAndLearnerIdOrderByJoinedAtDesc(UUID classroomId, UUID learnerId);
    long countByClassroomIdAndLeftAtIsNull(UUID classroomId);
}
