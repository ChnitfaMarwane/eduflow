package com.eduflow.gamification.service;

import com.eduflow.gamification.event.ActiveMinuteRecordedEvent;
import com.eduflow.gamification.event.ChapterBossDefeatedEvent;
import com.eduflow.gamification.event.FinalBossDefeatedEvent;
import com.eduflow.gamification.event.LessonCompletedEvent;
import com.eduflow.gamification.event.QuizSubmittedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Decoupled asynchronous Spring Event listeners for the Game Layer.
 * Core curriculum/practice services publish domain events without coupling to XP, badges, or leaderboards.
 */
@Component
public class GamificationEventListener {

    private static final Logger log = LoggerFactory.getLogger(GamificationEventListener.class);

    private final GamificationRewardService rewardService;

    public GamificationEventListener(GamificationRewardService rewardService) {
        this.rewardService = rewardService;
    }

    @Async("eduflowAsyncExecutor")
    @EventListener
    public void onLessonCompleted(LessonCompletedEvent event) {
        try {
            rewardService.processLessonCompleted(event);
        } catch (Exception ex) {
            log.warn("Failed to process LessonCompletedEvent for lesson {}: {}", event.lessonId(), ex.getMessage());
        }
    }

    @Async("eduflowAsyncExecutor")
    @EventListener
    public void onChapterBossDefeated(ChapterBossDefeatedEvent event) {
        try {
            rewardService.processChapterBossDefeated(event);
        } catch (Exception ex) {
            log.warn("Failed to process ChapterBossDefeatedEvent for boss {}: {}", event.bossId(), ex.getMessage());
        }
    }

    @Async("eduflowAsyncExecutor")
    @EventListener
    public void onFinalBossDefeated(FinalBossDefeatedEvent event) {
        try {
            rewardService.processFinalBossDefeated(event);
        } catch (Exception ex) {
            log.warn("Failed to process FinalBossDefeatedEvent for boss {}: {}", event.bossId(), ex.getMessage());
        }
    }

    @Async("eduflowAsyncExecutor")
    @EventListener
    public void onQuizSubmitted(QuizSubmittedEvent event) {
        try {
            rewardService.processQuizSubmitted(event);
        } catch (Exception ex) {
            log.warn("Failed to process QuizSubmittedEvent for source {}: {}", event.sourceKey(), ex.getMessage());
        }
    }

    @Async("eduflowAsyncExecutor")
    @EventListener
    public void onActiveMinuteRecorded(ActiveMinuteRecordedEvent event) {
        try {
            rewardService.processActiveMinuteRecorded(event);
        } catch (Exception ex) {
            log.warn("Failed to process ActiveMinuteRecordedEvent for learner {}: {}", event.learnerId(), ex.getMessage());
        }
    }
}
