package com.eduflow.classroom.service;

import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.classroom.api.ClassroomDtos.AttendanceEntryResponse;
import com.eduflow.classroom.api.ClassroomDtos.ClassroomResponse;
import com.eduflow.classroom.api.ClassroomDtos.CreateClassroomRequest;
import com.eduflow.classroom.domain.ClassroomAttendance;
import com.eduflow.classroom.domain.ClassroomStatus;
import com.eduflow.classroom.domain.VirtualClassroom;
import com.eduflow.classroom.repository.ClassroomAttendanceRepository;
import com.eduflow.classroom.repository.VirtualClassroomRepository;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.repository.CourseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class ClassroomService {

    private static final String DEFAULT_JITSI_DOMAIN = "meet.jit.si";
    private static final String SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final VirtualClassroomRepository classroomRepository;
    private final ClassroomAttendanceRepository attendanceRepository;
    private final CourseRepository courseRepository;
    private final StudentGroupRepository studentGroupRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    @Autowired
    public ClassroomService(
            VirtualClassroomRepository classroomRepository,
            ClassroomAttendanceRepository attendanceRepository,
            CourseRepository courseRepository,
            StudentGroupRepository studentGroupRepository,
            UserRepository userRepository
    ) {
        this(
                classroomRepository,
                attendanceRepository,
                courseRepository,
                studentGroupRepository,
                userRepository,
                Clock.systemUTC()
        );
    }

    ClassroomService(
            VirtualClassroomRepository classroomRepository,
            ClassroomAttendanceRepository attendanceRepository,
            CourseRepository courseRepository,
            StudentGroupRepository studentGroupRepository,
            UserRepository userRepository,
            Clock clock
    ) {
        this.classroomRepository = classroomRepository;
        this.attendanceRepository = attendanceRepository;
        this.courseRepository = courseRepository;
        this.studentGroupRepository = studentGroupRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public ClassroomResponse scheduleClassroom(AuthenticatedUser actor, CreateClassroomRequest request) {
        requireStaffRole(actor, "Only instructors, pedagogical managers, or admins can schedule virtual classrooms.");

        Course course = courseRepository.findByIdAndEstablishmentId(request.courseId(), actor.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", request.courseId()));

        StudentGroup group = null;
        if (request.groupId() != null) {
            group = studentGroupRepository.findByIdAndEstablishmentId(request.groupId(), actor.establishmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("StudentGroup", request.groupId()));
        }

        if (request.scheduledEnd() != null && request.scheduledEnd().isBefore(request.scheduledStart())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SCHEDULE",
                    "Scheduled end time must be on or after the scheduled start time."
            );
        }

        VirtualClassroom classroom = new VirtualClassroom();
        classroom.setEstablishmentId(actor.establishmentId());
        classroom.setCourseId(course.getId());
        classroom.setGroupId(group != null ? group.getId() : null);
        classroom.setHostInstructorId(actor.userId());
        classroom.setTitle(request.title().trim());
        classroom.setDescription(request.description() != null ? request.description().trim() : null);
        classroom.setRoomSlug(generateUniqueRoomSlug(course.getCode()));
        classroom.setJitsiDomain(sanitizeJitsiDomain(request.jitsiDomain()));
        classroom.setStatus(ClassroomStatus.SCHEDULED);
        classroom.setScheduledStart(request.scheduledStart());
        classroom.setScheduledEnd(request.scheduledEnd());

        VirtualClassroom saved = classroomRepository.save(classroom);
        return toResponse(
                saved,
                course,
                group,
                actor.fullName(),
                0L
        );
    }

    @Transactional(readOnly = true)
    public List<ClassroomResponse> listClassrooms(AuthenticatedUser actor, UUID courseId, ClassroomStatus status) {
        List<VirtualClassroom> classrooms;
        if (courseId != null && status != null) {
            classrooms = classroomRepository.findAllByEstablishmentIdAndCourseIdAndStatusOrderByScheduledStartDesc(
                    actor.establishmentId(), courseId, status
            );
        } else if (courseId != null) {
            classrooms = classroomRepository.findAllByEstablishmentIdAndCourseIdOrderByScheduledStartDesc(
                    actor.establishmentId(), courseId
            );
        } else if (status != null) {
            classrooms = classroomRepository.findAllByEstablishmentIdAndStatusOrderByScheduledStartDesc(
                    actor.establishmentId(), status
            );
        } else {
            classrooms = classroomRepository.findAllByEstablishmentIdOrderByScheduledStartDesc(actor.establishmentId());
        }

        if (classrooms.isEmpty()) {
            return List.of();
        }

        List<VirtualClassroom> sorted = new ArrayList<>(classrooms);
        sorted.sort(classroomDisplayComparator());

        return mapBatchToResponses(actor.establishmentId(), sorted);
    }

    @Transactional(readOnly = true)
    public ClassroomResponse getClassroom(AuthenticatedUser actor, UUID classroomId) {
        VirtualClassroom classroom = findClassroomInTenant(classroomId, actor.establishmentId());
        return mapBatchToResponses(actor.establishmentId(), List.of(classroom)).getFirst();
    }

    @Transactional
    public ClassroomResponse startClassroom(AuthenticatedUser actor, UUID classroomId) {
        requireStaffRole(actor, "Only instructors, pedagogical managers, or admins can start a virtual classroom.");
        VirtualClassroom classroom = findClassroomInTenant(classroomId, actor.establishmentId());
        requireHostOrManager(actor, classroom, "Only the host instructor or academic staff can start this classroom.");

        if (classroom.getStatus() == ClassroomStatus.ENDED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CLASSROOM_ALREADY_ENDED",
                    "Cannot start a virtual classroom that has already ended."
            );
        }

        if (classroom.getStatus() == ClassroomStatus.SCHEDULED) {
            classroom.setStatus(ClassroomStatus.LIVE);
            classroom.setStartedAt(Instant.now(clock));
            classroom = classroomRepository.save(classroom);
        }

        return mapBatchToResponses(actor.establishmentId(), List.of(classroom)).getFirst();
    }

    @Transactional
    public ClassroomResponse endClassroom(AuthenticatedUser actor, UUID classroomId) {
        requireStaffRole(actor, "Only instructors, pedagogical managers, or admins can end a virtual classroom.");
        VirtualClassroom classroom = findClassroomInTenant(classroomId, actor.establishmentId());
        requireHostOrManager(actor, classroom, "Only the host instructor or academic staff can end this classroom.");

        if (classroom.getStatus() == ClassroomStatus.SCHEDULED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CLASSROOM_NOT_LIVE",
                    "Cannot end a virtual classroom that has not started yet."
            );
        }

        if (classroom.getStatus() == ClassroomStatus.LIVE) {
            Instant now = Instant.now(clock);
            classroom.setStatus(ClassroomStatus.ENDED);
            classroom.setEndedAt(now);
            classroom = classroomRepository.save(classroom);

            List<ClassroomAttendance> openAttendances = attendanceRepository.findAllByClassroomIdAndLeftAtIsNull(classroomId);
            for (ClassroomAttendance attendance : openAttendances) {
                attendance.setLeftAt(now);
                attendance.setDurationSeconds(computeDurationSeconds(attendance.getJoinedAt(), now));
            }
            if (!openAttendances.isEmpty()) {
                attendanceRepository.saveAll(openAttendances);
            }
        }

        return mapBatchToResponses(actor.establishmentId(), List.of(classroom)).getFirst();
    }

    @Transactional
    public AttendanceEntryResponse recordJoin(AuthenticatedUser actor, UUID classroomId) {
        VirtualClassroom classroom = findClassroomInTenant(classroomId, actor.establishmentId());
        if (classroom.getStatus() == ClassroomStatus.ENDED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CLASSROOM_ENDED",
                    "Cannot join a virtual classroom that has already ended."
            );
        }

        ClassroomAttendance existingOpen = attendanceRepository
                .findFirstByClassroomIdAndLearnerIdAndLeftAtIsNullOrderByJoinedAtDesc(classroomId, actor.userId())
                .orElse(null);

        if (existingOpen != null) {
            int elapsed = computeDurationSeconds(existingOpen.getJoinedAt(), Instant.now(clock));
            return new AttendanceEntryResponse(
                    existingOpen.getId(),
                    existingOpen.getClassroomId(),
                    existingOpen.getLearnerId(),
                    actor.fullName(),
                    actor.email(),
                    existingOpen.getJoinedAt(),
                    existingOpen.getLeftAt(),
                    elapsed
            );
        }

        ClassroomAttendance attendance = new ClassroomAttendance();
        attendance.setEstablishmentId(actor.establishmentId());
        attendance.setClassroomId(classroomId);
        attendance.setLearnerId(actor.userId());
        attendance.setJoinedAt(Instant.now(clock));
        attendance.setDurationSeconds(0);

        ClassroomAttendance saved = attendanceRepository.save(attendance);
        return new AttendanceEntryResponse(
                saved.getId(),
                saved.getClassroomId(),
                saved.getLearnerId(),
                actor.fullName(),
                actor.email(),
                saved.getJoinedAt(),
                saved.getLeftAt(),
                saved.getDurationSeconds()
        );
    }

    @Transactional
    public AttendanceEntryResponse recordLeave(AuthenticatedUser actor, UUID classroomId) {
        findClassroomInTenant(classroomId, actor.establishmentId());

        ClassroomAttendance open = attendanceRepository
                .findFirstByClassroomIdAndLearnerIdAndLeftAtIsNullOrderByJoinedAtDesc(classroomId, actor.userId())
                .orElse(null);

        if (open == null) {
            ClassroomAttendance latest = attendanceRepository
                    .findFirstByClassroomIdAndLearnerIdOrderByJoinedAtDesc(classroomId, actor.userId())
                    .orElseThrow(() -> new ResourceNotFoundException("ClassroomAttendance", classroomId));

            return new AttendanceEntryResponse(
                    latest.getId(),
                    latest.getClassroomId(),
                    latest.getLearnerId(),
                    actor.fullName(),
                    actor.email(),
                    latest.getJoinedAt(),
                    latest.getLeftAt(),
                    latest.getDurationSeconds()
            );
        }

        Instant now = Instant.now(clock);
        open.setLeftAt(now);
        open.setDurationSeconds(computeDurationSeconds(open.getJoinedAt(), now));

        ClassroomAttendance saved = attendanceRepository.save(open);
        return new AttendanceEntryResponse(
                saved.getId(),
                saved.getClassroomId(),
                saved.getLearnerId(),
                actor.fullName(),
                actor.email(),
                saved.getJoinedAt(),
                saved.getLeftAt(),
                saved.getDurationSeconds()
        );
    }

    @Transactional(readOnly = true)
    public List<AttendanceEntryResponse> getAttendance(AuthenticatedUser actor, UUID classroomId) {
        requireStaffRole(actor, "Only instructors, pedagogical managers, or admins can view classroom attendance.");
        findClassroomInTenant(classroomId, actor.establishmentId());

        List<ClassroomAttendance> entries = attendanceRepository
                .findAllByClassroomIdAndEstablishmentIdOrderByJoinedAtDesc(classroomId, actor.establishmentId());

        if (entries.isEmpty()) {
            return List.of();
        }

        List<UUID> learnerIds = entries.stream()
                .map(ClassroomAttendance::getLearnerId)
                .distinct()
                .toList();

        Map<UUID, User> usersById = new HashMap<>();
        for (User user : userRepository.findAllByIdInAndEstablishmentId(learnerIds, actor.establishmentId())) {
            usersById.put(user.getId(), user);
        }

        Instant now = Instant.now(clock);
        return entries.stream()
                .map(entry -> {
                    User learner = usersById.get(entry.getLearnerId());
                    int duration = entry.getLeftAt() != null
                            ? entry.getDurationSeconds()
                            : computeDurationSeconds(entry.getJoinedAt(), now);
                    return new AttendanceEntryResponse(
                            entry.getId(),
                            entry.getClassroomId(),
                            entry.getLearnerId(),
                            learner != null ? learner.getFullName() : "Unknown Learner",
                            learner != null ? learner.getEmail() : "",
                            entry.getJoinedAt(),
                            entry.getLeftAt(),
                            duration
                    );
                })
                .toList();
    }

    private VirtualClassroom findClassroomInTenant(UUID classroomId, UUID establishmentId) {
        return classroomRepository.findByIdAndEstablishmentId(classroomId, establishmentId)
                .orElseThrow(() -> new ResourceNotFoundException("VirtualClassroom", classroomId));
    }

    private void requireStaffRole(AuthenticatedUser actor, String message) {
        if (!actor.canAuthorCurriculum()) {
            throw new AccessDeniedException(message);
        }
    }

    private void requireHostOrManager(AuthenticatedUser actor, VirtualClassroom classroom, String message) {
        if (actor.isInstructorOnly() && !classroom.getHostInstructorId().equals(actor.userId())) {
            throw new AccessDeniedException(message);
        }
    }

    private List<ClassroomResponse> mapBatchToResponses(UUID establishmentId, List<VirtualClassroom> classrooms) {
        Set<UUID> courseIds = new HashSet<>();
        Set<UUID> groupIds = new HashSet<>();
        Set<UUID> hostIds = new HashSet<>();

        for (VirtualClassroom c : classrooms) {
            courseIds.add(c.getCourseId());
            if (c.getGroupId() != null) {
                groupIds.add(c.getGroupId());
            }
            hostIds.add(c.getHostInstructorId());
        }

        Map<UUID, Course> coursesById = new HashMap<>();
        for (Course course : courseRepository.findAllById(courseIds)) {
            if (Objects.equals(course.getEstablishmentId(), establishmentId)) {
                coursesById.put(course.getId(), course);
            }
        }

        Map<UUID, StudentGroup> groupsById = new HashMap<>();
        if (!groupIds.isEmpty()) {
            for (StudentGroup group : studentGroupRepository.findAllByIdInAndEstablishmentIdOrderByCodeAsc(
                    new ArrayList<>(groupIds), establishmentId)) {
                groupsById.put(group.getId(), group);
            }
        }

        Map<UUID, User> hostsById = new HashMap<>();
        if (!hostIds.isEmpty()) {
            for (User host : userRepository.findAllByIdInAndEstablishmentId(new ArrayList<>(hostIds), establishmentId)) {
                hostsById.put(host.getId(), host);
            }
        }

        return classrooms.stream()
                .map(c -> {
                    Course course = coursesById.get(c.getCourseId());
                    StudentGroup group = c.getGroupId() != null ? groupsById.get(c.getGroupId()) : null;
                    User host = hostsById.get(c.getHostInstructorId());
                    long activeCount = c.getStatus() == ClassroomStatus.LIVE
                            ? attendanceRepository.countByClassroomIdAndLeftAtIsNull(c.getId())
                            : 0L;
                    return toResponse(
                            c,
                            course,
                            group,
                            host != null ? host.getFullName() : "Instructor",
                            activeCount
                    );
                })
                .toList();
    }

    private ClassroomResponse toResponse(
            VirtualClassroom c,
            Course course,
            StudentGroup group,
            String hostInstructorName,
            long activeParticipantsCount
    ) {
        return new ClassroomResponse(
                c.getId(),
                c.getCourseId(),
                course != null ? course.getCode() : "",
                course != null ? course.getTitle() : "",
                c.getGroupId(),
                group != null ? group.getName() : null,
                c.getHostInstructorId(),
                hostInstructorName,
                c.getTitle(),
                c.getDescription(),
                c.getRoomSlug(),
                c.getJitsiDomain(),
                c.getStatus(),
                c.getScheduledStart(),
                c.getScheduledEnd(),
                c.getStartedAt(),
                c.getEndedAt(),
                activeParticipantsCount,
                c.getCreatedAt()
        );
    }

    private Comparator<VirtualClassroom> classroomDisplayComparator() {
        return Comparator
                .comparingInt((VirtualClassroom c) -> switch (c.getStatus()) {
                    case LIVE -> 0;
                    case SCHEDULED -> 1;
                    case ENDED -> 2;
                })
                .thenComparing((a, b) -> {
                    if (a.getStatus() == ClassroomStatus.SCHEDULED) {
                        return a.getScheduledStart().compareTo(b.getScheduledStart());
                    }
                    Instant aTime = a.getStatus() == ClassroomStatus.LIVE && a.getStartedAt() != null
                            ? a.getStartedAt()
                            : a.getScheduledStart();
                    Instant bTime = b.getStatus() == ClassroomStatus.LIVE && b.getStartedAt() != null
                            ? b.getStartedAt()
                            : b.getScheduledStart();
                    return bTime.compareTo(aTime);
                });
    }

    private String generateUniqueRoomSlug(String courseCode) {
        String normalizedCode = courseCode == null
                ? "course"
                : courseCode.toLowerCase(Locale.ROOT)
                        .replaceAll("[^a-z0-9]+", "-")
                        .replaceAll("(^-|-$)", "");
        if (normalizedCode.isEmpty()) {
            normalizedCode = "course";
        }
        if (normalizedCode.length() > 32) {
            normalizedCode = normalizedCode.substring(0, 32);
        }

        for (int attempt = 0; attempt < 10; attempt++) {
            String candidate = "eduflow-" + normalizedCode + "-" + randomShortId(8);
            if (!classroomRepository.existsByRoomSlug(candidate)) {
                return candidate;
            }
        }
        return "eduflow-" + normalizedCode + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    private String randomShortId(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(SLUG_ALPHABET.charAt(RANDOM.nextInt(SLUG_ALPHABET.length())));
        }
        return sb.toString();
    }

    private String sanitizeJitsiDomain(String rawDomain) {
        if (rawDomain == null || rawDomain.isBlank()) {
            return DEFAULT_JITSI_DOMAIN;
        }
        String cleaned = rawDomain.trim()
                .replaceFirst("^https?://", "")
                .replaceAll("/+$", "");
        return cleaned.isBlank() ? DEFAULT_JITSI_DOMAIN : cleaned;
    }

    private int computeDurationSeconds(Instant joinedAt, Instant endedAt) {
        if (joinedAt == null || endedAt == null) {
            return 0;
        }
        long seconds = Duration.between(joinedAt, endedAt).getSeconds();
        return (int) Math.max(0L, Math.min(seconds, Integer.MAX_VALUE));
    }
}
