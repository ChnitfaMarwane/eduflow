package com.eduflow.exam.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.exam.api.ExamDtos.AccommodationResponse;
import com.eduflow.exam.api.ExamDtos.BatchSaveAnswersRequest;
import com.eduflow.exam.api.ExamDtos.CreateExamRequest;
import com.eduflow.exam.api.ExamDtos.CreateQuestionRequest;
import com.eduflow.exam.api.ExamDtos.ExamAttemptSessionResponse;
import com.eduflow.exam.api.ExamDtos.ExamSummaryResponse;
import com.eduflow.exam.api.ExamDtos.QuestionBankResponse;
import com.eduflow.exam.api.ExamDtos.SaveAnswerAckResponse;
import com.eduflow.exam.api.ExamDtos.SaveAnswerRequest;
import com.eduflow.exam.api.ExamDtos.SetAccommodationRequest;
import com.eduflow.exam.service.ExamService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Exams & Question Bank", description = "High-stakes exam engine with AES-GCM encrypted subjects, authoritative server timer, and Redis answer write-buffer")
public class ExamController {

    private final ExamService examService;

    public ExamController(ExamService examService) {
        this.examService = examService;
    }

    @GetMapping("/questions")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "List question bank items for a course")
    public ResponseEntity<List<QuestionBankResponse>> listQuestions(@RequestParam UUID courseId) {
        return ResponseEntity.ok(examService.listQuestions(SecurityUtils.currentUser(), courseId));
    }

    @PostMapping("/questions")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create a question bank item")
    public ResponseEntity<QuestionBankResponse> createQuestion(@Valid @RequestBody CreateQuestionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(examService.createQuestion(SecurityUtils.currentUser(), request));
    }

    @GetMapping("/exams")
    @Operation(summary = "List exams available in the user's establishment")
    public ResponseEntity<List<ExamSummaryResponse>> listExams(@RequestParam(required = false) UUID courseId) {
        return ResponseEntity.ok(examService.listExams(SecurityUtils.currentUser(), courseId));
    }

    @PostMapping("/exams")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create an exam with AES-256-GCM at-rest subject encryption and weighted draw policy")
    public ResponseEntity<ExamSummaryResponse> createExam(@Valid @RequestBody CreateExamRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(examService.createExam(SecurityUtils.currentUser(), request));
    }

    @GetMapping("/exams/{examId}/accommodations")
    @PreAuthorize("hasAnyRole('PROCTOR','INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "List candidate extra-time accommodations for an exam")
    public ResponseEntity<List<AccommodationResponse>> listAccommodations(@PathVariable UUID examId) {
        return ResponseEntity.ok(examService.listAccommodations(SecurityUtils.currentUser(), examId));
    }

    @PostMapping("/exams/{examId}/accommodations")
    @PreAuthorize("hasAnyRole('PROCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Configure extra-time accommodation for a candidate with disabilities")
    public ResponseEntity<AccommodationResponse> setAccommodation(
            @PathVariable UUID examId,
            @Valid @RequestBody SetAccommodationRequest request
    ) {
        return ResponseEntity.ok(examService.setAccommodation(SecurityUtils.currentUser(), examId, request));
    }

    @PostMapping("/exams/{examId}/attempts/start")
    @Operation(summary = "Start or resume the candidate's single exam attempt (restores shuffled order & answers without resetting timer)")
    public ResponseEntity<ExamAttemptSessionResponse> startOrResume(@PathVariable UUID examId) {
        return ResponseEntity.ok(examService.startOrResumeAttempt(SecurityUtils.currentUser(), examId));
    }

    @PutMapping("/exam-attempts/{attemptId}/answers")
    @Operation(summary = "Buffer a single exam answer into Redis AOF (<200ms p95)")
    public ResponseEntity<SaveAnswerAckResponse> saveAnswer(
            @PathVariable UUID attemptId,
            @Valid @RequestBody SaveAnswerRequest request
    ) {
        return ResponseEntity.ok(examService.saveSingleAnswer(SecurityUtils.currentUser(), attemptId, request));
    }

    @PostMapping("/exam-attempts/{attemptId}/answers/batch")
    @Operation(summary = "Resync a batch of offline-queued answers cleanly with zero data loss")
    public ResponseEntity<SaveAnswerAckResponse> saveAnswersBatch(
            @PathVariable UUID attemptId,
            @Valid @RequestBody BatchSaveAnswersRequest request
    ) {
        return ResponseEntity.ok(examService.saveAnswersBatch(SecurityUtils.currentUser(), attemptId, request));
    }

    @PostMapping("/exam-attempts/{attemptId}/submit")
    @Operation(summary = "Synchronously flush Redis buffer, finalize attempt, and run auto-grading")
    public ResponseEntity<ExamAttemptSessionResponse> submit(@PathVariable UUID attemptId) {
        return ResponseEntity.ok(examService.submitAttempt(SecurityUtils.currentUser(), attemptId));
    }
}
