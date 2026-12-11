import React, { useCallback, useEffect, useState } from 'react';
import { isCheckTask, isJobFinished, jobs, pipelines } from '../../../../services';
import { useJobLive } from '../../../../hooks/useJobLive';
import { formatDate, formatPercent, shortId } from '../../../../utils/format';
import { FileListing } from '../../../FileListing';
import { DetailRows, Message, ProgressBar, StatusText, errorText } from '../../../ui';
import { useDashboard } from '../../DashboardContext';

const describeSpec = (spec) =>
    Object.entries(spec || {})
        .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`)
        .join(', ');

const ACTIVE_ATTEMPT = ['ASSIGNED', 'RUNNING'];

/** The full log of a task's latest finished attempt: asks for a presigned link, then offers it. */
function FullLog({ jobId, task }) {
    const attempt = task.attempt_list?.[task.attempt_list.length - 1];
    const [link, setLink] = useState(null);
    const [error, setError] = useState(null);
    if (!attempt || ACTIVE_ATTEMPT.includes(attempt.status)) return null;
    if (link) {
        return (
            <a className="link-button" href={link} target="_blank" rel="noreferrer">
                Open full log (attempt #{attempt.id})
            </a>
        );
    }
    const load = () => jobs.attemptLog(jobId, attempt.id).then(({ url }) => setLink(url), (err) => setError(errorText(err)));
    return (
        <>
            <button className="link-button" onClick={load}>
                Full log
            </button>
            {error && <span className="task-error"> {error}</span>}
        </>
    );
}

// What a task's verification means for its result (see the backend's xgpu.verification).
const VERIFICATION_LABELS = {
    PENDING: 'being checked on another node',
    PASSED: 'confirmed by another node',
    FAILED: 'rejected by another node',
    INCONCLUSIVE: 'check inconclusive',
    SKIPPED: 'not checked',
};

function Verification({ task }) {
    if (!task.verification) return null;
    return (
        <>
            {' '}
            - result: <StatusText status={task.verification} /> <span className="task-spec">{VERIFICATION_LABELS[task.verification]}</span>
        </>
    );
}

function TaskRow({ jobId, task, checked }) {
    return (
        <div className={`task-row${checked ? ' check-task' : ''}`}>
            <div className="task-info">
                <div className="task-name">
                    {checked ? `Check of task #${checked.index}` : `Task #${task.index}`}{' '}
                    <span className="task-spec">{describeSpec(task.spec)}</span>
                </div>
                <div className="task-status">
                    <StatusText status={task.status} /> - attempts: {task.attempts}
                    <Verification task={task} />
                </div>
                <div className="task-progress">
                    <div className="progress-bar">
                        <div className="progress-fill" style={{ width: formatPercent(task.progress) }} />
                    </div>
                    <span>{formatPercent(task.progress)}</span>
                </div>
                {task.error && <div className="task-error">{task.error}</div>}
                {task.log?.length > 0 && <pre className="code-block task-log">{task.log.join('\n')}</pre>}
                <FullLog jobId={jobId} task={task} />
            </div>
        </div>
    );
}

/** Result of a finished job: links to the render or dataset it made, other values as they are. */
function JobResult({ result }) {
    const { open } = useDashboard();
    if (!result) return null;
    const { render_id: renderId, dataset_id: datasetId, ai_model_id: aiModelId, ...rest } = result;
    return (
        <>
            {renderId != null && (
                <button className="update-button" onClick={() => open('renders', renderId)}>
                    <i className="fas fa-image" /> Open render #{renderId}
                </button>
            )}
            {datasetId != null && (
                <button className="update-button" onClick={() => open('datasets', datasetId)}>
                    <i className="fas fa-database" /> Open dataset #{datasetId}
                </button>
            )}
            {aiModelId != null && (
                <button className="update-button" onClick={() => open('ai-models', aiModelId)}>
                    <i className="fas fa-robot" /> Open AI model #{aiModelId}
                </button>
            )}
            {Object.keys(rest).length > 0 && <pre className="code-block">{JSON.stringify(rest, null, 2)}</pre>}
        </>
    );
}

/** Files a finished job produced (images, labels, video...), with download links. A 404 means the
 * workload keeps no files of its own: nothing is shown. */
function JobOutputs({ jobId }) {
    const load = useCallback((page) => jobs.outputs(jobId, page), [jobId]);
    return <FileListing load={load} />;
}

const PIPELINE_POLL_MS = 5000;

/**
 * The pipeline a job is a step of: every step with its job. Reloaded when this job's status
 * changes and, while the pipeline runs, every few seconds (the next step starts a moment later).
 */
function PipelineSteps({ pipelineId, jobId, jobStatus }) {
    const { open } = useDashboard();
    const [pipeline, setPipeline] = useState(null);
    const [error, setError] = useState(null);
    const running = pipeline && !isJobFinished(pipeline);

    useEffect(() => {
        const load = () => pipelines.get(pipelineId).then(setPipeline, setError);
        load();
        if (!running && pipeline) return undefined;
        const timer = setInterval(load, PIPELINE_POLL_MS);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pipelineId, jobStatus, running]);

    if (error) return <Message>{errorText(error)}</Message>;
    if (!pipeline) return null;
    return (
        <>
            <h3>
                Pipeline {pipeline.name || shortId(pipeline.id)} <StatusText status={pipeline.status} />
            </h3>
            {pipeline.error && <Message>{pipeline.error}</Message>}
            {pipeline.steps.map((step) => (
                <div className="detail-row pipeline-step" key={step.index}>
                    <span className="detail-label">
                        {step.index + 1}. {step.workload_type}:
                    </span>
                    <span className="detail-value">
                        {!step.job && 'waiting for the previous step'}
                        {step.job && step.job.id === jobId && <StatusText status={step.job.status} />}
                        {step.job && step.job.id !== jobId && (
                            <button className="link-button" onClick={() => open('jobs', step.job.id)}>
                                Job {shortId(step.job.id)} - {step.job.status}
                            </button>
                        )}
                    </span>
                </div>
            ))}
        </>
    );
}

/** A job that is a trial of a sweep links to it (the other trials and the best one). */
function SweepLink({ sweepId, trial }) {
    const { open } = useDashboard();
    return (
        <div className="detail-row">
            <span className="detail-label">Sweep:</span>
            <span className="detail-value">
                <button className="link-button" onClick={() => open('sweeps', sweepId)}>
                    Trial {trial} of sweep {shortId(sweepId)}
                </button>
            </span>
        </div>
    );
}

const CONNECTION_LABELS ={ connecting: 'connecting...', live: 'live', closed: 'not live (finished or disconnected)' };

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
                    ['Project', job.project_id ? `#${job.project_id}` : undefined],
                    ['Secrets', job.secret_refs?.length ? job.secret_refs.join(', ') : undefined],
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
            {job.pipeline_id && <PipelineSteps pipelineId={job.pipeline_id} jobId={job.id} jobStatus={job.status} />}
            {job.sweep_id && <SweepLink sweepId={job.sweep_id} trial={job.sweep_trial} />}
            {job.status === 'SUCCEEDED' && <JobOutputs jobId={job.id} />}
            <h3>Tasks ({job.tasks.filter((task) => !isCheckTask(task)).length})</h3>
            {job.tasks
                .filter((task) => !isCheckTask(task))
                .flatMap((task) => [
                    <TaskRow key={task.id} jobId={job.id} task={task} />,
                    ...job.tasks
                        .filter((check) => check.verifies_task_id === task.id)
                        .map((check) => <TaskRow key={check.id} jobId={job.id} task={check} checked={task} />),
                ])}
        </>
    );
}

export default JobDetails;
