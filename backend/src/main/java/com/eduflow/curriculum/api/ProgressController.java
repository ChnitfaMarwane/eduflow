package com.eduflow.curriculum.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.curriculum.api.CurriculumDtos.LessonProgressResponse;
import com.eduflow.curriculum.api.CurriculumDtos.UpdateLessonProgressRequest;
import com.eduflow.curriculum.service.ProgressService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/progress")
@Tag(name = "Lesson Progress", description = "Track lesson status, cumulative active time, exact video playback resume position, and scores")
public class ProgressController {

    private final ProgressService progressService;

    public ProgressController(ProgressService progressService) {
        this.progressService = progressService;
    }

    @PutMapping("/lessons/{lessonId}")
    @Operation(summary = "Update learner progress, cumulative active seconds, video resume position, and optional score")
    public ResponseEntity<LessonProgressResponse> updateLessonProgress(
            @PathVariable UUID lessonId,
            @Valid @RequestBody UpdateLessonProgressRequest request
    ) {
        return ResponseEntity.ok(progressService.updateLessonProgress(SecurityUtils.currentUser(), lessonId, request));
    }

    @GetMapping("/courses/{courseId}")
    @Operation(summary = "List the authenticated learner's lesson progress within a course")
    public ResponseEntity<List<LessonProgressResponse>> getCourseProgress(@PathVariable UUID courseId) {
        return ResponseEntity.ok(progressService.getCourseProgress(SecurityUtils.currentUser(), courseId));
    }
}
