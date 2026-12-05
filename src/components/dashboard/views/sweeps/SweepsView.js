import React, { useEffect, useState } from 'react';
import { JOB_STATUSES, isJobFinished, sweeps } from '../../../../services';
import { useResource } from '../../../../hooks/useResource';
import { resources } from '../../../../redux/resources';
import { formatDate, shortId } from '../../../../utils/format';
import { ResourceList } from '../../../ResourceList';
import { DetailRows, Message, Modal, StatusText, confirmed, errorText } from '../../../ui';
import { useDashboard, useSelection } from '../../DashboardContext';
import { useActionRunner, useModal } from '../../common';
import { SweepForm } from './SweepForm';

const LIST_POLL_MS = 10000;
const DETAILS_POLL_MS = 5000;

const describe = (values) =>
    Object.entries(values || {})
        .map(([key, value]) => `${key}=${typeof value === 'object' ? JSON.stringify(value) : value}`)
        .join(', ');

const progress = (sweep) => {
    const { succeeded = 0, failed = 0 } = sweep.result || {};
    return `${succeeded + failed}/${sweep.trials.length}`;
};

const objectiveText = (objective) => (objective ? `${objective.goal} ${objective.metric}` : 'none');

const columns = [
    { label: 'Sweep', value: (sweep) => sweep.name || shortId(sweep.id) },
    { label: 'Workload', value: (sweep) => sweep.workload_type },
    { label: 'Status', value: (sweep) => sweep.status, render: (sweep) => <StatusText status={sweep.status} /> },
    { label: 'Trials done', value: progress },
    { label: 'Best', value: (sweep) => sweep.result?.best?.metric ?? '' },
    { label: 'Created', value: (sweep) => formatDate(sweep.created_at) },
];

/** Every trial with what it changes, its job and its metric; the best one marked. */
function TrialsTable({ sweep }) {
    const { open } = useDashboard();
    const rows = sweep.result?.trials || [];
    const best = sweep.result?.best?.trial;
    return (
        <table className="trials-table">
            <thead>
                <tr>
                    <th>#</th>
                    <th>Params</th>
                    <th>Status</th>
                    {sweep.objective && <th>{sweep.objective.metric}</th>}
                </tr>
            </thead>
            <tbody>
                {sweep.trials.map((trial) => {
                    const row = rows.find((item) => item.trial === trial.index) || {};
                    const status = trial.job?.status || row.status || 'WAITING';
                    return (
                        <tr key={trial.index} className={trial.index === best ? 'best-trial' : ''}>
                            <td>
                                {trial.index}
                                {trial.index === best && ' ★'}
                            </td>
                            <td>{describe(trial.overrides)}</td>
                            <td>
                                {trial.job ? (
                                    <button className="link-button" onClick={() => open('jobs', trial.job.id)}>
                                        <StatusText status={status} /> job {shortId(trial.job.id)}
                                    </button>
                                ) : (
                                    <StatusText status={status} />
                                )}
                                {row.error && <div className="task-error">{row.error}</div>}
                            </td>
                            {sweep.objective && <td>{row.metric ?? ''}</td>}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

/** A sweep, reloaded every few seconds while its trials run. */
function SweepDetails({ sweepId, onCancel, onChange }) {
    const [sweep, setSweep] = useState(null);
    const [error, setError] = useState(null);
    const running = sweep && !isJobFinished(sweep);

    useEffect(() => {
        const load = () =>
            sweeps.get(sweepId).then((loaded) => {
                setSweep(loaded);
                onChange(loaded);
            }, setError);
        load();
        if (sweep && !running) return undefined;
        const timer = setInterval(load, DETAILS_POLL_MS);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sweepId, running]);

    if (!sweep) return error ? <Message>{errorText(error)}</Message> : <p>Loading sweep...</p>;
    const best = sweep.result?.best;
    return (
        <>
            <h3>Sweep {sweep.name || sweep.id}</h3>
            <DetailRows
                rows={[
                    ['Workload', sweep.workload_type],
                    ['Status', <StatusText status={sweep.status} />],
                    ['Trials done', progress(sweep)],
                    ['At once', sweep.max_parallel],
                    ['Objective', objectiveText(sweep.objective)],
                    ['Best', best ? `trial ${best.trial} (${describe(best.overrides)}): ${best.metric}` : '-'],
                    ['Created', formatDate(sweep.created_at)],
                    ['Finished', formatDate(sweep.finished_at)],
                ]}
            />
            {sweep.error && <Message>{sweep.error}</Message>}
            {!isJobFinished(sweep) && (
                <div className="action-buttons details-actions">
                    <button className="delete-button" onClick={() => onCancel(sweep)}>
                        Cancel sweep
                    </button>
                </div>
            )}
            <h3>Trials ({sweep.trials.length})</h3>
            <TrialsTable sweep={sweep} />
        </>
    );
}

/** Sweeps: one workload over a grid of params, the best trial by a result metric. */
const SweepsDashboard = () => {
    const [selectedId, select] = useSelection();
    const list = useResource(resources.sweeps, { selectedId, pollMs: LIST_POLL_MS });
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();
    const status = list.query.filters.status || '';

    const cancel = run(async (sweep) => {
        if (!confirmed(`Cancel sweep ${sweep.name || shortId(sweep.id)} and its running trials?`)) return null;
        list.upserted(await sweeps.cancel(sweep.id));
        return `Sweep ${sweep.name || shortId(sweep.id)} cancelled`;
    });

    const statusFilter = (
        <select
            className="status-filter"
            value={status}
            onChange={(event) => list.fetchPage({ page: 1, filters: { status: event.target.value } })}
        >
            <option value="">All statuses</option>
            {JOB_STATUSES.map((value) => (
                <option key={value} value={value}>
                    {value}
                </option>
            ))}
        </select>
    );

    return (
        <>
            <ResourceList
                title="Sweeps"
                resource={list}
                notice={notice}
                columns={columns}
                actions={(sweep) => [{ label: 'Cancel', className: 'delete-button', onClick: cancel, disabled: isJobFinished(sweep) }]}
                selectedId={selectedId}
                onSelect={select}
                toolbar={statusFilter}
                renderDetails={(sweep) => <SweepDetails key={sweep.id} sweepId={sweep.id} onCancel={cancel} onChange={list.upserted} />}
                onCreate={() => open('create')}
                createLabel="New Sweep"
                emptyText={status ? `No ${status} sweeps.` : 'No sweeps yet. Run one workload over a grid of params.'}
            />
            {modal && (
                <Modal onClose={close}>
                    <SweepForm
                        onSubmitted={(sweep) => {
                            close();
                            list.refresh();
                            select(sweep.id);
                        }}
                    />
                </Modal>
            )}
        </>
    );
};

export default SweepsDashboard;
