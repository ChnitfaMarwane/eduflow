package com.eduflow.classroom.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.classroom.api.ClassroomDtos.AttendanceEntryResponse;
import com.eduflow.classroom.api.ClassroomDtos.ClassroomResponse;
import com.eduflow.classroom.api.ClassroomDtos.CreateClassroomRequest;
import com.eduflow.classroom.domain.ClassroomStatus;
import com.eduflow.classroom.service.ClassroomService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/classrooms")
@Tag(name = "Virtual Classrooms", description = "Jitsi Meet virtual classroom scheduling, live lifecycle, and attendance tracking")
public class ClassroomController {

    private final ClassroomService classroomService;

    public ClassroomController(ClassroomService classroomService) {
        this.classroomService = classroomService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Schedule a virtual classroom session with auto-generated Jitsi room slug")
    public ResponseEntity<ClassroomResponse> scheduleClassroom(@Valid @RequestBody CreateClassroomRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(classroomService.scheduleClassroom(SecurityUtils.currentUser(), request));
    }

    @GetMapping
    @Operation(summary = "List virtual classrooms for the authenticated user's establishment")
    public ResponseEntity<List<ClassroomResponse>> listClassrooms(
            @RequestParam(required = false) UUID courseId,
            @RequestParam(required = false) ClassroomStatus status
    ) {
        return ResponseEntity.ok(classroomService.listClassrooms(SecurityUtils.currentUser(), courseId, status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get details of a single virtual classroom")
    public ResponseEntity<ClassroomResponse> getClassroom(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.getClassroom(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/{id}/start")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Start a scheduled virtual classroom (SCHEDULED -> LIVE)")
    public ResponseEntity<ClassroomResponse> startClassroom(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.startClassroom(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/{id}/end")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "End a live virtual classroom (LIVE -> ENDED) and close open attendance sessions")
    public ResponseEntity<ClassroomResponse> endClassroom(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.endClassroom(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/{id}/attendance/join")
    @Operation(summary = "Record authenticated user joining a virtual classroom")
    public ResponseEntity<AttendanceEntryResponse> joinAttendance(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.recordJoin(SecurityUtils.currentUser(), id));
    }

    @PostMapping("/{id}/attendance/leave")
    @Operation(summary = "Record authenticated user leaving a virtual classroom and compute duration")
    public ResponseEntity<AttendanceEntryResponse> leaveAttendance(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.recordLeave(SecurityUtils.currentUser(), id));
    }

    @GetMapping("/{id}/attendance")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "View classroom attendance log with learner identity, timestamps, and duration")
    public ResponseEntity<List<AttendanceEntryResponse>> getAttendance(@PathVariable UUID id) {
        return ResponseEntity.ok(classroomService.getAttendance(SecurityUtils.currentUser(), id));
    }
}
