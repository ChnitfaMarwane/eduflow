package com.eduflow.proctoring.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.proctoring.api.ProctoringDtos.AnnouncementRequest;
import com.eduflow.proctoring.api.ProctoringDtos.AnnouncementResponse;
import com.eduflow.proctoring.api.ProctoringDtos.GrantExtraTimeRequest;
import com.eduflow.proctoring.api.ProctoringDtos.GrantExtraTimeResponse;
import com.eduflow.proctoring.api.ProctoringDtos.IncidentResponse;
import com.eduflow.proctoring.api.ProctoringDtos.ProctorRoomSnapshotResponse;
import com.eduflow.proctoring.api.ProctoringDtos.ReportIncidentRequest;
import com.eduflow.proctoring.service.ProctoringService;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/proctoring")
@Tag(name = "Live Proctoring & Risk Radar", description = "Anti-cheat incident logging, Green/Amber/Red Risk Radar, similarity & timing indicators, announcements, and extra time")
public class ProctoringController {

    private final ProctoringService proctoringService;

    public ProctoringController(ProctoringService proctoringService) {
        this.proctoringService = proctoringService;
    }

    @PostMapping("/attempts/{attemptId}/incidents")
    @Operation(summary = "Log a timestamped proctoring incident (fullscreen exit, tab switch, focus loss, copy/paste, offline)")
    public ResponseEntity<IncidentResponse> reportIncident(
            @PathVariable UUID attemptId,
            @Valid @RequestBody ReportIncidentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(proctoringService.reportIncident(SecurityUtils.currentUser(), attemptId, request));
    }

    @GetMapping("/exams/{examId}/room")
    @PreAuthorize("hasAnyRole('PROCTOR','INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Get Live Proctor Room snapshot with Risk Score Radar, similarity scores, and abnormal timing indicators")
    public ResponseEntity<ProctorRoomSnapshotResponse> getProctorRoom(@PathVariable UUID examId) {
        return ResponseEntity.ok(proctoringService.getProctorRoom(SecurityUtils.currentUser(), examId));
    }

    @PostMapping("/exams/{examId}/announcements")
    @PreAuthorize("hasAnyRole('PROCTOR','INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Broadcast a live announcement to all candidates in the exam session")
    public ResponseEntity<AnnouncementResponse> sendAnnouncement(
            @PathVariable UUID examId,
            @Valid @RequestBody AnnouncementRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(proctoringService.sendAnnouncement(SecurityUtils.currentUser(), examId, request));
    }

    @PostMapping("/exams/{examId}/extra-time")
    @PreAuthorize("hasAnyRole('PROCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Grant extra time to a specific candidate or the entire exam session in real time")
    public ResponseEntity<GrantExtraTimeResponse> grantExtraTime(
            @PathVariable UUID examId,
            @Valid @RequestBody GrantExtraTimeRequest request
    ) {
        return ResponseEntity.ok(proctoringService.grantExtraTime(SecurityUtils.currentUser(), examId, request));
    }
}
