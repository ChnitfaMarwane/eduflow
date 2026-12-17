package com.eduflow.proctoring.service;

import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import com.eduflow.exam.service.ExamAnswerRedisBuffer;
import com.eduflow.proctoring.api.ProctoringDtos.AnnouncementRequest;
import com.eduflow.proctoring.api.ProctoringDtos.AnnouncementResponse;
import com.eduflow.proctoring.api.ProctoringDtos.CandidateRadarRow;
import com.eduflow.proctoring.api.ProctoringDtos.GrantExtraTimeRequest;
import com.eduflow.proctoring.api.ProctoringDtos.GrantExtraTimeResponse;
import com.eduflow.proctoring.api.ProctoringDtos.IncidentResponse;
import com.eduflow.proctoring.api.ProctoringDtos.ProctorRoomSnapshotResponse;
import com.eduflow.proctoring.api.ProctoringDtos.ReportIncidentRequest;
import com.eduflow.proctoring.domain.IncidentSeverity;
import com.eduflow.proctoring.domain.ProctorAnnouncement;
import com.eduflow.proctoring.domain.ProctoringIncident;
import com.eduflow.proctoring.domain.RiskLevel;
import com.eduflow.proctoring.repository.ProctorAnnouncementRepository;
import com.eduflow.proctoring.repository.ProctoringIncidentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProctoringService {

    private static final TypeReference<List<UUID>> UUID_LIST_TYPE = new TypeReference<>() {};
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final ExamRepository examRepository;
    private final ExamAttemptRepository attemptRepository;
    private final UserRepository userRepository;
    private final ProctoringIncidentRepository incidentRepository;
    private final ProctorAnnouncementRepository announcementRepository;
    private final ExamAnswerRedisBuffer redisBuffer;
    private final SimilarityDetectionService similarityService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    public ProctoringService(
            ExamRepository examRepository,
            ExamAttemptRepository attemptRepository,
            UserRepository userRepository,
            ProctoringIncidentRepository incidentRepository,
            ProctorAnnouncementRepository announcementRepository,
            ExamAnswerRedisBuffer redisBuffer,
            SimilarityDetectionService similarityService,
            SimpMessagingTemplate messagingTemplate,
            ObjectMapper objectMapper
    ) {
        this.examRepository = examRepository;
        this.attemptRepository = attemptRepository;
        this.userRepository = userRepository;
        this.incidentRepository = incidentRepository;
        this.announcementRepository = announcementRepository;
        this.redisBuffer = redisBuffer;
        this.similarityService = similarityService;
        this.messagingTemplate = messagingTemplate;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public IncidentResponse reportIncident(
            AuthenticatedUser principal,
            UUID attemptId,
            ReportIncidentRequest request
    ) {
        ExamAttempt attempt = attemptRepository.findByIdAndEstablishmentId(attemptId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attemptId));

        if (!attempt.getLearnerId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ATTEMPT_OWNER", "You do not own this exam attempt.");
        }

        Instant now = Instant.now();
        ProctoringIncident incident = new ProctoringIncident();
        incident.setEstablishmentId(principal.establishmentId());
        incident.setExamId(attempt.getExamId());
        incident.setAttemptId(attempt.getId());
        incident.setLearnerId(principal.userId());
        incident.setIncidentType(request.incidentType());
        incident.setSeverity(request.incidentType().defaultSeverity());
        incident.setDetails(request.details());
        incident.setClientTimestamp(request.clientTimestamp() != null ? request.clientTimestamp() : now);
        incident.setServerTimestamp(now);
        incident = incidentRepository.save(incident);

        IncidentResponse dto = new IncidentResponse(
                incident.getId(),
                incident.getAttemptId(),
                incident.getLearnerId(),
                principal.fullName(),
                incident.getIncidentType(),
                incident.getSeverity(),
                incident.getDetails(),
                incident.getClientTimestamp(),
                incident.getServerTimestamp()
        );

        broadcast("/topic/proctor." + attempt.getExamId(), Map.of(
                "type", "PROCTOR_INCIDENT",
                "incident", dto
        ));

        return dto;
    }

    @Transactional(readOnly = true)
    public ProctorRoomSnapshotResponse getProctorRoom(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        Instant now = Instant.now();
        List<ExamAttempt> attempts = attemptRepository.findAllByExamIdOrderByServerStartedAtAsc(exam.getId());
        List<UUID> learnerIds = attempts.stream().map(ExamAttempt::getLearnerId).distinct().toList();
        Map<UUID, User> usersById = learnerIds.isEmpty()
                ? Map.of()
                : userRepository.findAllByIdInAndEstablishmentId(learnerIds, principal.establishmentId())
                        .stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));

        List<ProctoringIncident> allIncidents = incidentRepository.findAllByExamIdOrderByServerTimestampDesc(exam.getId());
        Map<UUID, List<ProctoringIncident>> incidentsByAttempt = allIncidents.stream()
                .collect(Collectors.groupingBy(ProctoringIncident::getAttemptId));

        // Gather merged answers (PostgreSQL + Redis buffer) for all candidates to compute similarity & timing indicators
        Map<UUID, Map<UUID, ExamAnswerRedisBuffer.BufferedAnswerEntry>> answersByAttempt = new LinkedHashMap<>();
        Map<UUID, String> combinedTextByAttempt = new LinkedHashMap<>();
        List<Long> cohortResponseTimes = new ArrayList<>();

        for (ExamAttempt attempt : attempts) {
            var merged = redisBuffer.getMergedAnswers(attempt.getId());
            answersByAttempt.put(attempt.getId(), merged);
            StringBuilder textBlob = new StringBuilder();
            for (var entry : merged.values()) {
                if (entry.responseTimeMs() > 0) {
                    cohortResponseTimes.add(entry.responseTimeMs());
                }
                Map<String, Object> payload = parseMap(entry.answerPayloadJson());
                Object freeText = payload.get("text");
                Object code = payload.get("code");
                if (freeText != null) textBlob.append(' ').append(freeText);
                if (code != null) textBlob.append(' ').append(code);
            }
            combinedTextByAttempt.put(attempt.getId(), textBlob.toString().trim());
        }

        List<CandidateRadarRow> rows = new ArrayList<>();
        int activeCount = 0;
        int redCount = 0;
        int amberCount = 0;

        for (ExamAttempt attempt : attempts) {
            User learner = usersById.get(attempt.getLearnerId());
            String learnerName = learner != null ? learner.getFullName() : "Candidate";
            String learnerEmail = learner != null ? learner.getEmail() : "";

            List<ProctoringIncident> attIncidents = incidentsByAttempt.getOrDefault(attempt.getId(), List.of());
            int highCount = (int) attIncidents.stream().filter(i -> i.getSeverity() == IncidentSeverity.HIGH).count();
            int medCount = (int) attIncidents.stream().filter(i -> i.getSeverity() == IncidentSeverity.MEDIUM).count();

            var merged = answersByAttempt.getOrDefault(attempt.getId(), Map.of());
            List<Long> candidateTimes = merged.values().stream().map(ExamAnswerRedisBuffer.BufferedAnswerEntry::responseTimeMs).toList();
            int abnormalTiming = similarityService.countAbnormalResponseTimes(candidateTimes, cohortResponseTimes);

            // Pairwise n-gram cosine similarity against other candidates in the same exam
            double maxSim = 0.0;
            String mostSimilarName = null;
            String myText = combinedTextByAttempt.getOrDefault(attempt.getId(), "");
            if (!myText.isBlank()) {
                for (ExamAttempt other : attempts) {
                    if (other.getId().equals(attempt.getId())) continue;
                    String otherText = combinedTextByAttempt.getOrDefault(other.getId(), "");
                    if (otherText.isBlank()) continue;
                    double sim = similarityService.computeTextCosineSimilarity(myText, otherText);
                    if (sim > maxSim) {
                        maxSim = sim;
                        User otherUser = usersById.get(other.getLearnerId());
                        mostSimilarName = otherUser != null ? otherUser.getFullName() : other.getLearnerId().toString();
                    }
                }
            }

            int riskScore = similarityService.computeRiskScore(highCount, medCount, abnormalTiming, maxSim);
            RiskLevel riskLevel = RiskLevel.fromScore(riskScore);

            if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) activeCount++;
            if (riskLevel == RiskLevel.RED) redCount++;
            else if (riskLevel == RiskLevel.AMBER) amberCount++;

            List<UUID> qIds = objectMapper.readValue(attempt.getQuestionOrderJson(), UUID_LIST_TYPE);
            long remaining = attempt.getStatus() == AttemptStatus.IN_PROGRESS
                    ? Math.max(0L, Duration.between(now, attempt.getEffectiveDeadlineAt()).getSeconds())
                    : 0L;

            rows.add(new CandidateRadarRow(
                    attempt.getId(),
                    attempt.getLearnerId(),
                    learnerName,
                    learnerEmail,
                    attempt.getStatus(),
                    remaining,
                    merged.size(),
                    qIds.size(),
                    attempt.getProctorGrantedExtraSeconds() / 60,
                    attIncidents.size(),
                    highCount,
                    abnormalTiming,
                    maxSim,
                    mostSimilarName,
                    riskScore,
                    riskLevel,
                    attempt.getLastActivityAt()
            ));
        }

        // Sort highest risk candidates to the top of the Proctor Radar
        rows.sort(Comparator.comparingInt(CandidateRadarRow::riskScore).reversed());

        List<IncidentResponse> recentIncidents = allIncidents.stream()
                .limit(30)
                .map(i -> {
                    User u = usersById.get(i.getLearnerId());
                    return new IncidentResponse(
                            i.getId(), i.getAttemptId(), i.getLearnerId(),
                            u != null ? u.getFullName() : "Candidate",
                            i.getIncidentType(), i.getSeverity(), i.getDetails(),
                            i.getClientTimestamp(), i.getServerTimestamp()
                    );
                })
                .toList();

        List<AnnouncementResponse> announcements = announcementRepository
                .findAllByExamIdOrderByCreatedAtDesc(exam.getId())
                .stream()
                .limit(15)
                .map(a -> new AnnouncementResponse(a.getId(), a.getExamId(), a.getProctorId(), a.getMessage(), a.getCreatedAt()))
                .toList();

        return new ProctorRoomSnapshotResponse(
                exam.getId(),
                exam.getTitle(),
                now,
                attempts.size(),
                activeCount,
                redCount,
                amberCount,
                rows,
                recentIncidents,
                announcements
        );
    }

    @Transactional
    public AnnouncementResponse sendAnnouncement(
            AuthenticatedUser principal,
            UUID examId,
            AnnouncementRequest request
    ) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        ProctorAnnouncement entity = new ProctorAnnouncement();
        entity.setEstablishmentId(principal.establishmentId());
        entity.setExamId(exam.getId());
        entity.setProctorId(principal.userId());
        entity.setMessage(request.message().trim());
        entity = announcementRepository.save(entity);

        AnnouncementResponse dto = new AnnouncementResponse(
                entity.getId(), entity.getExamId(), entity.getProctorId(), entity.getMessage(), entity.getCreatedAt()
        );

        broadcast("/topic/exam." + exam.getId() + ".session", Map.of(
                "type", "ANNOUNCEMENT",
                "announcement", dto
        ));
        return dto;
    }

    @Transactional
    public GrantExtraTimeResponse grantExtraTime(
            AuthenticatedUser principal,
            UUID examId,
            GrantExtraTimeRequest request
    ) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        List<ExamAttempt> targets;
        if (request.attemptId() != null) {
            ExamAttempt single = attemptRepository.findByIdAndEstablishmentId(request.attemptId(), principal.establishmentId())
                    .filter(a -> a.getExamId().equals(exam.getId()))
                    .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", request.attemptId()));
            targets = List.of(single);
        } else {
            targets = attemptRepository.findAllByExamIdAndStatus(exam.getId(), AttemptStatus.IN_PROGRESS);
        }

        int deltaSeconds = request.extraMinutes() * 60;
        Instant now = Instant.now();

        for (ExamAttempt attempt : targets) {
            attempt.setProctorGrantedExtraSeconds(attempt.getProctorGrantedExtraSeconds() + deltaSeconds);
            attempt.setEffectiveDeadlineAt(attempt.getEffectiveDeadlineAt().plusSeconds(deltaSeconds));
            attemptRepository.save(attempt);

            broadcast("/topic/exam." + exam.getId() + ".candidate." + attempt.getLearnerId(), Map.of(
                    "type", "EXTRA_TIME_GRANTED",
                    "extraMinutes", request.extraMinutes(),
                    "effectiveDeadlineAt", attempt.getEffectiveDeadlineAt().toString(),
                    "reason", request.reason() != null ? request.reason() : ""
            ));
        }

        if (request.attemptId() == null) {
            broadcast("/topic/exam." + exam.getId() + ".session", Map.of(
                    "type", "SESSION_EXTRA_TIME_GRANTED",
                    "extraMinutes", request.extraMinutes(),
                    "reason", request.reason() != null ? request.reason() : ""
            ));
        }

        return new GrantExtraTimeResponse(exam.getId(), targets.size(), request.extraMinutes(), now);
    }

    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) return Map.of();
        return objectMapper.readValue(json, MAP_TYPE);
    }

    private void broadcast(String destination, Object payload) {
        try {
            messagingTemplate.convertAndSend(destination, payload);
        } catch (Exception ignored) {
        }
    }
}
