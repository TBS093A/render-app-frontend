const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/** "12345" or 12345 -> "12.1 KB"; any other string is shown as it is. */
export function formatBytes(value) {
    const bytes = Number(value);
    if (value === null || value === undefined || value === '') return '-';
    if (!Number.isFinite(bytes)) return String(value);
    let size = bytes;
    let unit = 0;
    while (size >= 1024 && unit < UNITS.length - 1) {
        size /= 1024;
        unit += 1;
    }
    return `${size.toFixed(unit ? 1 : 0)} ${UNITS[unit]}`;
}

// The backend sends naive UTC timestamps (no zone suffix).
export const parseDate = (value) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);

export function formatDate(value) {
    if (!value) return '-';
    return parseDate(value).toLocaleString();
}

export function formatAgo(value, now = Date.now()) {
    if (!value) return 'never';
    const seconds = Math.max(0, Math.round((now - parseDate(value).getTime()) / 1000));
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
    return `${Math.floor(seconds / 86400)} d ago`;
}

export const formatPercent = (fraction) => `${Math.round((fraction || 0) * 100)}%`;

export const shortId = (id) => String(id).slice(0, 8);

// Status values of servers, jobs and tasks -> the status-text modifiers in general.scss.
const STATUS_CLASSES = {
    ONLINE: 'active',
    OFFLINE: 'inactive',
    PENDING: 'queued',
    ASSIGNED: 'queued',
    RUNNING: 'in-progress',
    SUCCEEDED: 'completed',
    FAILED: 'failed',
    CANCELLED: 'cancelled',
    // attempts and result verification
    REJECTED: 'failed',
    PREEMPTED: 'cancelled', // stopped for the node owner's or more urgent work, queued again
    PASSED: 'completed',
    INCONCLUSIVE: 'cancelled',
    SKIPPED: 'inactive',
    CHECKPOINT_REQUESTED: 'queued',
    // plugins & unified operations (PLG02, PLG04, PLG06)
    ENABLED: 'active',
    INSTALLED: 'queued',
    DISABLED: 'inactive',
    DEGRADED: 'failed',
    TIMED_OUT: 'failed',
    // node lifecycle (S05)
    SCHEDULABLE: 'active',
    CORDONED: 'queued',
    DRAINING: 'in-progress',
    MAINTENANCE: 'inactive',
    QUARANTINED: 'failed',
};

/** A node's reputation (0..1, from checks of its results on other nodes) with its record. */
export function formatReputation(server) {
    const passed = server.checks_passed || 0;
    const failed = server.checks_failed || 0;
    const record = passed + failed ? `${passed} passed, ${failed} failed` : 'not checked yet';
    return `${formatPercent(server.reputation ?? 0.5)} (${record})`;
}

export const statusClass = (status) => STATUS_CLASSES[status] || 'inactive';

/** GPU info from the agent: a list of {name, memory (MiB), memory_used, ...} or a single object. */
export function formatGpu(gpu) {
    const list = Array.isArray(gpu) ? gpu : gpu ? [gpu] : [];
    if (!list.length) return 'no GPU reported';
    return list
        .map((item) => {
            if (typeof item === 'string') return item;
            const memory = item.memory;
            return [item.name || item.model || 'GPU', memory ? `${Math.round(memory / 1024)} GB` : null]
                .filter(Boolean)
                .join(' ');
        })
        .join(', ');
}
