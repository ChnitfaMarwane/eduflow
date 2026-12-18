package com.eduflow.curriculum.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.curriculum.api.CurriculumDtos.LessonDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.ModuleDetailResponse;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.service.CourseAuthoringService;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Professor Course Studio endpoints for authoring modules (chapters) and lessons inside a course.
 */
@RestController
@RequestMapping("/api/v1/courses")
@Tag(name = "Course Studio Authoring", description = "Create and update chapters (modules) and lessons")
public class CourseAuthoringController {

    private final CourseAuthoringService authoringService;

    public CourseAuthoringController(CourseAuthoringService authoringService) {
        this.authoringService = authoringService;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ModuleRequest(String title, String description) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record LessonRequest(
            String title,
            String contentMarkdown,
            LessonType lessonType,
            Integer estimatedMinutes,
            List<String> keyTakeaways
    ) {
    }

    @PostMapping("/{courseId}/modules")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Add a chapter (module) to a course")
    public ResponseEntity<ModuleDetailResponse> createModule(
            @PathVariable UUID courseId,
            @RequestBody ModuleRequest request
    ) {
        ModuleDetailResponse created = authoringService.createModule(
                SecurityUtils.currentUser(),
                courseId,
                request != null ? request.title() : null,
                request != null ? request.description() : null
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{courseId}/modules/{moduleId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Update a chapter's title or description")
    public ResponseEntity<ModuleDetailResponse> updateModule(
            @PathVariable UUID courseId,
            @PathVariable UUID moduleId,
            @RequestBody ModuleRequest request
    ) {
        return ResponseEntity.ok(authoringService.updateModule(
                SecurityUtils.currentUser(),
                courseId,
                moduleId,
                request != null ? request.title() : null,
                request != null ? request.description() : null
        ));
    }

    @PostMapping("/{courseId}/modules/{moduleId}/lessons")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Add a lesson to a chapter")
    public ResponseEntity<LessonDetailResponse> createLesson(
            @PathVariable UUID courseId,
            @PathVariable UUID moduleId,
            @RequestBody LessonRequest request
    ) {
        LessonDetailResponse created = authoringService.createLesson(
                SecurityUtils.currentUser(),
                courseId,
                moduleId,
                request != null ? request.title() : null,
                request != null ? request.contentMarkdown() : null,
                request != null ? request.lessonType() : null,
                request != null ? request.estimatedMinutes() : null,
                request != null ? request.keyTakeaways() : null
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{courseId}/modules/{moduleId}/lessons/{lessonId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Update a lesson's content, type, duration, or key takeaways")
    public ResponseEntity<LessonDetailResponse> updateLesson(
            @PathVariable UUID courseId,
            @PathVariable UUID moduleId,
            @PathVariable UUID lessonId,
            @RequestBody LessonRequest request
    ) {
        return ResponseEntity.ok(authoringService.updateLesson(
                SecurityUtils.currentUser(),
                courseId,
                moduleId,
                lessonId,
                request != null ? request.title() : null,
                request != null ? request.contentMarkdown() : null,
                request != null ? request.lessonType() : null,
                request != null ? request.estimatedMinutes() : null,
                request != null ? request.keyTakeaways() : null
        ));
    }
}
