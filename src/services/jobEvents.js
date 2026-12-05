// Live job events over a WebSocket: GET /jobs/{id}/events?token=<user token>.
// The first message is {type: "job.snapshot", job}; then task.* and job.* events follow and the
// server closes the connection after job.succeeded | job.failed | job.cancelled.
import { API_PREFIX } from './client';
import { session } from './session';

export function jobEventsUrl(jobId, token = session.getToken()) {
    const { protocol, host } = window.location;
    const scheme = protocol === 'https:' ? 'wss' : 'ws';
    const query = new URLSearchParams({ token: token || '' });
    return `${scheme}://${host}${API_PREFIX}/jobs/${encodeURIComponent(jobId)}/events?${query}`;
}

/** Opens the stream; returns a function that closes it. */
export function openJobEvents(jobId, { onEvent, onClose }) {
    const socket = new WebSocket(jobEventsUrl(jobId));
    socket.onmessage = (message) => {
        try {
            onEvent(JSON.parse(message.data));
        } catch (error) {
            // ignore frames that are not JSON
        }
    };
    socket.onclose = (event) => onClose?.(event);
    return () => {
        socket.onclose = null;
        socket.close();
    };
}

const TASK_STATUS_BY_EVENT = {
    'task.assigned': 'ASSIGNED',
    'task.running': 'RUNNING',
    'task.succeeded': 'SUCCEEDED',
    'task.failed': 'FAILED',
    'task.requeued': 'PENDING',
};

const JOB_STATUS_BY_EVENT = {
    'job.running': 'RUNNING',
    'job.succeeded': 'SUCCEEDED',
    'job.failed': 'FAILED',
    'job.cancelled': 'CANCELLED',
};

const LOG_LINES_KEPT = 50;

/** A task that re-does part of another task on a different node, to verify its result. */
export const isCheckTask = (task) => task.verifies_task_id != null;

// Like the backend: the job's progress is that of its work, checks are not counted.
const average = (allTasks) => {
    const tasks = allTasks.filter((task) => !isCheckTask(task));
    return tasks.length ? tasks.reduce((sum, t) => sum + (t.progress || 0), 0) / tasks.length : 0;
};

// Attempt status an event moves its attempt to (events carry attempt_id).
const ATTEMPT_STATUS_BY_EVENT = {
    'task.running': 'RUNNING',
    'task.succeeded': 'SUCCEEDED',
    'attempt.failed': 'FAILED',
    'attempt.lost': 'LOST',
    'attempt.cancelled': 'CANCELLED',
    'task.rejected': 'REJECTED',
};

// Verdict on a task's result an event sets (see the backend's xgpu.verification).
const VERIFICATION_BY_EVENT = {
    'task.check_planned': 'PENDING',
    'task.verified': 'PASSED',
    'task.rejected': 'FAILED',
    'task.check_inconclusive': 'INCONCLUSIVE',
};

function applyAttemptEvent(attempts = [], event) {
    const status = ATTEMPT_STATUS_BY_EVENT[event.type];
    if (!status || event.attempt_id === undefined) return attempts;
    const known = attempts.some((attempt) => attempt.id === event.attempt_id);
    if (!known) return [...attempts, { id: event.attempt_id, server_id: event.server_id ?? null, status }];
    return attempts.map((attempt) => (attempt.id === event.attempt_id ? { ...attempt, status } : attempt));
}

function applyTaskEvent(task, event) {
    const next = { ...task, attempt_list: applyAttemptEvent(task.attempt_list, event) };
    if (event.type === 'task.progress') {
        next.progress = event.progress ?? task.progress;
        if (event.log_lines?.length) next.log = [...(task.log || []), ...event.log_lines].slice(-LOG_LINES_KEPT);
    }
    const status = TASK_STATUS_BY_EVENT[event.type];
    if (status) next.status = status;
    if (event.type === 'task.succeeded') next.progress = 1;
    if (event.type === 'task.failed') next.error = event.error;
    if (event.type === 'task.requeued') next.attempts = event.attempts;
    if (VERIFICATION_BY_EVENT[event.type]) next.verification = VERIFICATION_BY_EVENT[event.type];
    if (event.type === 'task.rejected') {
        next.status = event.status;
        next.error = event.error;
        if (event.status === 'PENDING') next.progress = 0;
    }
    return next;
}

/** The check task a `task.check_planned` event announces, shaped like GET /jobs/{id} lists tasks. */
function plannedCheck(event) {
    const check = event.check_task;
    return {
        ...check,
        verifies_task_id: event.task_id,
        status: 'PENDING',
        attempts: 0,
        progress: 0,
        error: null,
        verification: null,
        attempt_list: [],
    };
}

/** Pure reducer: the job detail (as GET /jobs/{id} returns it) after one event. */
export function applyJobEvent(job, event) {
    if (event.type === 'job.snapshot') return event.job;
    if (!job) return job;

    if (event.task_id !== undefined && (event.type.startsWith('task.') || event.type.startsWith('attempt.'))) {
        const tasks = job.tasks.map((task) => (task.id === event.task_id ? applyTaskEvent(task, event) : task));
        const check = event.type === 'task.check_planned' && event.check_task;
        if (check && !tasks.some((task) => task.id === check.id)) tasks.push(plannedCheck(event));
        return { ...job, tasks, progress: average(tasks) };
    }

    const status = JOB_STATUS_BY_EVENT[event.type];
    if (!status) return job;
    return {
        ...job,
        status,
        result: event.result ?? job.result,
        error: event.error ?? job.error,
    };
}
