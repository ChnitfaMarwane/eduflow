package com.eduflow.certificate.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.certificate.api.CertificateDtos.CertificateResponse;
import com.eduflow.certificate.api.CertificateDtos.CertificateVerificationResponse;
import com.eduflow.certificate.domain.Certificate;
import com.eduflow.certificate.domain.CertificateStatus;
import com.eduflow.certificate.repository.CertificateRepository;
import com.eduflow.common.error.ApiException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.gamification.domain.BossAttempt;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.event.FinalBossDefeatedEvent;
import com.eduflow.gamification.repository.BossAttemptRepository;
import com.eduflow.gamification.repository.BossEncounterRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CertificateService {

    private static final Logger log = LoggerFactory.getLogger(CertificateService.class);
    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final CertificateRepository certificateRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository lessonProgressRepository;
    private final BossEncounterRepository bossEncounterRepository;
    private final BossAttemptRepository bossAttemptRepository;
    private final CertificatePdfGenerator pdfGenerator;
    private final String signingSecret;

    @Autowired
    public CertificateService(
            CertificateRepository certificateRepository,
            UserRepository userRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository lessonProgressRepository,
            BossEncounterRepository bossEncounterRepository,
            BossAttemptRepository bossAttemptRepository,
            CertificatePdfGenerator pdfGenerator,
            @Value("${eduflow.certificate.signing-secret:${eduflow.jwt.secret:dev-only-replace-with-at-least-64-byte-base64-secret-key-for-hs256-eduflow}}")
            String signingSecret
    ) {
        this.certificateRepository = certificateRepository;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.lessonProgressRepository = lessonProgressRepository;
        this.bossEncounterRepository = bossEncounterRepository;
        this.bossAttemptRepository = bossAttemptRepository;
        this.pdfGenerator = pdfGenerator;
        this.signingSecret = signingSecret;
    }

    @EventListener
    @Transactional
    public void onFinalBossDefeated(FinalBossDefeatedEvent event) {
        if (event == null || event.learnerId() == null || event.courseId() == null) {
            return;
        }
        try {
            Optional<Certificate> existing = certificateRepository.findByLearnerIdAndCourseId(
                    event.learnerId(), event.courseId()
            );
            if (existing.isPresent()) {
                return;
            }
            Optional<User> learnerOpt = userRepository.findById(event.learnerId());
            Optional<Course> courseOpt = courseRepository.findById(event.courseId());
            if (learnerOpt.isEmpty() || courseOpt.isEmpty()) {
                log.warn("Skipping automatic certificate issuance: learner or course not found (learnerId={}, courseId={})",
                        event.learnerId(), event.courseId());
                return;
            }
            issueCertificateInternal(
                    event.establishmentId(),
                    learnerOpt.get(),
                    courseOpt.get(),
                    event.scorePercentage()
            );
        } catch (Exception ex) {
            log.error("Failed to auto-issue certificate on FinalBossDefeatedEvent for learner={} course={}",
                    event.learnerId(), event.courseId(), ex);
        }
    }

    @Transactional(readOnly = true)
    public List<CertificateResponse> listMyCertificates(AuthenticatedUser principal) {
        return certificateRepository.findAllByLearnerIdOrderByIssuedAtDesc(principal.userId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CertificateResponse claimCourseCertificate(AuthenticatedUser principal, UUID courseId) {
        Optional<Certificate> existing = certificateRepository.findByLearnerIdAndCourseId(principal.userId(), courseId);
        if (existing.isPresent()) {
            return toResponse(existing.get());
        }

        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COURSE_NOT_FOUND", "Course not found."));

        User learner = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        Optional<Double> finalBossScore = findBestFinalBossVictoryScore(principal.userId(), courseId);
        boolean allLessonsCompleted = hasCompletedAllLessons(principal.establishmentId(), principal.userId(), course);

        if (finalBossScore.isEmpty() && !allLessonsCompleted) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CERTIFICATE_NOT_ELIGIBLE",
                    "Complete all course lessons or defeat the course Final Boss to claim your certificate."
            );
        }

        Double score = finalBossScore.orElseGet(() -> computeAverageLessonScore(
                principal.establishmentId(), principal.userId(), course
        ));

        Certificate issued = issueCertificateInternal(principal.establishmentId(), learner, course, score);
        return toResponse(issued);
    }

    @Transactional(readOnly = true)
    public PdfDownload downloadCertificatePdf(AuthenticatedUser principal, UUID certificateId) {
        Certificate certificate = certificateRepository.findByIdAndEstablishmentId(certificateId, principal.establishmentId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CERTIFICATE_NOT_FOUND", "Certificate not found."));

        boolean isOwner = certificate.getLearnerId().equals(principal.userId());
        boolean isStaff = principal.role() == Role.ADMIN
                || principal.role() == Role.PEDAGOGICAL_MANAGER
                || principal.role() == Role.INSTRUCTOR;
        if (!isOwner && !isStaff) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not have permission to download this certificate.");
        }

        byte[] pdfBytes = pdfGenerator.generatePdf(certificate);
        String filename = "eduflow-certificate-" + certificate.getVerificationCode() + ".pdf";
        return new PdfDownload(pdfBytes, filename);
    }

    @Transactional(readOnly = true)
    public CertificateVerificationResponse verifyCertificate(String code) {
        if (code == null || code.isBlank()) {
            return new CertificateVerificationResponse(
                    false, "INVALID", "", null, null, null, null, null, null, false,
                    "Verification code is required."
            );
        }

        String normalized = code.trim();
        Optional<Certificate> certOpt = certificateRepository.findByVerificationCodeIgnoreCase(normalized);
        if (certOpt.isEmpty()) {
            return new CertificateVerificationResponse(
                    false, "INVALID", normalized, null, null, null, null, null, null, false,
                    "No certificate matches this verification code."
            );
        }

        Certificate cert = certOpt.get();
        boolean signatureValid = verifySignature(cert);
        if (!signatureValid) {
            return new CertificateVerificationResponse(
                    false,
                    "INVALID",
                    cert.getVerificationCode(),
                    cert.getLearnerFullName(),
                    cert.getCourseTitle(),
                    cert.getCourseCode(),
                    cert.getFinalScore(),
                    cert.getIssuedAt(),
                    cert.getRevokedAt(),
                    true,
                    "Cryptographic signature mismatch detected. This certificate record may have been tampered with."
            );
        }

        if (cert.getStatus() == CertificateStatus.REVOKED) {
            return new CertificateVerificationResponse(
                    false,
                    "REVOKED",
                    cert.getVerificationCode(),
                    cert.getLearnerFullName(),
                    cert.getCourseTitle(),
                    cert.getCourseCode(),
                    cert.getFinalScore(),
                    cert.getIssuedAt(),
                    cert.getRevokedAt(),
                    false,
                    "This certificate has been officially revoked by the issuing institution."
            );
        }

        return new CertificateVerificationResponse(
                true,
                "VALID",
                cert.getVerificationCode(),
                cert.getLearnerFullName(),
                cert.getCourseTitle(),
                cert.getCourseCode(),
                cert.getFinalScore(),
                cert.getIssuedAt(),
                cert.getRevokedAt(),
                false,
                "Certificate is cryptographically verified and valid."
        );
    }

    @Transactional
    public CertificateResponse revokeCertificate(AuthenticatedUser principal, UUID certificateId) {
        if (principal.role() != Role.ADMIN && principal.role() != Role.PEDAGOGICAL_MANAGER) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "FORBIDDEN",
                    "Only administrators and pedagogical managers can revoke certificates."
            );
        }

        Certificate certificate = certificateRepository.findByIdAndEstablishmentId(certificateId, principal.establishmentId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CERTIFICATE_NOT_FOUND", "Certificate not found."));

        if (certificate.getStatus() != CertificateStatus.REVOKED) {
            certificate.setStatus(CertificateStatus.REVOKED);
            certificate.setRevokedAt(Instant.now().truncatedTo(ChronoUnit.SECONDS));
            certificate = certificateRepository.save(certificate);
        }
        return toResponse(certificate);
    }

    public String computeSignature(
            String verificationCode,
            String learnerFullName,
            String courseTitle,
            Instant issuedAt
    ) {
        Instant normalizedIssuedAt = issuedAt.truncatedTo(ChronoUnit.SECONDS);
        String payload = verificationCode + "|" + learnerFullName + "|" + courseTitle + "|" + normalizedIssuedAt;
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(signingSecret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));
            byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "SIGNATURE_ERROR",
                    "Failed to compute certificate cryptographic signature.");
        }
    }

    public boolean verifySignature(Certificate certificate) {
        if (certificate == null || certificate.getSignatureHash() == null || certificate.getIssuedAt() == null) {
            return false;
        }
        String expected = computeSignature(
                certificate.getVerificationCode(),
                certificate.getLearnerFullName(),
                certificate.getCourseTitle(),
                certificate.getIssuedAt()
        );
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                certificate.getSignatureHash().getBytes(StandardCharsets.UTF_8)
        );
    }

    private Certificate issueCertificateInternal(
            UUID establishmentId,
            User learner,
            Course course,
            Double finalScore
    ) {
        Instant issuedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        String code = generateUniqueVerificationCode();
        String signatureHash = computeSignature(code, learner.getFullName(), course.getTitle(), issuedAt);

        Certificate certificate = new Certificate();
        certificate.setEstablishmentId(establishmentId);
        certificate.setLearnerId(learner.getId());
        certificate.setCourseId(course.getId());
        certificate.setVerificationCode(code);
        certificate.setLearnerFullName(learner.getFullName());
        certificate.setCourseTitle(course.getTitle());
        certificate.setCourseCode(course.getCode());
        certificate.setFinalScore(finalScore);
        certificate.setSignatureHash(signatureHash);
        certificate.setStatus(CertificateStatus.VALID);
        certificate.setIssuedAt(issuedAt);
        return certificateRepository.save(certificate);
    }

    private Optional<Double> findBestFinalBossVictoryScore(UUID learnerId, UUID courseId) {
        Optional<BossEncounter> finalBoss = bossEncounterRepository.findByCourseIdAndBossType(courseId, BossType.FINAL_BOSS);
        if (finalBoss.isEmpty()) {
            return Optional.empty();
        }
        return bossAttemptRepository.findAllByLearnerIdAndBossId(learnerId, finalBoss.get().getId())
                .stream()
                .filter(BossAttempt::isVictory)
                .map(BossAttempt::getScorePercentage)
                .max(Comparator.naturalOrder());
    }

    private boolean hasCompletedAllLessons(UUID establishmentId, UUID learnerId, Course course) {
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        if (modules.isEmpty()) {
            return false;
        }
        List<UUID> moduleIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> lessons = lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(moduleIds);
        if (lessons.isEmpty()) {
            return false;
        }
        List<LessonProgress> progressList = lessonProgressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(
                establishmentId, learnerId, course.getStableKey()
        );
        Set<UUID> completedLessonIds = progressList.stream()
                .filter(p -> p.getStatus() == ProgressStatus.COMPLETED)
                .map(LessonProgress::getLessonId)
                .collect(Collectors.toSet());
        return lessons.stream().allMatch(lesson -> completedLessonIds.contains(lesson.getId()));
    }

    private Double computeAverageLessonScore(UUID establishmentId, UUID learnerId, Course course) {
        List<LessonProgress> progressList = lessonProgressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(
                establishmentId, learnerId, course.getStableKey()
        );
        List<Double> scores = progressList.stream()
                .filter(p -> p.getStatus() == ProgressStatus.COMPLETED && p.getScorePercentage() != null)
                .map(LessonProgress::getScorePercentage)
                .toList();
        if (scores.isEmpty()) {
            return 100.0;
        }
        double avg = scores.stream().mapToDouble(Double::doubleValue).average().orElse(100.0);
        return Math.round(avg * 10.0) / 10.0;
    }

    private String generateUniqueVerificationCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            String candidate = "EDF-" + randomSegment(4) + "-" + randomSegment(4) + "-" + randomSegment(4);
            if (!certificateRepository.existsByVerificationCodeIgnoreCase(candidate)) {
                return candidate;
            }
        }
        return "EDF-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
    }

    private String randomSegment(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(CODE_ALPHABET.charAt(SECURE_RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }

    private CertificateResponse toResponse(Certificate cert) {
        return new CertificateResponse(
                cert.getId(),
                cert.getCourseId(),
                cert.getVerificationCode(),
                cert.getLearnerFullName(),
                cert.getCourseTitle(),
                cert.getCourseCode(),
                cert.getFinalScore(),
                cert.getStatus(),
                cert.getIssuedAt(),
                cert.getRevokedAt(),
                pdfGenerator.buildVerifyUrl(cert.getVerificationCode())
        );
    }

    public record PdfDownload(byte[] content, String filename) {
    }
}
