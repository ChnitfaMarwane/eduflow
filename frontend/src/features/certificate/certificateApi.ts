import { ApiError, apiRequest, getAccessToken } from '../../services/apiClient';
import type { Certificate, CertificateVerificationResult } from './types';

export const certificateApi = {
  listMyCertificates: () => apiRequest<Certificate[]>('/api/v1/certificates/me'),

  claimCourseCertificate: (courseId: string) =>
    apiRequest<Certificate>(`/api/v1/certificates/courses/${courseId}/claim`, {
      method: 'POST',
    }),

  revokeCertificate: (certificateId: string) =>
    apiRequest<Certificate>(`/api/v1/certificates/${certificateId}/revoke`, {
      method: 'POST',
    }),

  verifyCertificate: async (code: string): Promise<CertificateVerificationResult> => {
    const res = await fetch(`/api/v1/certificates/verify/${encodeURIComponent(code.trim())}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new ApiError(res.status, `Verification request failed (${res.status})`);
    }
    return (await res.json()) as CertificateVerificationResult;
  },

  downloadPdf: async (certificateId: string, verificationCode: string): Promise<void> => {
    const token = getAccessToken();
    const headers = new Headers();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const res = await fetch(`/api/v1/certificates/${certificateId}/pdf`, {
      method: 'GET',
      headers,
    });
    if (!res.ok) {
      let detail = `Unable to download certificate PDF (${res.status})`;
      try {
        const problem = (await res.json()) as { detail?: string; title?: string };
        detail = problem.detail || problem.title || detail;
      } catch {
        // ignore parse errors
      }
      throw new ApiError(res.status, detail);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eduflow-certificate-${verificationCode}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
