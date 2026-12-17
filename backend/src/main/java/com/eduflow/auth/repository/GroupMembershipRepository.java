package com.eduflow.auth.repository;

import com.eduflow.auth.domain.GroupMembership;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface GroupMembershipRepository extends JpaRepository<GroupMembership, UUID> {
    List<GroupMembership> findAllByGroupId(UUID groupId);
    List<GroupMembership> findAllByLearnerId(UUID learnerId);
    boolean existsByGroupIdAndLearnerId(UUID groupId, UUID learnerId);
}
