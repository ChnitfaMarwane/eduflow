package com.eduflow.exam.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ExamEncryptionServiceTest {

    private final ExamEncryptionService service = new ExamEncryptionService("unit-test-aes-256-gcm-secret-key");

    @Test
    @DisplayName("Encrypts and decrypts exam subject payload with unique IV per call")
    void encryptDecryptRoundTrip() {
        String plain = "Official proctored midterm instructions — do not open before window.";
        String cipher1 = service.encrypt(plain);
        String cipher2 = service.encrypt(plain);

        assertThat(cipher1).isNotEqualTo(plain);
        assertThat(cipher1).isNotEqualTo(cipher2);
        assertThat(service.decrypt(cipher1)).isEqualTo(plain);
        assertThat(service.decrypt(cipher2)).isEqualTo(plain);
    }

    @Test
    @DisplayName("Rejects tampered ciphertext via GCM authentication tag")
    void rejectsTamperedCiphertext() {
        String cipher = service.encrypt("Confidential exam text");
        String tampered = cipher.substring(0, cipher.length() - 2) + (cipher.endsWith("AA") ? "BB" : "AA");

        assertThatThrownBy(() -> service.decrypt(tampered))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("decrypt");
    }
}
