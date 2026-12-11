import { useEffect, useReducer, useState } from 'react';
import { applyJobEvent, isJobFinished, jobs, openJobEvents } from '../services';

const EXECUTOR_REFRESH_EVENTS = new Set([
    'task.assigned',
    'task.started',
    'task.succeeded',
    'task.failed',
    'task.requeued',
    'task.lost',
    'task.preempted',
    'job.running',
    'job.succeeded',
    'job.failed',
    'job.cancelled',
]);

/**
 * Job detail kept up to date by its event stream. The stream starts with a snapshot; when task
 * assignments or attempts transition (or when the stream closes), the job is refreshed over REST
 * so executor node names, GPU allocations, and final results stay exact.
 */
export function useJobLive(jobId) {
    const [job, dispatch] = useReducer(applyJobEvent, null);
    const [connection, setConnection] = useState('connecting'); // connecting | live | closed
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!jobId) return undefined;
        let cancelled = false;
        let refreshTimer = null;
        setConnection('connecting');
        setError(null);

        const reload = () =>
            jobs
                .get(jobId)
                .then((fresh) => {
                    if (!cancelled) dispatch({ type: 'job.snapshot', job: fresh });
                })
                .catch((err) => {
                    if (!cancelled) setError(err);
                });

        const scheduleReload = () => {
            if (refreshTimer) return;
            refreshTimer = setTimeout(() => {
                refreshTimer = null;
                reload();
            }, 250);
        };

        const close = openJobEvents(jobId, {
            onEvent: (event) => {
                setConnection('live');
                dispatch(event);
                if (EXECUTOR_REFRESH_EVENTS.has(event?.type)) {
                    scheduleReload();
                }
            },
            onClose: () => {
                setConnection('closed');
                reload();
            },
        });
        return () => {
            cancelled = true;
            if (refreshTimer) clearTimeout(refreshTimer);
            close();
        };
    }, [jobId]);

    return { job, connection: isJobFinished(job) ? 'closed' : connection, error };
}
