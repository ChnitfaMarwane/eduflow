package com.eduflow.auth.api;

import com.eduflow.auth.api.AuthDtos.GroupMembersDetailResponse;
import com.eduflow.auth.api.AuthDtos.StudentGroupResponse;
import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.auth.service.GroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/groups")
@Tag(name = "Student Groups", description = "Multi-tenant student groups with strict instructor group isolation")
public class GroupController {

    private final GroupService groupService;

    public GroupController(GroupService groupService) {
        this.groupService = groupService;
    }

    @GetMapping
    @Operation(summary = "List groups accessible to the current user (instructors see only their assigned groups)")
    public ResponseEntity<List<StudentGroupResponse>> listGroups() {
        return ResponseEntity.ok(groupService.listAccessibleGroups(SecurityUtils.currentUser()));
    }

    @GetMapping("/{groupId}/members")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN','PROCTOR')")
    @Operation(summary = "Inspect members of a specific group (enforces instructor group isolation)")
    public ResponseEntity<GroupMembersDetailResponse> getMembers(@PathVariable UUID groupId) {
        return ResponseEntity.ok(groupService.getGroupMembers(SecurityUtils.currentUser(), groupId));
    }
}
