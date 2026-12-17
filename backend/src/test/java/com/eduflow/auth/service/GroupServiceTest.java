package com.eduflow.auth.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.repository.GroupInstructorRepository;
import com.eduflow.auth.repository.GroupMembershipRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GroupServiceTest {

    @Mock
    private StudentGroupRepository groupRepository;
    @Mock
    private GroupInstructorRepository groupInstructorRepository;
    @Mock
    private GroupMembershipRepository groupMembershipRepository;
    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private GroupService groupService;

    @Test
    void instructorCannotInspectUnassignedGroup() {
        UUID estId = UUID.randomUUID();
        UUID instructorId = UUID.randomUUID();
        UUID otherGroupId = UUID.randomUUID();

        var instructor = new AuthenticatedUser(instructorId, estId, "inst@eduflow.dev", "Instructor", Role.INSTRUCTOR);
        StudentGroup group = new StudentGroup();
        group.setEstablishmentId(estId);
        group.setCode("CS-2026-B");
        group.setName("Cohort B");
        group.setAcademicYear("2026-2027");

        when(groupRepository.findByIdAndEstablishmentId(otherGroupId, estId)).thenReturn(Optional.of(group));
        when(groupInstructorRepository.existsByGroupIdAndInstructorId(otherGroupId, instructorId)).thenReturn(false);

        assertThatThrownBy(() -> groupService.getGroupMembers(instructor, otherGroupId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("assigned groups");
    }

    @Test
    void pedagogicalManagerCanInspectAnyGroupInOwnEstablishment() {
        UUID estId = UUID.randomUUID();
        UUID managerId = UUID.randomUUID();
        UUID groupId = UUID.randomUUID();

        var manager = new AuthenticatedUser(managerId, estId, "mgr@eduflow.dev", "Manager", Role.PEDAGOGICAL_MANAGER);
        StudentGroup group = new StudentGroup();
        group.setEstablishmentId(estId);
        group.setCode("CS-2026-B");
        group.setName("Cohort B");
        group.setAcademicYear("2026-2027");

        when(groupRepository.findByIdAndEstablishmentId(groupId, estId)).thenReturn(Optional.of(group));
        when(groupMembershipRepository.findAllByGroupId(groupId)).thenReturn(List.of());

        var result = groupService.getGroupMembers(manager, groupId);
        assertThat(result.group().code()).isEqualTo("CS-2026-B");
        assertThat(result.members()).isEmpty();
    }
}
