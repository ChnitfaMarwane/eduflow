package com.eduflow.auth.repository;

import com.eduflow.auth.domain.GroupInstructor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface GroupInstructorRepository extends JpaRepository<GroupInstructor, UUID> {
    List<GroupInstructor> findAllByInstructorId(UUID instructorId);
    boolean existsByGroupIdAndInstructorId(UUID groupId, UUID instructorId);
}
