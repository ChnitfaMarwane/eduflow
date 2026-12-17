package com.eduflow.certificate.api;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.certificate.api.CertificateDtos.CertificateResponse;
import com.eduflow.certificate.api.CertificateDtos.CertificateVerificationResponse;
import com.eduflow.certificate.service.CertificateService;
import com.eduflow.certificate.service.CertificateService.PdfDownload;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/certificates")
@Tag(name = "Verifiable Certificates", description = "Cryptographically signed HMAC-SHA256 course completion certificates, PDF downloads with QR codes, and public verification")
public class CertificateController {

    private final CertificateService certificateService;

    public CertificateController(CertificateService certificateService) {
        this.certificateService = certificateService;
    }

    @GetMapping("/me")
    @Operation(summary = "List authenticated learner's issued certificates")
    public List<CertificateResponse> listMyCertificates() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return certificateService.listMyCertificates(principal);
    }

    @PostMapping("/courses/{courseId}/claim")
    @Operation(summary = "Claim a certificate for an eligible course (Final Boss defeated or all lessons completed)")
    public CertificateResponse claimCourseCertificate(@PathVariable UUID courseId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return certificateService.claimCourseCertificate(principal, courseId);
    }

    @GetMapping("/{id}/pdf")
    @Operation(summary = "Download verifiable landscape A4 certificate PDF with embedded QR code")
    public ResponseEntity<byte[]> downloadPdf(@PathVariable UUID id) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        PdfDownload download = certificateService.downloadCertificatePdf(principal, id);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename(download.filename()).build());
        headers.setContentLength(download.content().length);
        return ResponseEntity.ok().headers(headers).body(download.content());
    }

    @GetMapping("/verify/{code}")
    @Operation(summary = "Publicly verify a certificate by verification code and validate its HMAC-SHA256 signature")
    public CertificateVerificationResponse verifyCertificate(@PathVariable String code) {
        return certificateService.verifyCertificate(code);
    }

    @PostMapping("/{id}/revoke")
    @Operation(summary = "Revoke an issued certificate (ADMIN or PEDAGOGICAL_MANAGER only)")
    public CertificateResponse revokeCertificate(@PathVariable UUID id) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return certificateService.revokeCertificate(principal, id);
    }
}
