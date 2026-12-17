export type CertificateStatus = 'VALID' | 'REVOKED';

export interface Certificate {
  id: string;
  courseId: string;
  verificationCode: string;
  learnerFullName: string;
  courseTitle: string;
  courseCode: string;
  finalScore: number | null;
  status: CertificateStatus;
  issuedAt: string;
  revokedAt: string | null;
  verifyUrl: string;
}

export interface CertificateVerificationResult {
  valid: boolean;
  status: 'VALID' | 'REVOKED' | 'INVALID';
  verificationCode: string;
  learnerFullName: string | null;
  courseTitle: string | null;
  courseCode: string | null;
  finalScore: number | null;
  issuedAt: string | null;
  revokedAt: string | null;
  tampered: boolean;
  message: string;
}
