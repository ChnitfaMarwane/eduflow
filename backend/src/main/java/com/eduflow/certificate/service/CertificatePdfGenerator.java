package com.eduflow.certificate.service;

import com.eduflow.certificate.domain.Certificate;
import com.eduflow.common.error.ApiException;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;

@Service
public class CertificatePdfGenerator {

    private static final DateTimeFormatter ISSUE_DATE_FORMAT =
            DateTimeFormatter.ofPattern("MMMM d, yyyy", Locale.ENGLISH).withZone(ZoneOffset.UTC);

    private static final Color NAVY = new Color(15, 23, 42);
    private static final Color PRIMARY_BLUE = new Color(0, 86, 210);
    private static final Color GOLD = new Color(217, 119, 6);
    private static final Color SLATE = new Color(71, 85, 105);
    private static final Color LIGHT_BG = new Color(248, 250, 252);

    private final String appBaseUrl;

    @Autowired
    public CertificatePdfGenerator(
            @Value("${eduflow.app.public-url:http://localhost:5173}") String appBaseUrl
    ) {
        this.appBaseUrl = normalizeBaseUrl(appBaseUrl);
    }

    public String buildVerifyUrl(String verificationCode) {
        return appBaseUrl + "/verify/" + verificationCode;
    }

    public byte[] generateQrCodePng(String content, int size) {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            Map<EncodeHintType, Object> hints = Map.of(
                    EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M,
                    EncodeHintType.MARGIN, 1,
                    EncodeHintType.CHARACTER_SET, "UTF-8"
            );
            BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, size, size, hints);
            ByteArrayOutputStream pngOut = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", pngOut);
            return pngOut.toByteArray();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "QR_GENERATION_FAILED",
                    "Unable to generate certificate QR code.");
        }
    }

    public byte[] generatePdf(Certificate certificate) {
        String verifyUrl = buildVerifyUrl(certificate.getVerificationCode());
        byte[] qrBytes = generateQrCodePng(verifyUrl, 160);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4.rotate(), 56, 56, 48, 44);
        try {
            PdfWriter writer = PdfWriter.getInstance(document, out);
            document.open();

            drawCertificateBorder(writer, document.getPageSize());

            // Top brand header
            Font brandFont = new Font(Font.HELVETICA, 14, Font.BOLD, PRIMARY_BLUE);
            Paragraph brand = new Paragraph("EDUFLOW ACADEMY", brandFont);
            brand.setAlignment(Element.ALIGN_CENTER);
            brand.setSpacingAfter(6f);
            document.add(brand);

            // Title
            Font titleFont = new Font(Font.TIMES_ROMAN, 34, Font.BOLD, NAVY);
            Paragraph title = new Paragraph("Certificate of Achievement", titleFont);
            title.setAlignment(Element.ALIGN_CENTER);
            title.setSpacingAfter(10f);
            document.add(title);

            // Gold accent line via narrow centered table
            PdfPTable accentBar = new PdfPTable(1);
            accentBar.setWidthPercentage(24);
            accentBar.setHorizontalAlignment(Element.ALIGN_CENTER);
            PdfPCell barCell = new PdfPCell(new Phrase(""));
            barCell.setFixedHeight(3f);
            barCell.setBackgroundColor(GOLD);
            barCell.setBorder(Rectangle.NO_BORDER);
            accentBar.addCell(barCell);
            accentBar.setSpacingAfter(20f);
            document.add(accentBar);

            // Subtitle
            Font subtitleFont = new Font(Font.HELVETICA, 13, Font.NORMAL, SLATE);
            Paragraph presentedTo = new Paragraph("This certificate is proudly presented to", subtitleFont);
            presentedTo.setAlignment(Element.ALIGN_CENTER);
            presentedTo.setSpacingAfter(10f);
            document.add(presentedTo);

            // Learner Full Name
            Font nameFont = new Font(Font.TIMES_ROMAN, 30, Font.BOLDITALIC, NAVY);
            Paragraph learnerName = new Paragraph(certificate.getLearnerFullName(), nameFont);
            learnerName.setAlignment(Element.ALIGN_CENTER);
            learnerName.setSpacingAfter(14f);
            document.add(learnerName);

            // Completion copy
            Paragraph forCompleting = new Paragraph("for successfully completing the course", subtitleFont);
            forCompleting.setAlignment(Element.ALIGN_CENTER);
            forCompleting.setSpacingAfter(10f);
            document.add(forCompleting);

            // Course Title & Code
            Font courseFont = new Font(Font.HELVETICA, 20, Font.BOLD, PRIMARY_BLUE);
            Paragraph courseTitle = new Paragraph(
                    certificate.getCourseTitle() + " (" + certificate.getCourseCode() + ")",
                    courseFont
            );
            courseTitle.setAlignment(Element.ALIGN_CENTER);
            courseTitle.setSpacingAfter(12f);
            document.add(courseTitle);

            // Optional Final Score pill
            if (certificate.getFinalScore() != null) {
                Font scoreFont = new Font(Font.HELVETICA, 12, Font.BOLD, GOLD);
                Paragraph scorePara = new Paragraph(
                        String.format(Locale.ENGLISH, "Final Score Achieved: %.1f%%", certificate.getFinalScore()),
                        scoreFont
                );
                scorePara.setAlignment(Element.ALIGN_CENTER);
                scorePara.setSpacingAfter(18f);
                document.add(scorePara);
            } else {
                Paragraph spacer = new Paragraph(" ");
                spacer.setSpacingAfter(14f);
                document.add(spacer);
            }

            // Footer metadata + embedded QR code
            PdfPTable footer = new PdfPTable(new float[]{2.4f, 2.2f, 1.4f});
            footer.setWidthPercentage(96);
            footer.setSpacingBefore(12f);

            Font labelFont = new Font(Font.HELVETICA, 9, Font.BOLD, SLATE);
            Font valueFont = new Font(Font.HELVETICA, 11, Font.BOLD, NAVY);
            Font monoFont = new Font(Font.COURIER, 10, Font.BOLD, NAVY);
            Font smallFont = new Font(Font.HELVETICA, 8, Font.NORMAL, SLATE);

            // Left column: Issue date & status
            PdfPCell leftCell = new PdfPCell();
            leftCell.setBorder(Rectangle.NO_BORDER);
            leftCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            Paragraph issueBlock = new Paragraph();
            issueBlock.add(new Chunk("ISSUED ON\n", labelFont));
            issueBlock.add(new Chunk(ISSUE_DATE_FORMAT.format(certificate.getIssuedAt()) + "\n\n", valueFont));
            issueBlock.add(new Chunk("SIGNATURE FINGERPRINT\n", labelFont));
            String shortSig = certificate.getSignatureHash() != null && certificate.getSignatureHash().length() >= 16
                    ? certificate.getSignatureHash().substring(0, 16).toUpperCase(Locale.ROOT)
                    : String.valueOf(certificate.getSignatureHash());
            issueBlock.add(new Chunk("HMAC-SHA256: " + shortSig + "...", smallFont));
            leftCell.addElement(issueBlock);
            footer.addCell(leftCell);

            // Center column: Verification Code & URL
            PdfPCell centerCell = new PdfPCell();
            centerCell.setBorder(Rectangle.NO_BORDER);
            centerCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            centerCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            Paragraph verifyBlock = new Paragraph();
            verifyBlock.setAlignment(Element.ALIGN_CENTER);
            verifyBlock.add(new Chunk("VERIFICATION CODE\n", labelFont));
            verifyBlock.add(new Chunk(certificate.getVerificationCode() + "\n\n", monoFont));
            verifyBlock.add(new Chunk("Verify authenticity at:\n" + verifyUrl, smallFont));
            centerCell.addElement(verifyBlock);
            footer.addCell(centerCell);

            // Right column: QR code image
            PdfPCell qrCell = new PdfPCell();
            qrCell.setBorder(Rectangle.NO_BORDER);
            qrCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
            qrCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            Image qrImage = Image.getInstance(qrBytes);
            qrImage.scaleAbsolute(92f, 92f);
            qrImage.setAlignment(Element.ALIGN_RIGHT);
            qrCell.addElement(qrImage);
            footer.addCell(qrCell);

            document.add(footer);
            document.close();
            return out.toByteArray();
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "PDF_GENERATION_FAILED",
                    "Unable to generate certificate PDF.");
        }
    }

    private void drawCertificateBorder(PdfWriter writer, Rectangle pageSize) {
        PdfContentByte canvas = writer.getDirectContentUnder();
        float w = pageSize.getWidth();
        float h = pageSize.getHeight();

        // Subtle parchment/off-white background fill
        canvas.saveState();
        canvas.setColorFill(LIGHT_BG);
        canvas.rectangle(24, 24, w - 48, h - 48);
        canvas.fill();

        // Outer navy border
        canvas.setColorStroke(NAVY);
        canvas.setLineWidth(3f);
        canvas.rectangle(24, 24, w - 48, h - 48);
        canvas.stroke();

        // Inner gold border
        canvas.setColorStroke(GOLD);
        canvas.setLineWidth(1.2f);
        canvas.rectangle(32, 32, w - 64, h - 64);
        canvas.stroke();
        canvas.restoreState();
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return "http://localhost:5173";
        }
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
