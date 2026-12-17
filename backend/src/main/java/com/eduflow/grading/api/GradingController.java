package com.eduflow.grading.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.grading.api.GradingDtos.GradeFormulaResponse;
import com.eduflow.grading.api.GradingDtos.RectificationResponse;
import com.eduflow.grading.api.GradingDtos.RectifyGradeRequest;
import com.eduflow.grading.api.GradingDtos.SubmissionGradeRow;
import com.eduflow.grading.api.GradingDtos.SubmitReviewRequest;
import com.eduflow.grading.api.GradingDtos.UpdateGradeFormulaRequest;
import com.eduflow.grading.service.GradingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/grading")
@Tag(name = "Grading & Governance", description = "Double-blind grading, arbitration, jury validation, weighted course formulas, and strictly audited grade rectifications")
public class GradingController {

    private final GradingService gradingService;

    public GradingController(GradingService gradingService) {
        this.gradingService = gradingService;
    }

    @GetMapping("/exams/{examId}/submissions")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "List exam submissions for grading (enforces instructor group isolation)")
    public ResponseEntity<List<SubmissionGradeRow>> listSubmissions(@PathVariable UUID examId) {
        return ResponseEntity.ok(gradingService.listExamSubmissions(SecurityUtils.currentUser(), examId));
    }

    @PostMapping("/attempts/{attemptId}/reviews")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Submit a manual, double-blind (GRADER_1/GRADER_2), or ARBITRATOR review")
    public ResponseEntity<SubmissionGradeRow> submitReview(
            @PathVariable UUID attemptId,
            @Valid @RequestBody SubmitReviewRequest request
    ) {
        return ResponseEntity.ok(gradingService.submitReview(SecurityUtils.currentUser(), attemptId, request));
    }

    @PostMapping("/exams/{examId}/jury-validate")
    @PreAuthorize("hasAnyRole('PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Run jury validation and publish final exam grades")
    public ResponseEntity<Map<String, Object>> juryValidateAndPublish(@PathVariable UUID examId) {
        return ResponseEntity.ok(gradingService.juryValidateAndPublish(SecurityUtils.currentUser(), examId));
    }

    @PostMapping("/attempts/{attemptId}/rectifications")
    @PreAuthorize("hasAnyRole('PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Rectify a published grade with a mandatory immutable audit log entry")
    public ResponseEntity<RectificationResponse> rectifyGrade(
            @PathVariable UUID attemptId,
            @Valid @RequestBody RectifyGradeRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(gradingService.rectifyPublishedGrade(SecurityUtils.currentUser(), attemptId, request));
    }

    @GetMapping("/exams/{examId}/rectifications")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "List immutable grade rectification audit trail for an exam")
    public ResponseEntity<List<RectificationResponse>> listRectifications(@PathVariable UUID examId) {
        return ResponseEntity.ok(gradingService.listRectifications(SecurityUtils.currentUser(), examId));
    }

    @GetMapping("/courses/{courseId}/formula")
    @Operation(summary = "Get weighted final course grade formula")
    public ResponseEntity<GradeFormulaResponse> getCourseFormula(@PathVariable UUID courseId) {
        return ResponseEntity.ok(gradingService.getCourseFormula(SecurityUtils.currentUser(), courseId));
    }

    @PutMapping("/courses/{courseId}/formula")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Configure weighted final course grade formula (weights must sum to 1.0)")
    public ResponseEntity<GradeFormulaResponse> updateCourseFormula(
            @PathVariable UUID courseId,
            @Valid @RequestBody UpdateGradeFormulaRequest request
    ) {
        return ResponseEntity.ok(gradingService.updateCourseFormula(SecurityUtils.currentUser(), courseId, request));
    }
}
