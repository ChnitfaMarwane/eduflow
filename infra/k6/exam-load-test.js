import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Trend } from 'k6/metrics';

/**
 * EduFlow High-Stakes Exam Load Test (k6)
 *
 * Simulates concurrent students logging in, discovering an active exam,
 * starting/resuming an attempt, autosaving multiple answers into the Redis AOF
 * write-buffer, and submitting their attempt.
 *
 * Usage:
 *   k6 run -e BASE_URL=http://localhost:8080 -e VUS=50 -e DURATION=2m infra/k6/exam-load-test.js
 */

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || '1m';
const EXAM_ID_OVERRIDE = __ENV.EXAM_ID || '';
const ESTABLISHMENT_CODE = __ENV.ESTABLISHMENT_CODE || '';
const STUDENT_EMAIL = __ENV.STUDENT_EMAIL || 'student@eduflow.edu';
const STUDENT_PASSWORD = __ENV.STUDENT_PASSWORD || 'Student123!';
const STUDENT_EMAIL_PREFIX = __ENV.STUDENT_EMAIL_PREFIX || '';
const STUDENT_EMAIL_DOMAIN = __ENV.STUDENT_EMAIL_DOMAIN || 'eduflow.edu';
const STUDENT_POOL_SIZE = Number(__ENV.STUDENT_POOL_SIZE || 0);
const AUTOSAVE_ROUNDS = Number(__ENV.AUTOSAVE_ROUNDS || 4);
const SKIP_SUBMIT = (__ENV.SKIP_SUBMIT || 'false').toLowerCase() === 'true';

const autosaveDuration = new Trend('autosave_duration', true);
const submitDuration = new Trend('submit_duration', true);

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
    autosave_duration: ['p(95)<200'],
    submit_duration: ['p(95)<500'],
  },
};

function resolveStudentEmail() {
  if (STUDENT_EMAIL_PREFIX && STUDENT_POOL_SIZE > 0) {
    const idx = ((__VU - 1) % STUDENT_POOL_SIZE) + 1;
    return `${STUDENT_EMAIL_PREFIX}${idx}@${STUDENT_EMAIL_DOMAIN}`;
  }
  return STUDENT_EMAIL;
}

function buildAnswerPayload(question, roundIndex) {
  const optionsList = Array.isArray(question.options) ? question.options : [];
  if (optionsList.length > 0) {
    const chosen = optionsList[roundIndex % optionsList.length];
    if (question.questionType === 'MULTI_SELECT') {
      return { selectedOptionIds: [chosen.id] };
    }
    return { selectedOptionId: chosen.id };
  }
  return {
    text: `Load test answer from VU ${__VU} (iter ${__ITER}, round ${roundIndex})`,
  };
}

export default function () {
  const jsonHeaders = { 'Content-Type': 'application/json' };

  // 1. Authenticate student
  const loginBody = {
    email: resolveStudentEmail(),
    password: STUDENT_PASSWORD,
  };
  if (ESTABLISHMENT_CODE) {
    loginBody.establishmentCode = ESTABLISHMENT_CODE;
  }

  const loginRes = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify(loginBody),
    { headers: jsonHeaders, tags: { endpoint: 'auth_login' } }
  );

  const loginOk = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'login returned accessToken': (r) => Boolean(r.json('accessToken')),
  });
  if (!loginOk) {
    fail(`Login failed (${loginRes.status}): ${loginRes.body}`);
  }

  const token = loginRes.json('accessToken');
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Discover an active exam
  const examsRes = http.get(`${BASE_URL}/api/v1/exams`, {
    headers: authHeaders,
    tags: { endpoint: 'list_exams' },
  });

  const examsOk = check(examsRes, {
    'list exams status is 200': (r) => r.status === 200,
    'list exams returned array': (r) => Array.isArray(r.json()),
  });
  if (!examsOk) {
    sleep(1);
    return;
  }

  const exams = examsRes.json();
  let targetExamId = EXAM_ID_OVERRIDE;
  if (!targetExamId) {
    const activeExam =
      exams.find((e) => e.windowOpen && e.prerequisitesSatisfied !== false && e.myAttemptStatus !== 'SUBMITTED') ||
      exams.find((e) => e.windowOpen) ||
      exams[0];
    if (!activeExam) {
      sleep(1);
      return;
    }
    targetExamId = activeExam.id;
  }

  // 3. Start or resume exam attempt
  const startRes = http.post(
    `${BASE_URL}/api/v1/exams/${targetExamId}/attempts/start`,
    null,
    { headers: authHeaders, tags: { endpoint: 'start_attempt' } }
  );

  const startOk = check(startRes, {
    'start attempt status is 200': (r) => r.status === 200,
    'start attempt returned attemptId': (r) => Boolean(r.json('attemptId')),
  });
  if (!startOk) {
    sleep(1);
    return;
  }

  const session = startRes.json();
  const attemptId = session.attemptId;
  const questions = Array.isArray(session.questions) ? session.questions : [];

  // 4. Perform multiple autosave requests into Redis AOF write-buffer
  if (session.status === 'IN_PROGRESS' && questions.length > 0) {
    const rounds = Math.min(AUTOSAVE_ROUNDS, Math.max(questions.length, 1));
    for (let i = 0; i < rounds; i++) {
      const q = questions[i % questions.length];
      const savePayload = {
        questionId: q.questionId,
        payload: buildAnswerPayload(q, i),
        clientSavedAt: new Date().toISOString(),
        responseTimeMs: 800 + i * 250,
        clientSequence: __ITER * 100 + i + 1,
      };

      const saveRes = http.put(
        `${BASE_URL}/api/v1/exam-attempts/${attemptId}/answers`,
        JSON.stringify(savePayload),
        { headers: authHeaders, tags: { endpoint: 'autosave_answer' } }
      );

      autosaveDuration.add(saveRes.timings.duration);

      check(saveRes, {
        'autosave status is 200': (r) => r.status === 200,
        'autosave acknowledged': (r) => r.json('attemptId') === attemptId,
      });

      sleep(0.5);
    }

    // 5. Submit attempt
    if (!SKIP_SUBMIT) {
      const submitRes = http.post(
        `${BASE_URL}/api/v1/exam-attempts/${attemptId}/submit`,
        null,
        { headers: authHeaders, tags: { endpoint: 'submit_attempt' } }
      );

      submitDuration.add(submitRes.timings.duration);

      check(submitRes, {
        'submit status is 200': (r) => r.status === 200,
        'attempt marked submitted': (r) => r.json('status') === 'SUBMITTED',
      });
    }
  }

  sleep(1);
}
