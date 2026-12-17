import { apiRequest } from '../../services/apiClient';
import type {
  AttendanceEntry,
  ClassroomStatus,
  CreateClassroomPayload,
  VirtualClassroom,
} from './types';

export const classroomApi = {
  listClassrooms: (params?: { courseId?: string; status?: ClassroomStatus }) => {
    const query = new URLSearchParams();
    if (params?.courseId) query.set('courseId', params.courseId);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return apiRequest<VirtualClassroom[]>(qs ? `/api/v1/classrooms?${qs}` : '/api/v1/classrooms');
  },

  getClassroom: (id: string) => apiRequest<VirtualClassroom>(`/api/v1/classrooms/${id}`),

  createClassroom: (payload: CreateClassroomPayload) =>
    apiRequest<VirtualClassroom>('/api/v1/classrooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startClassroom: (id: string) =>
    apiRequest<VirtualClassroom>(`/api/v1/classrooms/${id}/start`, {
      method: 'POST',
    }),

  endClassroom: (id: string) =>
    apiRequest<VirtualClassroom>(`/api/v1/classrooms/${id}/end`, {
      method: 'POST',
    }),

  joinAttendance: (id: string) =>
    apiRequest<AttendanceEntry>(`/api/v1/classrooms/${id}/attendance/join`, {
      method: 'POST',
    }),

  leaveAttendance: (id: string) =>
    apiRequest<AttendanceEntry>(`/api/v1/classrooms/${id}/attendance/leave`, {
      method: 'POST',
    }),

  getAttendance: (id: string) =>
    apiRequest<AttendanceEntry[]>(`/api/v1/classrooms/${id}/attendance`),
};
