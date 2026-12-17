package com.eduflow.auth.service;

import com.eduflow.auth.api.AuthDtos.GroupMemberResponse;
import com.eduflow.auth.api.AuthDtos.GroupMembersDetailResponse;
import com.eduflow.auth.api.AuthDtos.StudentGroupResponse;
import com.eduflow.auth.domain.GroupInstructor;
import com.eduflow.auth.domain.GroupMembership;
import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.GroupInstructorRepository;
import com.eduflow.auth.repository.GroupMembershipRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ResourceNotFoundException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Enforces strict multi-tenant establishment scoping AND instructor group isolation:
 * an INSTRUCTOR may only inspect groups and learner data belonging to their own assigned groups.
 */
@Service
public class GroupService {

    private final StudentGroupRepository groupRepository;
    private final GroupInstructorRepository groupInstructorRepository;
    private final GroupMembershipRepository groupMembershipRepository;
    private final UserRepository userRepository;

    public GroupService(
            StudentGroupRepository groupRepository,
            GroupInstructorRepository groupInstructorRepository,
            GroupMembershipRepository groupMembershipRepository,
            UserRepository userRepository
    ) {
        this.groupRepository = groupRepository;
        this.groupInstructorRepository = groupInstructorRepository;
        this.groupMembershipRepository = groupMembershipRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<StudentGroupResponse> listAccessibleGroups(AuthenticatedUser principal) {
        List<StudentGroup> groups;
        if (principal.role() == Role.ADMIN || principal.role() == Role.PEDAGOGICAL_MANAGER || principal.role() == Role.PROCTOR) {
            groups = groupRepository.findAllByEstablishmentIdOrderByCodeAsc(principal.establishmentId());
        } else if (principal.role() == Role.INSTRUCTOR) {
            List<UUID> assignedGroupIds = groupInstructorRepository.findAllByInstructorId(principal.userId())
                    .stream()
                    .map(GroupInstructor::getGroupId)
                    .toList();
            groups = assignedGroupIds.isEmpty()
                    ? List.of()
                    : groupRepository.findAllByIdInAndEstablishmentIdOrderByCodeAsc(assignedGroupIds, principal.establishmentId());
        } else {
            List<UUID> learnerGroupIds = groupMembershipRepository.findAllByLearnerId(principal.userId())
                    .stream()
                    .map(GroupMembership::getGroupId)
                    .toList();
            groups = learnerGroupIds.isEmpty()
                    ? List.of()
                    : groupRepository.findAllByIdInAndEstablishmentIdOrderByCodeAsc(learnerGroupIds, principal.establishmentId());
        }

        return groups.stream()
                .map(g -> new StudentGroupResponse(
                        g.getId(),
                        g.getCode(),
                        g.getName(),
                        g.getAcademicYear(),
                        groupMembershipRepository.findAllByGroupId(g.getId()).size()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public GroupMembersDetailResponse getGroupMembers(AuthenticatedUser principal, UUID groupId) {
        StudentGroup group = groupRepository.findByIdAndEstablishmentId(groupId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("StudentGroup", groupId));

        assertInstructorCanAccessGroup(principal, groupId);

        List<GroupMembership> memberships = groupMembershipRepository.findAllByGroupId(groupId);
        List<UUID> learnerIds = memberships.stream().map(GroupMembership::getLearnerId).toList();
        Map<UUID, User> usersById = learnerIds.isEmpty()
                ? Map.of()
                : userRepository.findAllByIdInAndEstablishmentId(learnerIds, principal.establishmentId())
                        .stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));

        List<GroupMemberResponse> members = memberships.stream()
                .filter(m -> usersById.containsKey(m.getLearnerId()))
                .map(m -> {
                    User u = usersById.get(m.getLearnerId());
                    return new GroupMemberResponse(
                            u.getId(),
                            u.getEmail(),
                            u.getFullName(),
                            u.getPreferredLanguage(),
                            m.getJoinedAt()
                    );
                })
                .toList();

        return new GroupMembersDetailResponse(
                new StudentGroupResponse(group.getId(), group.getCode(), group.getName(), group.getAcademicYear(), members.size()),
                members
        );
    }

    public void assertInstructorCanAccessGroup(AuthenticatedUser principal, UUID groupId) {
        if (principal.role() == Role.ADMIN || principal.role() == Role.PEDAGOGICAL_MANAGER || principal.role() == Role.PROCTOR) {
            return;
        }
        if (principal.role() == Role.INSTRUCTOR) {
            boolean assigned = groupInstructorRepository.existsByGroupIdAndInstructorId(groupId, principal.userId());
            if (!assigned) {
                throw new AccessDeniedException("Instructors can only access data belonging to their assigned groups.");
            }
            return;
        }
        throw new AccessDeniedException("Only assigned instructors or managers may access group rosters.");
    }

    @Transactional(readOnly = true)
    public Set<UUID> getLearnerIdsAccessibleByInstructor(AuthenticatedUser principal) {
        List<UUID> groupIds = groupInstructorRepository.findAllByInstructorId(principal.userId())
                .stream()
                .map(GroupInstructor::getGroupId)
                .toList();
        return groupIds.stream()
                .flatMap(gid -> groupMembershipRepository.findAllByGroupId(gid).stream())
                .map(GroupMembership::getLearnerId)
                .collect(Collectors.toSet());
    }
}
