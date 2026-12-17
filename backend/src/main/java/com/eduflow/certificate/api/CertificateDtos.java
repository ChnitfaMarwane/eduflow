package com.eduflow.certificate.api;

import com.eduflow.certificate.domain.CertificateStatus;

import java.time.Instant;
import java.util.UUID;

public final class CertificateDtos {

    private CertificateDtos() {
    }

    public record CertificateResponse(
            UUID id,
            UUID courseId,
            String verificationCode,
            String learnerFullName,
            String courseTitle,
            String courseCode,
            Double finalScore,
            CertificateStatus status,
            Instant issuedAt,
            Instant revokedAt,
            String verifyUrl
    ) {
    }

    public record CertificateVerificationResponse(
            boolean valid,
            String status,
            String verificationCode,
            String learnerFullName,
            String courseTitle,
            String courseCode,
            Double finalScore,
            Instant issuedAt,
            Instant revokedAt,
            boolean tampered,
            String message
    ) {
    }
}
