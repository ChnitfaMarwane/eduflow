package com.eduflow.exam.service;

import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Authoritative server-side exam clock service:
 * 1. Broadcasts server UTC ticks over WebSocket so browsers never rely on local clocks.
 * 2. Automatically finalizes expired IN_PROGRESS attempts as TIMED_OUT after grace window.
 */
@Service
public class ExamTimerBroadcastService {

    private static final Logger log = LoggerFactory.getLogger(ExamTimerBroadcastService.class);
    private static final long AUTO_TIMEOUT_GRACE_SECONDS = 10L;

    private final ExamAttemptRepository attemptRepository;
    private final ExamRepository examRepository;
    private final ExamService examService;
    private final SimpMessagingTemplate messagingTemplate;

    public ExamTimerBroadcastService(
            ExamAttemptRepository attemptRepository,
            ExamRepository examRepository,
            ExamService examService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.attemptRepository = attemptRepository;
        this.examRepository = examRepository;
        this.examService = examService;
        this.messagingTemplate = messagingTemplate;
    }

    @Scheduled(fixedRateString = "${eduflow.exam.timer-sync-interval-ms:5000}")
    public void syncActiveTimersAndExpireTimedOut() {
        Instant now = Instant.now();
        List<ExamAttempt> activeAttempts = attemptRepository.findAllByStatus(AttemptStatus.IN_PROGRESS);
        if (activeAttempts.isEmpty()) {
            return;
        }

        // 1. Broadcast authoritative server time to every active exam session
        Set<UUID> activeExamIds = activeAttempts.stream()
                .map(ExamAttempt::getExamId)
                .collect(Collectors.toSet());
        for (UUID examId : activeExamIds) {
            try {
                Object payload = Map.of(
                        "type", "SERVER_TIME_SYNC",
                        "serverNowUtc", now.toString()
                );
                messagingTemplate.convertAndSend("/topic/exam." + examId + ".session", payload);
            } catch (Exception ex) {
                log.debug("Failed to broadcast timer sync for exam {}: {}", examId, ex.getMessage());
            }
        }

        // 2. Auto-finalize expired attempts beyond network grace cutoff
        Instant cutoff = now.minusSeconds(AUTO_TIMEOUT_GRACE_SECONDS);
        List<ExamAttempt> expired = attemptRepository
                .findAllByStatusAndEffectiveDeadlineAtBefore(AttemptStatus.IN_PROGRESS, cutoff);
        for (ExamAttempt attempt : expired) {
            try {
                Exam exam = examRepository.findById(attempt.getExamId()).orElse(null);
                if (exam != null) {
                    examService.finalizeAttemptInternal(exam, attempt, AttemptStatus.TIMED_OUT);
                }
            } catch (Exception ex) {
                log.warn("Could not auto-finalize timed-out attempt {}: {}", attempt.getId(), ex.getMessage());
            }
        }
    }
}
