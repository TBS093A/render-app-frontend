import { useEffect, useReducer, useState } from 'react';
import { applyJobEvent, isJobFinished, jobs, openJobEvents } from '../services';

/**
 * Job detail kept up to date by its event stream. The stream starts with a snapshot; when the
 * server closes it (job finished, or the connection dropped) the job is read once more over
 * REST, so the final state (result, errors) is always the backend's.
 */
export function useJobLive(jobId) {
    const [job, dispatch] = useReducer(applyJobEvent, null);
    const [connection, setConnection] = useState('connecting'); // connecting | live | closed
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!jobId) return undefined;
        setConnection('connecting');
        setError(null);
        const reload = () =>
            jobs
                .get(jobId)
                .then((fresh) => dispatch({ type: 'job.snapshot', job: fresh }))
                .catch(setError);

        const close = openJobEvents(jobId, {
            onEvent: (event) => {
                setConnection('live');
                dispatch(event);
            },
            onClose: () => {
                setConnection('closed');
                reload();
            },
        });
        return close;
    }, [jobId]);

    return { job, connection: isJobFinished(job) ? 'closed' : connection, error };
}
