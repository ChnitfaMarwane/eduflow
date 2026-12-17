package com.eduflow.classroom.service;

import com.eduflow.auth.domain.Role;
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
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.repository.CourseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClassroomServiceTest {

    @Mock
    private VirtualClassroomRepository classroomRepository;
    @Mock
    private ClassroomAttendanceRepository attendanceRepository;
    @Mock
    private CourseRepository courseRepository;
    @Mock
    private StudentGroupRepository studentGroupRepository;
    @Mock
    private UserRepository userRepository;

    private MutableClock clock;
    private ClassroomService classroomService;

    private UUID establishmentId;
    private UUID courseId;
    private UUID groupId;
    private UUID instructorId;
    private UUID otherInstructorId;
    private UUID managerId;
    private UUID learnerId;

    private AuthenticatedUser instructor;
    private AuthenticatedUser otherInstructor;
    private AuthenticatedUser manager;
    private AuthenticatedUser learner;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-06-01T10:00:00Z"));
        classroomService = new ClassroomService(
                classroomRepository,
                attendanceRepository,
                courseRepository,
                studentGroupRepository,
                userRepository,
                clock
        );

        establishmentId = UUID.randomUUID();
        courseId = UUID.randomUUID();
        groupId = UUID.randomUUID();
        instructorId = UUID.randomUUID();
        otherInstructorId = UUID.randomUUID();
        managerId = UUID.randomUUID();
        learnerId = UUID.randomUUID();

        instructor = new AuthenticatedUser(instructorId, establishmentId, "prof@eduflow.dev", "Prof. Ada", Role.INSTRUCTOR);
        otherInstructor = new AuthenticatedUser(otherInstructorId, establishmentId, "other@eduflow.dev", "Prof. Bob", Role.INSTRUCTOR);
        manager = new AuthenticatedUser(managerId, establishmentId, "mgr@eduflow.dev", "Dean Clara", Role.PEDAGOGICAL_MANAGER);
        learner = new AuthenticatedUser(learnerId, establishmentId, "student@eduflow.dev", "Student Ali", Role.LEARNER);
    }

    @Test
    void scheduleClassroomGeneratesUniqueSlugAndDefaultsJitsiDomain() {
        Course course = buildCourse(courseId, "CS-101", "Algorithms");
        StudentGroup group = buildGroup(groupId, "G1", "Group 1");

        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));
        when(studentGroupRepository.findByIdAndEstablishmentId(groupId, establishmentId)).thenReturn(Optional.of(group));
        when(classroomRepository.existsByRoomSlug(anyString())).thenReturn(false);
        when(classroomRepository.save(any(VirtualClassroom.class))).thenAnswer(inv -> {
            VirtualClassroom saved = inv.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });

        Instant start = Instant.parse("2026-06-01T14:00:00Z");
        Instant end = Instant.parse("2026-06-01T15:30:00Z");
        CreateClassroomRequest request = new CreateClassroomRequest(
                courseId,
                groupId,
                "Live Algorithms Q&A",
                "Graph traversal walkthrough",
                start,
                end,
                null
        );

        ClassroomResponse response = classroomService.scheduleClassroom(instructor, request);

        assertThat(response.status()).isEqualTo(ClassroomStatus.SCHEDULED);
        assertThat(response.jitsiDomain()).isEqualTo("meet.jit.si");
        assertThat(response.roomSlug()).startsWith("eduflow-cs-101-");
        assertThat(response.courseCode()).isEqualTo("CS-101");
        assertThat(response.groupName()).isEqualTo("Group 1");
        assertThat(response.hostInstructorId()).isEqualTo(instructorId);
        assertThat(response.scheduledStart()).isEqualTo(start);
        assertThat(response.scheduledEnd()).isEqualTo(end);
    }

    @Test
    void scheduleClassroomRejectsEndBeforeStart() {
        Course course = buildCourse(courseId, "CS-101", "Algorithms");
        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));

        CreateClassroomRequest request = new CreateClassroomRequest(
                courseId,
                null,
                "Invalid Schedule",
                null,
                Instant.parse("2026-06-01T15:00:00Z"),
                Instant.parse("2026-06-01T14:00:00Z"),
                "https://jitsi.example.org/"
        );

        assertThatThrownBy(() -> classroomService.scheduleClassroom(instructor, request))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void learnerCannotScheduleStartEndOrViewAttendance() {
        UUID classroomId = UUID.randomUUID();
        CreateClassroomRequest request = new CreateClassroomRequest(
                courseId, null, "Unauthorized Class", null,
                Instant.parse("2026-06-01T14:00:00Z"), null, null
        );

        assertThatThrownBy(() -> classroomService.scheduleClassroom(learner, request))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> classroomService.startClassroom(learner, classroomId))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> classroomService.endClassroom(learner, classroomId))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> classroomService.getAttendance(learner, classroomId))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void nonHostInstructorCannotStartClassroomButManagerCan() {
        UUID classroomId = UUID.randomUUID();
        VirtualClassroom classroom = buildClassroom(classroomId, ClassroomStatus.SCHEDULED);

        when(classroomRepository.findByIdAndEstablishmentId(classroomId, establishmentId))
                .thenReturn(Optional.of(classroom));

        assertThatThrownBy(() -> classroomService.startClassroom(otherInstructor, classroomId))
                .isInstanceOf(AccessDeniedException.class);

        when(classroomRepository.save(any(VirtualClassroom.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courseRepository.findAllById(any())).thenReturn(List.of(buildCourse(courseId, "CS-101", "Algorithms")));
        when(userRepository.findAllByIdInAndEstablishmentId(any(), any())).thenReturn(List.of(buildUser(instructorId, "Prof. Ada", "prof@eduflow.dev")));
        when(attendanceRepository.countByClassroomIdAndLeftAtIsNull(classroomId)).thenReturn(0L);

        ClassroomResponse started = classroomService.startClassroom(manager, classroomId);
        assertThat(started.status()).isEqualTo(ClassroomStatus.LIVE);
        assertThat(started.startedAt()).isEqualTo(clock.instant());
    }

    @Test
    void lifecycleScheduledToLiveToEndedSetsTimestampsAndClosesOpenAttendance() {
        UUID classroomId = UUID.randomUUID();
        VirtualClassroom classroom = buildClassroom(classroomId, ClassroomStatus.SCHEDULED);

        when(classroomRepository.findByIdAndEstablishmentId(classroomId, establishmentId))
                .thenReturn(Optional.of(classroom));
        when(classroomRepository.save(any(VirtualClassroom.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courseRepository.findAllById(any())).thenReturn(List.of(buildCourse(courseId, "CS-101", "Algorithms")));
        when(userRepository.findAllByIdInAndEstablishmentId(any(), any())).thenReturn(List.of(buildUser(instructorId, "Prof. Ada", "prof@eduflow.dev")));

        // Cannot end before starting
        assertThatThrownBy(() -> classroomService.endClassroom(instructor, classroomId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        // Start -> LIVE
        Instant startInstant = Instant.parse("2026-06-01T10:05:00Z");
        clock.setInstant(startInstant);
        when(attendanceRepository.countByClassroomIdAndLeftAtIsNull(classroomId)).thenReturn(1L);

        ClassroomResponse live = classroomService.startClassroom(instructor, classroomId);
        assertThat(live.status()).isEqualTo(ClassroomStatus.LIVE);
        assertThat(live.startedAt()).isEqualTo(startInstant);

        // Open attendance record exists when ending
        ClassroomAttendance openAttendance = new ClassroomAttendance();
        ReflectionTestUtils.setField(openAttendance, "id", UUID.randomUUID());
        openAttendance.setEstablishmentId(establishmentId);
        openAttendance.setClassroomId(classroomId);
        openAttendance.setLearnerId(learnerId);
        openAttendance.setJoinedAt(Instant.parse("2026-06-01T10:10:00Z"));

        Instant endInstant = Instant.parse("2026-06-01T10:40:00Z");
        clock.setInstant(endInstant);
        when(attendanceRepository.findAllByClassroomIdAndLeftAtIsNull(classroomId))
                .thenReturn(List.of(openAttendance));

        ClassroomResponse ended = classroomService.endClassroom(instructor, classroomId);
        assertThat(ended.status()).isEqualTo(ClassroomStatus.ENDED);
        assertThat(ended.endedAt()).isEqualTo(endInstant);
        assertThat(openAttendance.getLeftAt()).isEqualTo(endInstant);
        assertThat(openAttendance.getDurationSeconds()).isEqualTo(1800);
        verify(attendanceRepository).saveAll(List.of(openAttendance));

        // Cannot restart ENDED classroom
        assertThatThrownBy(() -> classroomService.startClassroom(instructor, classroomId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void attendanceJoinAndLeaveComputesExactDurationSeconds() {
        UUID classroomId = UUID.randomUUID();
        VirtualClassroom liveClassroom = buildClassroom(classroomId, ClassroomStatus.LIVE);
        when(classroomRepository.findByIdAndEstablishmentId(classroomId, establishmentId))
                .thenReturn(Optional.of(liveClassroom));

        Instant joinTime = Instant.parse("2026-06-01T11:00:00Z");
        clock.setInstant(joinTime);

        ClassroomAttendance stored = new ClassroomAttendance();
        UUID attendanceId = UUID.randomUUID();
        when(attendanceRepository.findFirstByClassroomIdAndLearnerIdAndLeftAtIsNullOrderByJoinedAtDesc(classroomId, learnerId))
                .thenReturn(Optional.empty());
        when(attendanceRepository.save(any(ClassroomAttendance.class))).thenAnswer(inv -> {
            ClassroomAttendance a = inv.getArgument(0);
            if (a.getId() == null) {
                ReflectionTestUtils.setField(a, "id", attendanceId);
            }
            stored.setEstablishmentId(a.getEstablishmentId());
            stored.setClassroomId(a.getClassroomId());
            stored.setLearnerId(a.getLearnerId());
            stored.setJoinedAt(a.getJoinedAt());
            stored.setLeftAt(a.getLeftAt());
            stored.setDurationSeconds(a.getDurationSeconds());
            ReflectionTestUtils.setField(stored, "id", attendanceId);
            return a;
        });

        AttendanceEntryResponse joined = classroomService.recordJoin(learner, classroomId);
        assertThat(joined.id()).isEqualTo(attendanceId);
        assertThat(joined.joinedAt()).isEqualTo(joinTime);
        assertThat(joined.leftAt()).isNull();
        assertThat(joined.durationSeconds()).isZero();

        // Advance 25 minutes + 15 seconds = 1515 seconds
        Instant leaveTime = joinTime.plusSeconds(1515);
        clock.setInstant(leaveTime);
        when(attendanceRepository.findFirstByClassroomIdAndLearnerIdAndLeftAtIsNullOrderByJoinedAtDesc(classroomId, learnerId))
                .thenReturn(Optional.of(stored));

        AttendanceEntryResponse left = classroomService.recordLeave(learner, classroomId);
        assertThat(left.leftAt()).isEqualTo(leaveTime);
        assertThat(left.durationSeconds()).isEqualTo(1515);
        assertThat(left.learnerName()).isEqualTo("Student Ali");
        assertThat(left.learnerEmail()).isEqualTo("student@eduflow.dev");
    }

    @Test
    void getAttendanceEnrichesLearnerIdentity() {
        UUID classroomId = UUID.randomUUID();
        VirtualClassroom liveClassroom = buildClassroom(classroomId, ClassroomStatus.LIVE);

        ClassroomAttendance record = new ClassroomAttendance();
        ReflectionTestUtils.setField(record, "id", UUID.randomUUID());
        record.setEstablishmentId(establishmentId);
        record.setClassroomId(classroomId);
        record.setLearnerId(learnerId);
        record.setJoinedAt(Instant.parse("2026-06-01T09:30:00Z"));
        record.setLeftAt(Instant.parse("2026-06-01T10:00:00Z"));
        record.setDurationSeconds(1800);

        when(classroomRepository.findByIdAndEstablishmentId(classroomId, establishmentId))
                .thenReturn(Optional.of(liveClassroom));
        when(attendanceRepository.findAllByClassroomIdAndEstablishmentIdOrderByJoinedAtDesc(classroomId, establishmentId))
                .thenReturn(List.of(record));
        when(userRepository.findAllByIdInAndEstablishmentId(List.of(learnerId), establishmentId))
                .thenReturn(List.of(buildUser(learnerId, "Student Ali", "student@eduflow.dev")));

        List<AttendanceEntryResponse> sheet = classroomService.getAttendance(instructor, classroomId);
        assertThat(sheet).hasSize(1);
        assertThat(sheet.getFirst().learnerName()).isEqualTo("Student Ali");
        assertThat(sheet.getFirst().learnerEmail()).isEqualTo("student@eduflow.dev");
        assertThat(sheet.getFirst().durationSeconds()).isEqualTo(1800);
    }

    private Course buildCourse(UUID id, String code, String title) {
        Course course = new Course();
        ReflectionTestUtils.setField(course, "id", id);
        course.setEstablishmentId(establishmentId);
        course.setCode(code);
        course.setTitle(title);
        return course;
    }

    private StudentGroup buildGroup(UUID id, String code, String name) {
        StudentGroup group = new StudentGroup();
        ReflectionTestUtils.setField(group, "id", id);
        group.setEstablishmentId(establishmentId);
        group.setCode(code);
        group.setName(name);
        group.setAcademicYear("2026-2027");
        return group;
    }

    private User buildUser(UUID id, String fullName, String email) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setEstablishmentId(establishmentId);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setRole(Role.LEARNER);
        return user;
    }

    private VirtualClassroom buildClassroom(UUID id, ClassroomStatus status) {
        VirtualClassroom c = new VirtualClassroom();
        ReflectionTestUtils.setField(c, "id", id);
        c.setEstablishmentId(establishmentId);
        c.setCourseId(courseId);
        c.setHostInstructorId(instructorId);
        c.setTitle("Algorithms Live");
        c.setRoomSlug("eduflow-cs-101-abcd1234");
        c.setJitsiDomain("meet.jit.si");
        c.setStatus(status);
        c.setScheduledStart(Instant.parse("2026-06-01T10:00:00Z"));
        return c;
    }

    private static final class MutableClock extends Clock {
        private Instant current;

        MutableClock(Instant initial) {
            this.current = initial;
        }

        void setInstant(Instant instant) {
            this.current = instant;
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current;
        }
    }
}
