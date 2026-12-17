package com.eduflow.content.api;

import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.content.api.MediaResourceDtos.MediaDownloadPayload;
import com.eduflow.content.api.MediaResourceDtos.MediaResourceResponse;
import com.eduflow.content.service.MediaResourceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/v1/content")
@Tag(name = "Content & Media Resources", description = "Course and lesson file uploads, previews, and downloads backed by SeaweedFS S3 with local fallback")
public class MediaResourceController {

    private final MediaResourceService mediaResourceService;

    public MediaResourceController(MediaResourceService mediaResourceService) {
        this.mediaResourceService = mediaResourceService;
    }

    @PostMapping(value = "/courses/{courseId}/resources", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Upload a media resource (PDF, slides, video, archive, image, text) to a course or lesson")
    public ResponseEntity<MediaResourceResponse> uploadResource(
            @PathVariable UUID courseId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "lessonId", required = false) UUID lessonId,
            @RequestParam(value = "title", required = false) String title
    ) {
        MediaResourceResponse response = mediaResourceService.uploadResource(
                SecurityUtils.currentUser(),
                courseId,
                lessonId,
                title,
                file
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/courses/{courseId}/resources")
    @Operation(summary = "List media resources for a course (optionally filtered by lessonId)")
    public ResponseEntity<List<MediaResourceResponse>> listResources(
            @PathVariable UUID courseId,
            @RequestParam(value = "lessonId", required = false) UUID lessonId
    ) {
        return ResponseEntity.ok(
                mediaResourceService.listCourseResources(SecurityUtils.currentUser(), courseId, lessonId)
        );
    }

    @GetMapping("/resources/{resourceId}/download")
    @Operation(summary = "Stream media resource bytes inline (preview) or as an attachment (?download=true)")
    public ResponseEntity<byte[]> downloadResource(
            @PathVariable UUID resourceId,
            @RequestParam(value = "download", defaultValue = "false") boolean download
    ) {
        MediaDownloadPayload payload = mediaResourceService.downloadResource(SecurityUtils.currentUser(), resourceId);
        MediaType mediaType = parseMediaType(payload.resource().getContentType());
        String filename = payload.resource().getOriginalFilename();

        ContentDisposition disposition = (download
                ? ContentDisposition.attachment()
                : ContentDisposition.inline())
                .filename(filename, StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(mediaType)
                .contentLength(payload.content().length)
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(payload.content());
    }

    @DeleteMapping("/resources/{resourceId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','PEDAGOGICAL_MANAGER','ADMIN')")
    @Operation(summary = "Delete a course media resource from storage and database")
    public ResponseEntity<Void> deleteResource(@PathVariable UUID resourceId) {
        mediaResourceService.deleteResource(SecurityUtils.currentUser(), resourceId);
        return ResponseEntity.noContent().build();
    }

    private static MediaType parseMediaType(String value) {
        if (value == null || value.isBlank()) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
        try {
            return MediaType.parseMediaType(value);
        } catch (InvalidMediaTypeException ex) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }
}
