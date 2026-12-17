package com.eduflow.classroom.repository;

import com.eduflow.classroom.domain.ClassroomStatus;
import com.eduflow.classroom.domain.VirtualClassroom;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VirtualClassroomRepository extends JpaRepository<VirtualClassroom, UUID> {
    Optional<VirtualClassroom> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    boolean existsByRoomSlug(String roomSlug);
    List<VirtualClassroom> findAllByEstablishmentIdOrderByScheduledStartDesc(UUID establishmentId);
    List<VirtualClassroom> findAllByEstablishmentIdAndCourseIdOrderByScheduledStartDesc(UUID establishmentId, UUID courseId);
    List<VirtualClassroom> findAllByEstablishmentIdAndStatusOrderByScheduledStartDesc(UUID establishmentId, ClassroomStatus status);
    List<VirtualClassroom> findAllByEstablishmentIdAndCourseIdAndStatusOrderByScheduledStartDesc(
            UUID establishmentId,
            UUID courseId,
            ClassroomStatus status
    );
}
