import { beforeEach, describe, expect, it } from 'vitest';
import { offlineExamQueue } from './offlineExamQueue';

describe('offlineExamQueue', () => {
  const attemptId = 'attempt-test-001';

  beforeEach(async () => {
    await offlineExamQueue.clearAttempt(attemptId);
  });

  it('queues offline answers, keeps highest clientSequence, and drains cleanly after sync', async () => {
    await offlineExamQueue.enqueue(attemptId, {
      questionId: 'q-1',
      payload: { selectedOptionId: 'a' },
      clientSavedAt: '2026-12-17T10:00:00.000Z',
      responseTimeMs: 4000,
      clientSequence: 2,
    });

    // Older sequence must not overwrite newer answer
    await offlineExamQueue.enqueue(attemptId, {
      questionId: 'q-1',
      payload: { selectedOptionId: 'b' },
      clientSavedAt: '2026-12-17T09:59:55.000Z',
      responseTimeMs: 3000,
      clientSequence: 1,
    });

    // Second question
    await offlineExamQueue.enqueue(attemptId, {
      questionId: 'q-2',
      payload: { text: 'FIFO' },
      clientSavedAt: '2026-12-17T10:00:10.000Z',
      responseTimeMs: 6500,
      clientSequence: 3,
    });

    const queued = await offlineExamQueue.listByAttempt(attemptId);
    expect(queued).toHaveLength(2);
    expect(queued[0].questionId).toBe('q-1');
    expect(queued[0].payload).toEqual({ selectedOptionId: 'a' });
    expect(queued[1].questionId).toBe('q-2');

    // Simulate clean resync removal
    await offlineExamQueue.removeSynced(attemptId, queued);
    const remaining = await offlineExamQueue.listByAttempt(attemptId);
    expect(remaining).toHaveLength(0);
  });
});
