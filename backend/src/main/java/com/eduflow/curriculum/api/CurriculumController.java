package com.eduflow.curriculum.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.curriculum.api.CurriculumDtos.CourseDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.CourseSummaryResponse;
import com.eduflow.curriculum.api.CurriculumDtos.CreateCourseRequest;
import com.eduflow.curriculum.api.CurriculumDtos.CreateCurriculumRequest;
import com.eduflow.curriculum.api.CurriculumDtos.CurriculumSummaryResponse;
import com.eduflow.curriculum.api.CurriculumDtos.SkillTreeResponse;
import com.eduflow.curriculum.api.CurriculumDtos.UpdateCourseConfigRequest;
import com.eduflow.curriculum.service.CurriculumService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Curriculum & Skill Tree", description = "Versioned Curriculum > Semester > Course > Module > Lesson catalog and Compound Prerequisite Skill Tree")
public class CurriculumController {

    private final CurriculumService curriculumService;

    public CurriculumController(CurriculumService curriculumService) {
        this.curriculumService = curriculumService;
    }

    @GetMapping("/curricula")
    @Operation(summary = "List curricula in the user's establishment (published for learners, optional drafts for authors)")
    public ResponseEntity<List<CurriculumSummaryResponse>> listCurricula(
            @RequestParam(defaultValue = "false") boolean includeDrafts
    ) {
        return ResponseEntity.ok(curriculumService.listCurricula(SecurityUtils.currentUser(), includeDrafts));
    }

    @PostMapping("/curricula")
    @PreAuthorize("hasAnyRole('PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create a new draft curriculum version")
    public ResponseEntity<CurriculumSummaryResponse> createCurriculum(@Valid @RequestBody CreateCurriculumRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(curriculumService.createCurriculum(SecurityUtils.currentUser(), request));
    }

    @PostMapping("/curricula/{curriculumId}/publish")
    @PreAuthorize("hasAnyRole('PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Publish a draft curriculum version")
    public ResponseEntity<CurriculumSummaryResponse> publishCurriculum(@PathVariable UUID curriculumId) {
        return ResponseEntity.ok(curriculumService.publishCurriculum(SecurityUtils.currentUser(), curriculumId));
    }

    @GetMapping("/courses")
    @Operation(summary = "List courses in the user's establishment with live prerequisite evaluation and progress")
    public ResponseEntity<List<CourseSummaryResponse>> listCourses(
            @RequestParam(defaultValue = "false") boolean includeDrafts
    ) {
        return ResponseEntity.ok(curriculumService.listCourses(SecurityUtils.currentUser(), includeDrafts));
    }

    @PostMapping("/courses")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create a new course with instructor-selected language and per-course gamification config")
    public ResponseEntity<CourseSummaryResponse> createCourse(@Valid @RequestBody CreateCourseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(curriculumService.createCourse(SecurityUtils.currentUser(), request));
    }

    @PatchMapping("/courses/{courseId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Update course metadata, content language, gamification toggles, or compound prerequisites")
    public ResponseEntity<CourseSummaryResponse> updateCourse(
            @PathVariable UUID courseId,
            @Valid @RequestBody UpdateCourseConfigRequest request
    ) {
        return ResponseEntity.ok(curriculumService.updateCourseConfig(SecurityUtils.currentUser(), courseId, request));
    }

    @PostMapping("/courses/{courseId}/publish")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Publish a draft course")
    public ResponseEntity<CourseSummaryResponse> publishCourse(@PathVariable UUID courseId) {
        return ResponseEntity.ok(curriculumService.publishCourse(SecurityUtils.currentUser(), courseId));
    }

    @GetMapping("/courses/{courseId}")
    @Operation(summary = "Get full course detail including modules, lessons, 3 key takeaways, progress, and prerequisites")
    public ResponseEntity<CourseDetailResponse> getCourseDetail(@PathVariable UUID courseId) {
        return ResponseEntity.ok(curriculumService.getCourseDetail(SecurityUtils.currentUser(), courseId));
    }

    @GetMapping("/skill-tree")
    @Operation(summary = "Get the evaluated Skill Tree graph (nodes + compound prerequisite edges) for React Flow")
    public ResponseEntity<SkillTreeResponse> getSkillTree(
            @RequestParam(required = false) UUID curriculumId
    ) {
        return ResponseEntity.ok(curriculumService.getSkillTree(SecurityUtils.currentUser(), curriculumId));
    }
}
