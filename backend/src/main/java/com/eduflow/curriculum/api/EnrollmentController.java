package com.eduflow.curriculum.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.curriculum.api.CurriculumDtos.BulkCsvEnrollmentRequest;
import com.eduflow.curriculum.api.CurriculumDtos.BulkCsvEnrollmentResponse;
import com.eduflow.curriculum.api.CurriculumDtos.EnrollRequest;
import com.eduflow.curriculum.api.CurriculumDtos.EnrollmentResponse;
import com.eduflow.curriculum.api.CurriculumDtos.RedeemAccessCodeRequest;
import com.eduflow.curriculum.service.EnrollmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/enrollments")
@Tag(name = "Enrollments", description = "Individual enrollment, access codes, quotas/waitlists, and group CSV import")
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    public EnrollmentController(EnrollmentService enrollmentService) {
        this.enrollmentService = enrollmentService;
    }

    @GetMapping("/me")
    @Operation(summary = "List the authenticated learner's active, waitlisted, and completed enrollments")
    public ResponseEntity<List<EnrollmentResponse>> myEnrollments() {
        return ResponseEntity.ok(enrollmentService.listMyEnrollments(SecurityUtils.currentUser()));
    }

    @PostMapping
    @Operation(summary = "Enroll individually in a published course (automatically waitlisted if quota is full)")
    public ResponseEntity<EnrollmentResponse> enroll(@Valid @RequestBody EnrollRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(enrollmentService.enrollIndividual(SecurityUtils.currentUser(), request.courseId()));
    }

    @PostMapping("/redeem-code")
    @Operation(summary = "Enroll in a course by redeeming an access code")
    public ResponseEntity<EnrollmentResponse> redeemCode(@Valid @RequestBody RedeemAccessCodeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(enrollmentService.redeemAccessCode(SecurityUtils.currentUser(), request.accessCode()));
    }

    @DeleteMapping("/{courseId}")
    @Operation(summary = "Drop enrollment from a course (auto-promotes oldest waitlisted learner)")
    public ResponseEntity<Void> drop(@PathVariable UUID courseId) {
        enrollmentService.dropEnrollment(SecurityUtils.currentUser(), courseId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/import-csv")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Bulk import learners into a group and course via CSV (enforces instructor group isolation)")
    public ResponseEntity<BulkCsvEnrollmentResponse> importCsv(@Valid @RequestBody BulkCsvEnrollmentRequest request) {
        return ResponseEntity.ok(enrollmentService.importCsvForGroup(SecurityUtils.currentUser(), request));
    }
}
