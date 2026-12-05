import React, { useEffect } from 'react';
import { isJobFinished } from '../../../../services';
import { useJobLive } from '../../../../hooks/useJobLive';
import { formatDate, formatPercent } from '../../../../utils/format';
import { DetailRows, Message, ProgressBar, StatusText, errorText } from '../../../ui';
import { useDashboard } from '../../DashboardContext';

const describeSpec = (spec) =>
    Object.entries(spec || {})
        .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`)
        .join(', ');

function TaskRow({ task }) {
    return (
        <div className="task-row">
            <div className="task-info">
                <div className="task-name">
                    Task #{task.index} <span className="task-spec">{describeSpec(task.spec)}</span>
                </div>
                <div className="task-status">
                    <StatusText status={task.status} /> - attempts: {task.attempts}
                </div>
                <div className="task-progress">
                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: formatPercent(task.progress) }} />
                    </div>
                    <span>{formatPercent(task.progress)}</span>
                </div>
                {task.error && <div className="task-error">{task.error}</div>}
                {task.log?.length > 0 && <pre className="code-block task-log">{task.log.join('\n')}</pre>}
            </div>
        </div>
    );
}

/** Result of a finished job: a link to the render, other values as they are. */
function JobResult({ result }) {
    const { open } = useDashboard();
    if (!result) return null;
    const { render_id: renderId, ...rest } = result;
    return (
        <>
            {renderId != null && (
                <button className="update-button" onClick={() => open('renders', renderId)}>
                    <i className="fas fa-image" /> Open render #{renderId}
                </button>
            )}
            {Object.keys(rest).length > 0 && <pre className="code-block">{JSON.stringify(rest, null, 2)}</pre>}
        </>
    );
}

const CONNECTION_LABELS = { connecting: 'connecting...', live: 'live', closed: 'not live (finished or disconnected)' };

/** Job with per-task progress following the live event stream. */
export function JobDetails({ jobId, onCancel, onChange }) {
    const { job, connection, error } = useJobLive(jobId);

    // Keep the list row in step with the live job (status, progress, result).
    useEffect(() => {
        if (job) onChange(job);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [job?.status, job?.progress, job?.result]);

    if (!job) return error ? <Message>{errorText(error)}</Message> : <p>Loading job...</p>;

    return (
        <>
            <h3>Job {job.id}</h3>
            <DetailRows
                rows={[
                    ['Workload', job.workload_type],
                    ['Status', <StatusText status={job.status} />],
                    ['Progress', <ProgressBar value={job.progress} />],
                    ['Updates', CONNECTION_LABELS[connection]],
                    ['Priority', job.priority],
                    ['Created', formatDate(job.created_at)],
                    ['Started', formatDate(job.started_at)],
                    ['Finished', formatDate(job.finished_at)],
                    ['Parameters', describeSpec(job.params)],
                ]}
            />
            {job.error && <Message>{job.error}</Message>}
            <div className="action-buttons details-actions">
                {!isJobFinished(job) && (
                    <button className="delete-button" onClick={() => onCancel(job)}>
                        Cancel job
                    </button>
                )}
                <JobResult result={job.result} />
            </div>
            <h3>Tasks ({job.tasks.length})</h3>
            {job.tasks.map((task) => (
                <TaskRow key={task.id} task={task} />
            ))}
        </>
    );
}

export default JobDetails;
