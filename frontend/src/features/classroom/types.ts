export type ClassroomStatus = 'SCHEDULED' | 'LIVE' | 'ENDED';

export interface VirtualClassroom {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  groupId: string | null;
  groupName: string | null;
  hostInstructorId: string;
  hostInstructorName: string;
  title: string;
  description: string | null;
  roomSlug: string;
  jitsiDomain: string;
  status: ClassroomStatus;
  scheduledStart: string;
  scheduledEnd: string | null;
  startedAt: string | null;
  endedAt: string | null;
  activeParticipantsCount: number;
  createdAt: string;
}

export interface CreateClassroomPayload {
  courseId: string;
  groupId?: string | null;
  title: string;
  description?: string | null;
  scheduledStart: string;
  scheduledEnd?: string | null;
  jitsiDomain?: string | null;
}

export interface AttendanceEntry {
  id: string;
  classroomId: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  joinedAt: string;
  leftAt: string | null;
  durationSeconds: number;
}
