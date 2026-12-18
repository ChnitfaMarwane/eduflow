package com.eduflow.gamification.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.gamification.api.BossAuthoringDtos.BossDetailResponse;
import com.eduflow.gamification.api.BossAuthoringDtos.BossStrikeCheckRequest;
import com.eduflow.gamification.api.BossAuthoringDtos.BossStrikeCheckResponse;
import com.eduflow.gamification.api.BossAuthoringDtos.UpsertBossRequest;
import com.eduflow.gamification.service.BossAuthoringService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/gamification")
@Tag(name = "Boss Authoring", description = "Professor boss builder and live boss strike check")
public class BossAuthoringController {

    private final BossAuthoringService bossAuthoringService;

    public BossAuthoringController(BossAuthoringService bossAuthoringService) {
        this.bossAuthoringService = bossAuthoringService;
    }

    @GetMapping("/courses/{courseId}/bosses")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "List every boss of a course with full questions (author view, includes correct answers)")
    public ResponseEntity<List<BossDetailResponse>> listBosses(@PathVariable UUID courseId) {
        return ResponseEntity.ok(bossAuthoringService.listBosses(SecurityUtils.currentUser(), courseId));
    }

    @PutMapping("/courses/{courseId}/modules/{moduleId}/boss")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create or update the Chapter Boss of a module")
    public ResponseEntity<BossDetailResponse> upsertChapterBoss(
            @PathVariable UUID courseId,
            @PathVariable UUID moduleId,
            @RequestBody UpsertBossRequest request
    ) {
        return ResponseEntity.ok(
                bossAuthoringService.upsertChapterBoss(SecurityUtils.currentUser(), courseId, moduleId, request)
        );
    }

    @PutMapping("/courses/{courseId}/final-boss")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Create or update the Final Course Boss")
    public ResponseEntity<BossDetailResponse> upsertFinalBoss(
            @PathVariable UUID courseId,
            @RequestBody UpsertBossRequest request
    ) {
        return ResponseEntity.ok(bossAuthoringService.upsertFinalBoss(SecurityUtils.currentUser(), courseId, request));
    }

    @PostMapping("/bosses/{bossId}/check-strike")
    @Operation(summary = "Live strike check: resolves one answer into boss damage / player damage / heal (never leaks the answer)")
    public ResponseEntity<BossStrikeCheckResponse> checkStrike(
            @PathVariable UUID bossId,
            @Valid @RequestBody BossStrikeCheckRequest request
    ) {
        return ResponseEntity.ok(bossAuthoringService.checkStrike(SecurityUtils.currentUser(), bossId, request));
    }
}
