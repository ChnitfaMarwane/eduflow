import type { SaveAnswerPayload } from '../types/exam';

const DB_NAME = 'eduflow_exam_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_answers';

export interface QueuedAnswerRecord {
  key: string; // `${attemptId}:${questionId}`
  attemptId: string;
  answer: SaveAnswerPayload;
}

const memoryFallback = new Map<string, QueuedAnswerRecord>();

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        store.createIndex('by_attempt', 'attemptId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const offlineExamQueue = {
  async enqueue(attemptId: string, answer: SaveAnswerPayload): Promise<void> {
    const record: QueuedAnswerRecord = {
      key: `${attemptId}:${answer.questionId}`,
      attemptId,
      answer,
    };

    if (!hasIndexedDb()) {
      const existing = memoryFallback.get(record.key);
      if (!existing || answer.clientSequence >= existing.answer.clientSequence) {
        memoryFallback.set(record.key, record);
      }
      return;
    }

    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(record.key);
        getReq.onsuccess = () => {
          const existing = getReq.result as QueuedAnswerRecord | undefined;
          if (!existing || answer.clientSequence >= existing.answer.clientSequence) {
            store.put(record);
          }
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      memoryFallback.set(record.key, record);
    }
  },

  async listByAttempt(attemptId: string): Promise<SaveAnswerPayload[]> {
    if (!hasIndexedDb()) {
      return Array.from(memoryFallback.values())
        .filter((r) => r.attemptId === attemptId)
        .map((r) => r.answer)
        .sort((a, b) => a.clientSequence - b.clientSequence);
    }

    try {
      const db = await openDb();
      return await new Promise<SaveAnswerPayload[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const index = tx.objectStore(STORE_NAME).index('by_attempt');
        const req = index.getAll(attemptId);
        req.onsuccess = () => {
          db.close();
          const records = (req.result as QueuedAnswerRecord[]) ?? [];
          resolve(records.map((r) => r.answer).sort((a, b) => a.clientSequence - b.clientSequence));
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return Array.from(memoryFallback.values())
        .filter((r) => r.attemptId === attemptId)
        .map((r) => r.answer);
    }
  },

  async removeSynced(attemptId: string, syncedAnswers: SaveAnswerPayload[]): Promise<void> {
    if (syncedAnswers.length === 0) return;

    if (!hasIndexedDb()) {
      for (const ans of syncedAnswers) {
        const key = `${attemptId}:${ans.questionId}`;
        const existing = memoryFallback.get(key);
        if (existing && existing.answer.clientSequence <= ans.clientSequence) {
          memoryFallback.delete(key);
        }
      }
      return;
    }

    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const ans of syncedAnswers) {
          const key = `${attemptId}:${ans.questionId}`;
          const getReq = store.get(key);
          getReq.onsuccess = () => {
            const existing = getReq.result as QueuedAnswerRecord | undefined;
            if (existing && existing.answer.clientSequence <= ans.clientSequence) {
              store.delete(key);
            }
          };
        }
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      for (const ans of syncedAnswers) {
        memoryFallback.delete(`${attemptId}:${ans.questionId}`);
      }
    }
  },

  async clearAttempt(attemptId: string): Promise<void> {
    const items = await this.listByAttempt(attemptId);
    await this.removeSynced(attemptId, items);
  },
};
