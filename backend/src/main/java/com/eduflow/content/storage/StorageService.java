package com.eduflow.content.storage;

import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.domain.StorageProvider;

public interface StorageService {

    record StoredObject(String bucket, String key, StorageProvider provider) {
    }

    String resolveBucket(ResourceKind kind);

    StoredObject upload(String bucket, String key, byte[] content, String contentType);

    byte[] download(String bucket, String key, StorageProvider provider);

    void delete(String bucket, String key, StorageProvider provider);
}
