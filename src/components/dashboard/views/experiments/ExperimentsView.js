// Experiments: runs of one experiment side by side (params, summary metrics), their metric series,
// manifests and reproducible clones.
import React, { useState } from 'react';
import { experiments } from '../../../../services';
import { useAsync } from '../../../../hooks/useAsync';
import { useRecent } from '../../../../hooks/useRecent';
import { formatDate, shortId } from '../../../../utils/format';
import { AsyncTable } from '../../../DataTable';
import { Field } from '../../../forms/Field';
import { Form, useForm } from '../../../forms/Form';
import { AsyncContent, Badge, CopyButton, DetailRows, Modal, confirmed } from '../../../ui';
import { useDashboard, useSelection } from '../../DashboardContext';
import { useActionRunner, useModal } from '../../common';
import { useProjectNames } from '../../projectOptions';
import { ExperimentForm, RunForm } from './ExperimentForms';
import { MetricChart } from './MetricChart';
import { RecentWorkspace, tagList } from './RecentWorkspace';

const RECENT_KEY = 'xgpu.recent.experiments';
const RUN_TONES = { RUNNING: 'info', SUCCEEDED: 'success', COMPLETED: 'success', FAILED: 'danger', CREATED: 'neutral' };

/** { a: 1, b: 'x' } -> "a=1 · b=x" */
const pairs = (object) =>
    Object.entries(object || {})
        .map(([key, value]) => `${key}=${typeof value === 'number' ? Number(value.toPrecision(4)) : JSON.stringify(value)}`)
        .join(' · ') || '-';


function MetricViewer({ run }) {
    const names = Object.keys(run.summary_metrics || {});
    const form = useForm({ name: names[0] || 'loss' });
    const [series, setSeries] = useState(null);
    const load = async () => setSeries(await experiments.metric(run.id, form.values.name.trim()));
    return (
        <>
            <h2>Metrics of {run.name}</h2>
            <Form onSubmit={load} submitLabel="SHOW" className="inline-form" disabled={!form.values.name.trim()}>
                <Field {...form.field('name')} label="METRIC" list="metric-names" help={names.length ? `Logged: ${names.join(', ')}` : undefined} />
                <datalist id="metric-names">
                    {names.map((name) => (
                        <option key={name} value={name} />
                    ))}
                </datalist>
            </Form>
            {series && <MetricChart series={series} />}
        </>
    );
}

function ManifestViewer({ run }) {
    const state = useAsync(() => experiments.manifest(run.id), [run.id]);
    return (
        <>
            <h2>Manifest of {run.name}</h2>
            <AsyncContent state={state}>{(answer) => <pre className="code-block">{JSON.stringify(answer.manifest, null, 2)}</pre>}</AsyncContent>
        </>
    );
}

function ExperimentDetails({ experiment, projectName, run }) {
    const { open: openView } = useDashboard();
    const { modal, open, close } = useModal();
    const [tag, setTag] = useState('');
    const runs = useAsync(() => experiments.compare(experiment.id, tag ? { tag } : {}).then((answer) => answer.runs), [experiment.id, tag]);
    const allTags = [...new Set((runs.data || []).flatMap((item) => item.tags || []))];

    const clone = run(async (item) => {
        if (!confirmed(`Clone run ${item.name} with the same manifest?`)) return null;
        const answer = await experiments.clone(item.id);
        runs.reload();
        return `Cloned ${item.name} as run ${shortId(answer.run_id)}`;
    });

    return (
        <>
            <h3>{experiment.name}</h3>
            <DetailRows
                rows={[
                    ['ID', <span className="inline-copy">{experiment.id} <CopyButton text={experiment.id} /></span>],
                    ['Project', projectName(experiment.project_id)],
                    ['Description', experiment.description || undefined],
                    ['Tags', experiment.tags ? tagList(experiment.tags) : undefined],
                    ['Created', experiment.created_at ? formatDate(experiment.created_at) : undefined],
                ]}
            />
            <div className="details-toolbar">
                <h4>Runs</h4>
                {allTags.length > 0 && (
                    <select className="status-filter" aria-label="Filter runs by tag" value={tag} onChange={(event) => setTag(event.target.value)}>
                        <option value="">All tags</option>
                        {allTags.map((item) => (
                            <option key={item}>{item}</option>
                        ))}
                    </select>
                )}
                <button type="button" className="xg-btn xg-btn--secondary xg-btn--sm" onClick={() => open('run')}>
                    <i className="fas fa-plus" aria-hidden="true" /> New run
                </button>
            </div>
            <AsyncTable
                state={runs}
                columns={[
                    { label: 'Run', render: (item) => item.name },
                    { label: 'Status', render: (item) => <Badge tone={RUN_TONES[item.status] || 'neutral'}>{item.status}</Badge> },
                    { label: 'Params', render: (item) => <code>{pairs(item.params)}</code> },
                    { label: 'Metrics', render: (item) => <code>{pairs(item.summary_metrics)}</code> },
                    { label: 'Tags', render: (item) => tagList(item.tags) },
                    {
                        label: 'Job',
                        render: (item) =>
                            item.job_id ? (
                                <button type="button" className="link-button" onClick={() => openView('jobs', item.job_id)}>
                                    {shortId(item.job_id)}
                                </button>
                            ) : (
                                '-'
                            ),
                    },
                ]}
                actions={(item) => [
                    { label: 'Metrics', onClick: () => open('metrics', item) },
                    { label: 'Manifest', onClick: () => open('manifest', item) },
                    // only runs with a recorded RunManifest clone: the API answers 422 for the others
                    { label: 'Clone', onClick: clone },
                ]}
                empty={{
                    icon: 'fa-flask',
                    title: tag ? `No runs tagged ${tag}.` : 'No runs yet.',
                    text: 'Add one by hand or log it from a training job with the xgpu SDK.',
                }}
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'run' && (
                        <RunForm
                            experimentId={experiment.id}
                            onCreated={() => {
                                close();
                                runs.reload();
                            }}
                        />
                    )}
                    {modal.type === 'metrics' && <MetricViewer run={modal.item} />}
                    {modal.type === 'manifest' && <ManifestViewer run={modal.item} />}
                </Modal>
            )}
        </>
    );
}

const ExperimentsDashboard = () => {
    const [selectedId, select] = useSelection();
    const recent = useRecent(RECENT_KEY);
    const projectName = useProjectNames();
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();

    const openById = run(async (id) => {
        await experiments.compare(id); // 404 / 403 surface as the notice
        const known = recent.items.find((item) => item.id === id);
        recent.remember({ id, name: known?.name || `Experiment ${shortId(id)}`, opened_at: new Date().toISOString() });
        select(id);
        return null;
    });

    return (
        <>
            <RecentWorkspace
                recent={recent}
                columns={[
                    { label: 'Experiment', render: (item) => item.name },
                    { label: 'Project', render: (item) => projectName(item.project_id) },
                    { label: 'Tags', render: (item) => tagList(item.tags) },
                    { label: 'Created', render: (item) => (item.created_at ? formatDate(item.created_at) : 'opened by id') },
                ]}
                open={{ label: 'OPEN BY ID', placeholder: 'experiment id', load: openById }}
                createLabel="New experiment"
                onCreate={() => open('create')}
                selectedId={selectedId}
                onSelect={select}
                notice={notice}
                empty={{ icon: 'fa-flask', title: 'No experiments yet.', text: 'Track training runs, their params and metrics in one place.' }}
                renderDetails={(experiment) => <ExperimentDetails key={experiment.id} experiment={experiment} projectName={projectName} run={run} />}
            />
            {modal && (
                <Modal onClose={close}>
                    <ExperimentForm
                        onCreated={(experiment) => {
                            recent.remember(experiment);
                            close();
                            select(experiment.id);
                        }}
                    />
                </Modal>
            )}
        </>
    );
};

export default ExperimentsDashboard;
