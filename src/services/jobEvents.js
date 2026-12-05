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

const average = (tasks) => (tasks.length ? tasks.reduce((sum, t) => sum + (t.progress || 0), 0) / tasks.length : 0);

function applyTaskEvent(task, event) {
    const next = { ...task };
    if (event.type === 'task.progress') {
        next.progress = event.progress ?? task.progress;
        if (event.log_lines?.length) next.log = [...(task.log || []), ...event.log_lines].slice(-LOG_LINES_KEPT);
    }
    const status = TASK_STATUS_BY_EVENT[event.type];
    if (status) next.status = status;
    if (event.type === 'task.succeeded') next.progress = 1;
    if (event.type === 'task.failed') next.error = event.error;
    if (event.type === 'task.requeued') next.attempts = event.attempts;
    return next;
}

/** Pure reducer: the job detail (as GET /jobs/{id} returns it) after one event. */
export function applyJobEvent(job, event) {
    if (event.type === 'job.snapshot') return event.job;
    if (!job) return job;

    if (event.task_id !== undefined && event.type.startsWith('task.')) {
        const tasks = job.tasks.map((task) => (task.id === event.task_id ? applyTaskEvent(task, event) : task));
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
