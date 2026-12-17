package com.eduflow.certificate;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.certificate.api.CertificateDtos.CertificateResponse;
import com.eduflow.certificate.api.CertificateDtos.CertificateVerificationResponse;
import com.eduflow.certificate.domain.Certificate;
import com.eduflow.certificate.domain.CertificateStatus;
import com.eduflow.certificate.repository.CertificateRepository;
import com.eduflow.certificate.service.CertificatePdfGenerator;
import com.eduflow.certificate.service.CertificateService;
import com.eduflow.common.error.ApiException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.gamification.event.FinalBossDefeatedEvent;
import com.eduflow.gamification.repository.BossAttemptRepository;
import com.eduflow.gamification.repository.BossEncounterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CertificateServiceTest {

    private static final String TEST_SECRET = "test-certificate-signing-secret-for-unit-tests-64-bytes-long-000000";

    @Mock
    private CertificateRepository certificateRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private CourseRepository courseRepository;
    @Mock
    private CourseModuleRepository moduleRepository;
    @Mock
    private LessonRepository lessonRepository;
    @Mock
    private LessonProgressRepository lessonProgressRepository;
    @Mock
    private BossEncounterRepository bossEncounterRepository;
    @Mock
    private BossAttemptRepository bossAttemptRepository;

    private CertificatePdfGenerator pdfGenerator;
    private CertificateService certificateService;
    private UUID estId;
    private UUID learnerId;
    private UUID courseId;

    @BeforeEach
    void setUp() {
        pdfGenerator = new CertificatePdfGenerator("https://eduflow.example.com");
        certificateService = new CertificateService(
                certificateRepository,
                userRepository,
                courseRepository,
                moduleRepository,
                lessonRepository,
                lessonProgressRepository,
                bossEncounterRepository,
                bossAttemptRepository,
                pdfGenerator,
                TEST_SECRET
        );
        estId = UUID.randomUUID();
        learnerId = UUID.randomUUID();
        courseId = UUID.randomUUID();
    }

    @Test
    void qrCodeGenerationProducesValidPngBytes() {
        byte[] png = pdfGenerator.generateQrCodePng("https://eduflow.example.com/verify/EDF-1234-5678-ABCD", 160);

        assertThat(png).isNotNull();
        assertThat(png.length).isGreaterThan(100);
        // PNG magic header: 0x89 0x50 0x4E 0x47
        assertThat(png[0]).isEqualTo((byte) 0x89);
        assertThat(png[1]).isEqualTo((byte) 0x50);
        assertThat(png[2]).isEqualTo((byte) 0x4E);
        assertThat(png[3]).isEqualTo((byte) 0x47);
    }

    @Test
    void pdfGenerationProducesNonEmptyPdfDocument() {
        Certificate cert = buildSignedCertificate("EDF-TEST-2026-ABCD", "Amine Benali", "Algorithms & Data Structures", "ALGO101", 94.5);

        byte[] pdf = pdfGenerator.generatePdf(cert);

        assertThat(pdf).isNotNull();
        assertThat(pdf.length).isGreaterThan(500);
        String header = new String(pdf, 0, 5, StandardCharsets.US_ASCII);
        assertThat(header).isEqualTo("%PDF-");
    }

    @Test
    void verifyValidTamperedAndRevokedCertificates() {
        Certificate validCert = buildSignedCertificate("EDF-VALD-0001-AAAA", "Amine Benali", "Distributed Systems", "DIST201", 91.0);
        when(certificateRepository.findByVerificationCodeIgnoreCase("EDF-VALD-0001-AAAA"))
                .thenReturn(Optional.of(validCert));

        CertificateVerificationResponse validResp = certificateService.verifyCertificate("EDF-VALD-0001-AAAA");
        assertThat(validResp.valid()).isTrue();
        assertThat(validResp.status()).isEqualTo("VALID");
        assertThat(validResp.tampered()).isFalse();
        assertThat(validResp.learnerFullName()).isEqualTo("Amine Benali");

        // Tamper with learner name after signing -> HMAC check must fail
        Certificate tamperedCert = buildSignedCertificate("EDF-TAMP-0002-BBBB", "Amine Benali", "Distributed Systems", "DIST201", 91.0);
        tamperedCert.setLearnerFullName("Foraged Name");
        when(certificateRepository.findByVerificationCodeIgnoreCase("EDF-TAMP-0002-BBBB"))
                .thenReturn(Optional.of(tamperedCert));

        CertificateVerificationResponse tamperedResp = certificateService.verifyCertificate("EDF-TAMP-0002-BBBB");
        assertThat(tamperedResp.valid()).isFalse();
        assertThat(tamperedResp.status()).isEqualTo("INVALID");
        assertThat(tamperedResp.tampered()).isTrue();

        // Revoked certificate with intact signature -> status REVOKED, valid=false
        Certificate revokedCert = buildSignedCertificate("EDF-REVK-0003-CCCC", "Amine Benali", "Distributed Systems", "DIST201", 91.0);
        revokedCert.setStatus(CertificateStatus.REVOKED);
        revokedCert.setRevokedAt(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        when(certificateRepository.findByVerificationCodeIgnoreCase("EDF-REVK-0003-CCCC"))
                .thenReturn(Optional.of(revokedCert));

        CertificateVerificationResponse revokedResp = certificateService.verifyCertificate("EDF-REVK-0003-CCCC");
        assertThat(revokedResp.valid()).isFalse();
        assertThat(revokedResp.status()).isEqualTo("REVOKED");
        assertThat(revokedResp.tampered()).isFalse();
    }

    @Test
    void finalBossDefeatedEventAutomaticallyIssuesSignedCertificateIdempotently() {
        User learner = new User();
        ReflectionTestUtils.setField(learner, "id", learnerId);
        learner.setFullName("Sara El Mansouri");
        learner.setRole(Role.LEARNER);

        Course course = new Course();
        ReflectionTestUtils.setField(course, "id", courseId);
        course.setCode("JAVA301");
        course.setTitle("Enterprise Java Architecture");

        when(certificateRepository.findByLearnerIdAndCourseId(learnerId, courseId)).thenReturn(Optional.empty());
        when(userRepository.findById(learnerId)).thenReturn(Optional.of(learner));
        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        when(certificateRepository.existsByVerificationCodeIgnoreCase(anyString())).thenReturn(false);
        when(certificateRepository.save(any(Certificate.class))).thenAnswer(inv -> inv.getArgument(0));

        certificateService.onFinalBossDefeated(
                new FinalBossDefeatedEvent(estId, learnerId, courseId, UUID.randomUUID(), 88.5, true)
        );

        ArgumentCaptor<Certificate> captor = ArgumentCaptor.forClass(Certificate.class);
        verify(certificateRepository).save(captor.capture());
        Certificate saved = captor.getValue();
        assertThat(saved.getLearnerFullName()).isEqualTo("Sara El Mansouri");
        assertThat(saved.getCourseCode()).isEqualTo("JAVA301");
        assertThat(saved.getFinalScore()).isEqualTo(88.5);
        assertThat(certificateService.verifySignature(saved)).isTrue();
    }

    @Test
    void revokeEnforcesAdminOrManagerRole() {
        UUID certId = UUID.randomUUID();
        AuthenticatedUser learnerPrincipal = new AuthenticatedUser(learnerId, estId, "learner@eduflow.dev", "Amine", Role.LEARNER);
        AuthenticatedUser adminPrincipal = new AuthenticatedUser(UUID.randomUUID(), estId, "admin@eduflow.dev", "Admin", Role.ADMIN);

        assertThatThrownBy(() -> certificateService.revokeCertificate(learnerPrincipal, certId))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.FORBIDDEN);

        verify(certificateRepository, never()).save(any());

        Certificate cert = buildSignedCertificate("EDF-ADMN-9999-ZZZZ", "Amine", "Algorithms", "ALGO101", 90.0);
        ReflectionTestUtils.setField(cert, "id", certId);
        when(certificateRepository.findByIdAndEstablishmentId(certId, estId)).thenReturn(Optional.of(cert));
        when(certificateRepository.save(any(Certificate.class))).thenAnswer(inv -> inv.getArgument(0));

        CertificateResponse revoked = certificateService.revokeCertificate(adminPrincipal, certId);
        assertThat(revoked.status()).isEqualTo(CertificateStatus.REVOKED);
        assertThat(revoked.revokedAt()).isNotNull();
    }

    private Certificate buildSignedCertificate(
            String code,
            String learnerName,
            String courseTitle,
            String courseCode,
            Double finalScore
    ) {
        Instant issuedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Certificate cert = new Certificate();
        ReflectionTestUtils.setField(cert, "id", UUID.randomUUID());
        cert.setEstablishmentId(estId);
        cert.setLearnerId(learnerId);
        cert.setCourseId(courseId);
        cert.setVerificationCode(code);
        cert.setLearnerFullName(learnerName);
        cert.setCourseTitle(courseTitle);
        cert.setCourseCode(courseCode);
        cert.setFinalScore(finalScore);
        cert.setStatus(CertificateStatus.VALID);
        cert.setIssuedAt(issuedAt);
        cert.setSignatureHash(certificateService.computeSignature(code, learnerName, courseTitle, issuedAt));
        return cert;
    }
}
