package com.eduflow.content.storage;

import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.domain.StorageProvider;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.client.config.ClientOverrideConfiguration;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SeaweedFsStorageService implements StorageService {

    private static final Logger log = LoggerFactory.getLogger(SeaweedFsStorageService.class);

    private final S3Client s3Client;
    private final String mediaBucket;
    private final String documentsBucket;
    private final boolean localFallbackEnabled;
    private final Path localStorageRoot;
    private final Set<String> verifiedBuckets = ConcurrentHashMap.newKeySet();
    private final Map<String, byte[]> inMemoryFallback = new ConcurrentHashMap<>();

    @Autowired
    public SeaweedFsStorageService(
            @Value("${eduflow.s3.endpoint:http://localhost:8333}") String endpoint,
            @Value("${eduflow.s3.region:us-east-1}") String region,
            @Value("${eduflow.s3.access-key:eduflow_s3_access_key_dev}") String accessKey,
            @Value("${eduflow.s3.secret-key:eduflow_s3_secret_key_dev_change_me}") String secretKey,
            @Value("${eduflow.s3.bucket-media:eduflow-media}") String mediaBucket,
            @Value("${eduflow.s3.bucket-documents:eduflow-documents}") String documentsBucket,
            @Value("${eduflow.s3.local-fallback-enabled:true}") boolean localFallbackEnabled,
            @Value("${eduflow.s3.local-storage-dir:${java.io.tmpdir}/eduflow-media-storage}") String localStorageDir
    ) {
        this.mediaBucket = mediaBucket;
        this.documentsBucket = documentsBucket;
        this.localFallbackEnabled = localFallbackEnabled;
        this.localStorageRoot = Paths.get(localStorageDir).toAbsolutePath().normalize();
        this.s3Client = buildS3Client(endpoint, region, accessKey, secretKey, localFallbackEnabled);
    }

    /**
     * Constructor for unit tests allowing explicit S3Client injection (or null for pure local fallback)
     * and an isolated temporary storage directory.
     */
    public SeaweedFsStorageService(
            S3Client s3Client,
            String mediaBucket,
            String documentsBucket,
            boolean localFallbackEnabled,
            Path localStorageRoot
    ) {
        this.s3Client = s3Client;
        this.mediaBucket = mediaBucket;
        this.documentsBucket = documentsBucket;
        this.localFallbackEnabled = localFallbackEnabled;
        this.localStorageRoot = localStorageRoot.toAbsolutePath().normalize();
    }

    private static S3Client buildS3Client(
            String endpoint,
            String region,
            String accessKey,
            String secretKey,
            boolean localFallbackEnabled
    ) {
        if (endpoint == null || endpoint.isBlank()) {
            return null;
        }
        try {
            return S3Client.builder()
                    .endpointOverride(URI.create(endpoint.trim()))
                    .region(Region.of(region == null || region.isBlank() ? "us-east-1" : region.trim()))
                    .credentialsProvider(StaticCredentialsProvider.create(
                            AwsBasicCredentials.create(
                                    accessKey == null ? "" : accessKey,
                                    secretKey == null ? "" : secretKey
                            )
                    ))
                    .serviceConfiguration(S3Configuration.builder()
                            .pathStyleAccessEnabled(true)
                            .build())
                    .overrideConfiguration(ClientOverrideConfiguration.builder()
                            .apiCallTimeout(Duration.ofSeconds(10))
                            .apiCallAttemptTimeout(Duration.ofSeconds(5))
                            .build())
                    .build();
        } catch (RuntimeException ex) {
            if (localFallbackEnabled) {
                log.warn("Unable to initialize SeaweedFS S3 client ({}); using local fallback storage.", ex.getMessage());
                return null;
            }
            throw ex;
        }
    }

    @Override
    public String resolveBucket(ResourceKind kind) {
        if (kind == ResourceKind.VIDEO) {
            return mediaBucket;
        }
        return documentsBucket;
    }

    @Override
    public StoredObject upload(String bucket, String key, byte[] content, String contentType) {
        if (s3Client != null) {
            try {
                ensureBucketExists(bucket);
                PutObjectRequest request = PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(contentType)
                        .contentLength((long) content.length)
                        .build();
                s3Client.putObject(request, RequestBody.fromBytes(content));
                return new StoredObject(bucket, key, StorageProvider.S3);
            } catch (SdkException ex) {
                if (!localFallbackEnabled) {
                    throw new ApiException(
                            HttpStatus.BAD_GATEWAY,
                            "STORAGE_UPLOAD_FAILED",
                            "Failed to upload media resource to object storage."
                    );
                }
                log.warn("SeaweedFS S3 upload failed for {}/{} ({}); falling back to local storage.",
                        bucket, key, ex.getMessage());
            }
        } else if (!localFallbackEnabled) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "STORAGE_UNAVAILABLE",
                    "Object storage client is not configured and local fallback is disabled."
            );
        }

        storeLocally(bucket, key, content);
        return new StoredObject(bucket, key, StorageProvider.LOCAL);
    }

    @Override
    public byte[] download(String bucket, String key, StorageProvider provider) {
        if (provider == StorageProvider.S3 && s3Client != null) {
            try {
                GetObjectRequest request = GetObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build();
                return s3Client.getObjectAsBytes(request).asByteArray();
            } catch (NoSuchKeyException | NoSuchBucketException ex) {
                throw new ResourceNotFoundException("MediaObject", bucket + "/" + key);
            } catch (SdkException ex) {
                if (localFallbackEnabled) {
                    byte[] local = tryReadLocally(bucket, key);
                    if (local != null) {
                        return local;
                    }
                }
                throw new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "STORAGE_DOWNLOAD_FAILED",
                        "Failed to download media resource from object storage."
                );
            }
        }

        byte[] local = tryReadLocally(bucket, key);
        if (local == null) {
            throw new ResourceNotFoundException("MediaObject", bucket + "/" + key);
        }
        return local;
    }

    @Override
    public void delete(String bucket, String key, StorageProvider provider) {
        if (provider == StorageProvider.S3 && s3Client != null) {
            try {
                s3Client.deleteObject(DeleteObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build());
            } catch (NoSuchKeyException | NoSuchBucketException ignored) {
                // Already removed
            } catch (SdkException ex) {
                if (!localFallbackEnabled) {
                    throw new ApiException(
                            HttpStatus.BAD_GATEWAY,
                            "STORAGE_DELETE_FAILED",
                            "Failed to delete media resource from object storage."
                    );
                }
                log.warn("SeaweedFS S3 delete failed for {}/{} ({}); continuing local cleanup.",
                        bucket, key, ex.getMessage());
            }
        }

        deleteLocally(bucket, key);
    }

    private void ensureBucketExists(String bucket) {
        if (verifiedBuckets.contains(bucket)) {
            return;
        }
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
            verifiedBuckets.add(bucket);
        } catch (S3Exception ex) {
            if (ex.statusCode() == 404 || ex instanceof NoSuchBucketException) {
                s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
                verifiedBuckets.add(bucket);
            } else {
                throw ex;
            }
        }
    }

    private void storeLocally(String bucket, String key, byte[] content) {
        String memKey = memoryKey(bucket, key);
        try {
            Path target = resolveLocalPath(bucket, key);
            Files.createDirectories(target.getParent());
            Files.write(target, content);
            inMemoryFallback.remove(memKey);
        } catch (IOException ex) {
            log.warn("Local filesystem write failed for {}/{} ({}); keeping in-memory copy.",
                    bucket, key, ex.getMessage());
            inMemoryFallback.put(memKey, content.clone());
        }
    }

    private byte[] tryReadLocally(String bucket, String key) {
        String memKey = memoryKey(bucket, key);
        byte[] inMemory = inMemoryFallback.get(memKey);
        if (inMemory != null) {
            return inMemory.clone();
        }
        try {
            Path target = resolveLocalPath(bucket, key);
            if (Files.isRegularFile(target)) {
                return Files.readAllBytes(target);
            }
        } catch (IOException ex) {
            log.warn("Local filesystem read failed for {}/{}: {}", bucket, key, ex.getMessage());
        }
        return null;
    }

    private void deleteLocally(String bucket, String key) {
        inMemoryFallback.remove(memoryKey(bucket, key));
        try {
            Path target = resolveLocalPath(bucket, key);
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            log.warn("Local filesystem delete failed for {}/{}: {}", bucket, key, ex.getMessage());
        }
    }

    private Path resolveLocalPath(String bucket, String key) {
        String safeBucket = sanitizeSegment(bucket);
        String normalizedKey = key.replace('\\', '/');
        Path resolved = localStorageRoot.resolve(safeBucket);
        for (String segment : normalizedKey.split("/")) {
            if (segment.isBlank() || ".".equals(segment) || "..".equals(segment)) {
                continue;
            }
            resolved = resolved.resolve(sanitizeSegment(segment));
        }
        resolved = resolved.normalize();
        if (!resolved.startsWith(localStorageRoot)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STORAGE_KEY", "Invalid storage path.");
        }
        return resolved;
    }

    private static String sanitizeSegment(String value) {
        String cleaned = value == null ? "default" : value.replaceAll("[^a-zA-Z0-9._-]", "_");
        return cleaned.isBlank() ? "default" : cleaned;
    }

    private static String memoryKey(String bucket, String key) {
        return bucket + "::" + key;
    }

    @PreDestroy
    public void close() {
        if (s3Client != null) {
            try {
                s3Client.close();
            } catch (RuntimeException ignored) {
                // ignore shutdown error
            }
        }
    }
}
