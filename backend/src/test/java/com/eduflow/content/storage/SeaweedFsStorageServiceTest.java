package com.eduflow.content.storage;

import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.domain.StorageProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SeaweedFsStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    @DisplayName("Uploads, downloads, and deletes objects using local fallback storage")
    void localFallbackUploadDownloadDelete() {
        SeaweedFsStorageService storage = new SeaweedFsStorageService(
                null,
                "eduflow-media",
                "eduflow-documents",
                true,
                tempDir
        );

        byte[] payload = "%PDF-1.7 sample syllabus".getBytes(StandardCharsets.UTF_8);
        String key = "est/1/courses/2/syllabus.pdf";

        StorageService.StoredObject stored = storage.upload("eduflow-documents", key, payload, "application/pdf");
        assertThat(stored.provider()).isEqualTo(StorageProvider.LOCAL);
        assertThat(stored.bucket()).isEqualTo("eduflow-documents");
        assertThat(stored.key()).isEqualTo(key);

        byte[] downloaded = storage.download("eduflow-documents", key, StorageProvider.LOCAL);
        assertThat(downloaded).isEqualTo(payload);

        storage.delete("eduflow-documents", key, StorageProvider.LOCAL);

        assertThatThrownBy(() -> storage.download("eduflow-documents", key, StorageProvider.LOCAL))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Falls back cleanly to local storage when SeaweedFS S3 is unreachable")
    void fallsBackToLocalWhenS3Fails() {
        S3Client s3Client = mock(S3Client.class);
        when(s3Client.headBucket(any(HeadBucketRequest.class)))
                .thenThrow(SdkClientException.create("Connection refused"));

        SeaweedFsStorageService storage = new SeaweedFsStorageService(
                s3Client,
                "eduflow-media",
                "eduflow-documents",
                true,
                tempDir
        );

        byte[] payload = "lecture slides bytes".getBytes(StandardCharsets.UTF_8);
        StorageService.StoredObject stored = storage.upload(
                "eduflow-documents",
                "est/1/courses/2/slides.pptx",
                payload,
                "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        );

        assertThat(stored.provider()).isEqualTo(StorageProvider.LOCAL);
        assertThat(storage.download(stored.bucket(), stored.key(), stored.provider())).isEqualTo(payload);
    }

    @Test
    @DisplayName("Throws 502 ApiException when S3 fails and local fallback is disabled")
    void throwsWhenS3FailsAndFallbackDisabled() {
        S3Client s3Client = mock(S3Client.class);
        when(s3Client.putObject(any(PutObjectRequest.class), any(RequestBody.class)))
                .thenThrow(SdkClientException.create("S3 offline"));

        SeaweedFsStorageService storage = new SeaweedFsStorageService(
                s3Client,
                "eduflow-media",
                "eduflow-documents",
                false,
                tempDir
        );

        assertThatThrownBy(() -> storage.upload("eduflow-documents", "key.pdf", new byte[]{1, 2, 3}, "application/pdf"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    @DisplayName("Routes VIDEO to media bucket and other kinds to documents bucket")
    void resolvesBucketsByResourceKind() {
        SeaweedFsStorageService storage = new SeaweedFsStorageService(
                null,
                "eduflow-media",
                "eduflow-documents",
                true,
                tempDir
        );

        assertThat(storage.resolveBucket(ResourceKind.VIDEO)).isEqualTo("eduflow-media");
        assertThat(storage.resolveBucket(ResourceKind.PDF)).isEqualTo("eduflow-documents");
        assertThat(storage.resolveBucket(ResourceKind.SLIDES)).isEqualTo("eduflow-documents");
        assertThat(storage.resolveBucket(ResourceKind.ARCHIVE)).isEqualTo("eduflow-documents");
        assertThat(storage.resolveBucket(ResourceKind.OTHER)).isEqualTo("eduflow-documents");
    }
}
