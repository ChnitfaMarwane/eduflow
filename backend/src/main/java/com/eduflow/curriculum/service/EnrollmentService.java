package com.eduflow.curriculum.service;

import com.eduflow.auth.domain.GroupMembership;
import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.GroupMembershipRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.service.GroupService;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.api.CurriculumDtos.BulkCsvEnrollmentRequest;
import com.eduflow.curriculum.api.CurriculumDtos.BulkCsvEnrollmentResponse;
import com.eduflow.curriculum.api.CurriculumDtos.EnrollmentResponse;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentSource;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.prerequisite.LearnerEvaluationContext;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluator;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class EnrollmentService {

    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final StudentGroupRepository groupRepository;
    private final GroupMembershipRepository groupMembershipRepository;
    private final UserRepository userRepository;
    private final GroupService groupService;
    private final PasswordEncoder passwordEncoder;
    private final ProgressService progressService;
    private final PrerequisiteEvaluator prerequisiteEvaluator;
    private final CurriculumJsonCodec jsonCodec;

    public EnrollmentService(
            EnrollmentRepository enrollmentRepository,
            CourseRepository courseRepository,
            StudentGroupRepository groupRepository,
            GroupMembershipRepository groupMembershipRepository,
            UserRepository userRepository,
            GroupService groupService,
            PasswordEncoder passwordEncoder,
            ProgressService progressService,
            PrerequisiteEvaluator prerequisiteEvaluator,
            CurriculumJsonCodec jsonCodec
    ) {
        this.enrollmentRepository = enrollmentRepository;
        this.courseRepository = courseRepository;
        this.groupRepository = groupRepository;
        this.groupMembershipRepository = groupMembershipRepository;
        this.userRepository = userRepository;
        this.groupService = groupService;
        this.passwordEncoder = passwordEncoder;
        this.progressService = progressService;
        this.prerequisiteEvaluator = prerequisiteEvaluator;
        this.jsonCodec = jsonCodec;
    }

    @Transactional
    public EnrollmentResponse enrollIndividual(AuthenticatedUser principal, UUID courseId) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        if (course.getPublicationStatus() != PublicationStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COURSE_NOT_PUBLISHED", "Cannot enroll in an unpublished course.");
        }
        assertPrerequisitesMet(principal, course);

        Enrollment enrollment = createOrReuseEnrollment(
                principal.establishmentId(),
                principal.userId(),
                course,
                null,
                EnrollmentSource.INDIVIDUAL
        );
        return toResponse(enrollment, course);
    }

    @Transactional
    public EnrollmentResponse redeemAccessCode(AuthenticatedUser principal, String accessCode) {
        Course course = courseRepository.findByEstablishmentIdAndAccessCodeIgnoreCase(
                        principal.establishmentId(),
                        accessCode.trim()
                )
                .filter(c -> c.getPublicationStatus() == PublicationStatus.PUBLISHED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVALID_ACCESS_CODE", "Access code is invalid or course is not published."));
        assertPrerequisitesMet(principal, course);

        Enrollment enrollment = createOrReuseEnrollment(
                principal.establishmentId(),
                principal.userId(),
                course,
                null,
                EnrollmentSource.ACCESS_CODE
        );
        return toResponse(enrollment, course);
    }

    @Transactional
    public void dropEnrollment(AuthenticatedUser principal, UUID courseId) {
        Enrollment enrollment = enrollmentRepository.findByLearnerIdAndCourseId(principal.userId(), courseId)
                .filter(e -> e.getEstablishmentId().equals(principal.establishmentId()))
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment", courseId));

        boolean wasActive = enrollment.getStatus() == EnrollmentStatus.ACTIVE;
        enrollment.setStatus(EnrollmentStatus.DROPPED);
        enrollmentRepository.save(enrollment);

        // Auto-promote oldest waitlisted learner when an active seat opens up
        if (wasActive) {
            enrollmentRepository.findFirstByCourseIdAndStatusOrderByEnrolledAtAsc(courseId, EnrollmentStatus.WAITLISTED)
                    .ifPresent(waitlisted -> {
                        waitlisted.setStatus(EnrollmentStatus.ACTIVE);
                        enrollmentRepository.save(waitlisted);
                    });
        }
    }

    /**
     * Bulk CSV enrollment by group (enforces instructor group isolation).
     * Accepts lines of `email` or `email,fullName` (optional header line skipped).
     */
    @Transactional
    public BulkCsvEnrollmentResponse importCsvForGroup(AuthenticatedUser principal, BulkCsvEnrollmentRequest request) {
        Course course = courseRepository.findByIdAndEstablishmentId(request.courseId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", request.courseId()));
        StudentGroup group = groupRepository.findByIdAndEstablishmentId(request.groupId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("StudentGroup", request.groupId()));

        groupService.assertInstructorCanAccessGroup(principal, group.getId());

        int enrolled = 0;
        int waitlisted = 0;
        int alreadyEnrolled = 0;
        int createdLearners = 0;
        List<String> errors = new ArrayList<>();

        String[] lines = request.csvContent().split("\\r?\\n");
        for (int i = 0; i < lines.length; i++) {
            String rawLine = lines[i].trim();
            if (rawLine.isEmpty()) {
                continue;
            }
            if (i == 0 && rawLine.toLowerCase(Locale.ROOT).startsWith("email")) {
                continue;
            }

            String[] parts = rawLine.split(",");
            String email = parts[0].trim().toLowerCase(Locale.ROOT);
            if (!email.contains("@") || email.length() < 5) {
                errors.add("Line " + (i + 1) + ": invalid email '" + email + "'");
                continue;
            }
            String fullName = parts.length > 1 && !parts[1].trim().isEmpty()
                    ? parts[1].trim()
                    : email.substring(0, email.indexOf('@'));

            User learner = userRepository.findByEstablishmentIdAndEmailIgnoreCase(principal.establishmentId(), email)
                    .orElse(null);

            if (learner == null) {
                learner = new User();
                learner.setEstablishmentId(principal.establishmentId());
                learner.setEmail(email);
                learner.setFullName(fullName);
                learner.setRole(Role.LEARNER);
                learner.setPreferredLanguage("en");
                learner.setPasswordHash(passwordEncoder.encode("EduFlow2026!"));
                learner.setActive(true);
                learner = userRepository.save(learner);
                createdLearners++;
            }

            if (!groupMembershipRepository.existsByGroupIdAndLearnerId(group.getId(), learner.getId())) {
                GroupMembership membership = new GroupMembership();
                membership.setGroupId(group.getId());
                membership.setLearnerId(learner.getId());
                groupMembershipRepository.save(membership);
            }

            var existingOpt = enrollmentRepository.findByLearnerIdAndCourseId(learner.getId(), course.getId());
            if (existingOpt.isPresent() && existingOpt.get().getStatus() != EnrollmentStatus.DROPPED) {
                alreadyEnrolled++;
                continue;
            }

            Enrollment saved = createOrReuseEnrollment(
                    principal.establishmentId(),
                    learner.getId(),
                    course,
                    group.getId(),
                    EnrollmentSource.GROUP_CSV
            );
            if (saved.getStatus() == EnrollmentStatus.WAITLISTED) {
                waitlisted++;
            } else {
                enrolled++;
            }
        }

        return new BulkCsvEnrollmentResponse(
                course.getId(),
                group.getId(),
                enrolled,
                waitlisted,
                alreadyEnrolled,
                createdLearners,
                errors
        );
    }

    @Transactional(readOnly = true)
    public List<EnrollmentResponse> listMyEnrollments(AuthenticatedUser principal) {
        List<Enrollment> enrollments = enrollmentRepository.findAllByEstablishmentIdAndLearnerId(
                principal.establishmentId(),
                principal.userId()
        );
        Map<UUID, Course> coursesById = courseRepository
                .findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(principal.establishmentId())
                .stream()
                .collect(Collectors.toMap(Course::getId, Function.identity()));

        return enrollments.stream()
                .filter(e -> e.getStatus() != EnrollmentStatus.DROPPED && coursesById.containsKey(e.getCourseId()))
                .map(e -> toResponse(e, coursesById.get(e.getCourseId())))
                .toList();
    }

    private void assertPrerequisitesMet(AuthenticatedUser principal, Course course) {
        if (principal.role() != Role.LEARNER) {
            return;
        }
        PrerequisiteRule rule = jsonCodec.readPrerequisiteRule(course.getPrerequisiteRuleJson());
        if (rule == null) {
            return;
        }
        LearnerEvaluationContext ctx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        PrerequisiteEvaluationResult eval = prerequisiteEvaluator.evaluate(rule, ctx);
        if (!eval.satisfied()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "PREREQUISITES_NOT_MET",
                    "Course prerequisites not satisfied: " + eval.expression()
            );
        }
    }

    private Enrollment createOrReuseEnrollment(
            UUID establishmentId,
            UUID learnerId,
            Course course,
            UUID groupId,
            EnrollmentSource source
    ) {
        var existingOpt = enrollmentRepository.findByLearnerIdAndCourseId(learnerId, course.getId());
        if (existingOpt.isPresent()) {
            Enrollment existing = existingOpt.get();
            if (existing.getStatus() != EnrollmentStatus.DROPPED) {
                return existing;
            }
            existing.setStatus(resolveQuotaStatus(course));
            existing.setSource(source);
            existing.setGroupId(groupId);
            existing.setEnrolledAt(Instant.now());
            return enrollmentRepository.save(existing);
        }

        Enrollment enrollment = new Enrollment();
        enrollment.setEstablishmentId(establishmentId);
        enrollment.setLearnerId(learnerId);
        enrollment.setCourseId(course.getId());
        enrollment.setGroupId(groupId);
        enrollment.setSource(source);
        enrollment.setStatus(resolveQuotaStatus(course));
        enrollment.setEnrolledAt(Instant.now());
        return enrollmentRepository.save(enrollment);
    }

    private EnrollmentStatus resolveQuotaStatus(Course course) {
        if (course.getMaxCapacity() == null) {
            return EnrollmentStatus.ACTIVE;
        }
        long currentActive = enrollmentRepository.countByCourseIdAndStatus(course.getId(), EnrollmentStatus.ACTIVE);
        return currentActive >= course.getMaxCapacity() ? EnrollmentStatus.WAITLISTED : EnrollmentStatus.ACTIVE;
    }

    private EnrollmentResponse toResponse(Enrollment e, Course c) {
        return new EnrollmentResponse(
                e.getId(),
                e.getLearnerId(),
                c.getId(),
                c.getCode(),
                c.getTitle(),
                c.getLanguage(),
                e.getGroupId(),
                e.getSource(),
                e.getStatus(),
                e.getEnrolledAt()
        );
    }
}
