// Model registry: families of model versions (immutable artifacts by digest), their promotion
// STAGING -> PRODUCTION -> ARCHIVED with aliases, and the lineage of a version.
import React from 'react';
import { modelRegistry } from '../../../../services';
import { useAsync } from '../../../../hooks/useAsync';
import { useRecent } from '../../../../hooks/useRecent';
import { shortId } from '../../../../utils/format';
import { DataTable } from '../../../DataTable';
import { AsyncContent, Badge, CopyButton, DetailRows, Modal } from '../../../ui';
import { useDashboard, useSelection } from '../../DashboardContext';
import { useActionRunner, useModal } from '../../common';
import { useProjectNames } from '../../projectOptions';
import { FamilyForm, PromoteForm, VersionForm } from './ExperimentForms';
import { RecentWorkspace, tagList } from './RecentWorkspace';

const RECENT_KEY = 'xgpu.recent.model-families';
const STAGE_TONES = { STAGING: 'queued', PRODUCTION: 'success', ARCHIVED: 'neutral' };
const StageBadge = ({ stage }) => <Badge tone={STAGE_TONES[stage] || 'neutral'}>{stage}</Badge>;

const short = (digest) => (digest && digest.length > 22 ? `${digest.slice(0, 22)}…` : digest);

function Lineage({ versionId }) {
    const { open } = useDashboard();
    const state = useAsync(() => modelRegistry.lineage(versionId), [versionId]);
    return (
        <>
            <h2>Lineage</h2>
            <AsyncContent state={state}>
                {({ model_version: version, source_run: run, base_model_version: base }) => (
                    <DetailRows
                        rows={[
                            ['Family', version.family_name],
                            ['Version', version.version],
                            ['Stage', <StageBadge stage={version.stage} />],
                            ['Aliases', tagList(version.aliases)],
                            ['Artifact', <code>{version.artifact_uri}</code>],
                            ['Digest', <code>{version.artifact_digest}</code>],
                            ['Fine-tuned from', base ? `version ${base.version} (${short(base.artifact_digest)})` : 'nothing (trained from scratch)'],
                            [
                                'Source run',
                                run ? (
                                    <button type="button" className="link-button" onClick={() => open('experiments', run.experiment_id)}>
                                        {shortId(run.id)} of experiment {shortId(run.experiment_id)}
                                    </button>
                                ) : (
                                    'not recorded'
                                ),
                            ],
                            ['Dataset version', run?.dataset_version_id || undefined],
                        ]}
                    />
                )}
            </AsyncContent>
        </>
    );
}

function FamilyDetails({ family, projectName, onVersion }) {
    const { modal, open, close } = useModal();
    const versions = [...(family.versions || [])].sort((a, b) => b.version - a.version);

    return (
        <>
            <h3>{family.name}</h3>
            <DetailRows
                rows={[
                    ['ID', <span className="inline-copy">{family.id} <CopyButton text={family.id} /></span>],
                    ['Project', projectName(family.project_id)],
                    ['Framework', family.framework],
                    ['License', family.license || undefined],
                ]}
            />
            {family.model_card && <pre className="code-block model-card">{family.model_card}</pre>}
            <div className="details-toolbar">
                <h4>Versions</h4>
                <button type="button" className="xg-btn xg-btn--secondary xg-btn--sm" onClick={() => open('register')}>
                    <i className="fas fa-plus" aria-hidden="true" /> Register version
                </button>
            </div>
            <DataTable
                columns={[
                    { label: 'Version', render: (version) => `v${version.version}` },
                    { label: 'Stage', render: (version) => <StageBadge stage={version.stage} /> },
                    { label: 'Aliases', render: (version) => tagList(version.aliases) },
                    { label: 'Digest', render: (version) => <code title={version.artifact_digest}>{short(version.artifact_digest)}</code> },
                    { label: 'Source run', render: (version) => (version.source_run_id ? shortId(version.source_run_id) : '-') },
                ]}
                rows={versions}
                actions={(version) => [
                    { label: 'Promote', onClick: () => open('promote', version) },
                    { label: 'Lineage', onClick: () => open('lineage', version) },
                ]}
                empty={{ icon: 'fa-cube', title: 'No versions registered here yet.', text: 'Register the artifact of a trained run; it starts in STAGING.' }}
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'register' && (
                        <VersionForm
                            familyId={family.id}
                            onRegistered={(version) => {
                                onVersion(family, version);
                                close();
                            }}
                        />
                    )}
                    {modal.type === 'promote' && (
                        <PromoteForm
                            version={modal.item}
                            onPromoted={(promoted) => {
                                onVersion(family, { ...modal.item, ...promoted });
                                close();
                            }}
                        />
                    )}
                    {modal.type === 'lineage' && <Lineage versionId={modal.item.id} />}
                </Modal>
            )}
        </>
    );
}

const ModelRegistryDashboard = () => {
    const [selectedId, select] = useSelection();
    const recent = useRecent(RECENT_KEY);
    const projectName = useProjectNames();
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();

    const upsertVersion = (family, version) =>
        recent.remember({
            ...family,
            versions: [version, ...(family.versions || []).filter((other) => other.id !== version.id)],
        });

    // No family endpoint: a version id opens its lineage (which names the family).
    const openVersion = run(async (id) => {
        await modelRegistry.lineage(id);
        open('lineage', { id });
        return null;
    });

    return (
        <>
            <RecentWorkspace
                recent={recent}
                columns={[
                    { label: 'Family', render: (family) => family.name },
                    { label: 'Project', render: (family) => projectName(family.project_id) },
                    { label: 'Framework', render: (family) => family.framework },
                    {
                        label: 'Production',
                        render: (family) => {
                            const live = (family.versions || []).find((version) => version.stage === 'PRODUCTION');
                            return live ? <Badge tone="success">v{live.version}</Badge> : '-';
                        },
                    },
                ]}
                open={{ label: 'VERSION ID → LINEAGE', placeholder: 'model version id', load: openVersion }}
                createLabel="New family"
                onCreate={() => open('create')}
                selectedId={selectedId}
                onSelect={select}
                notice={notice}
                empty={{ icon: 'fa-cubes', title: 'No model families yet.', text: 'Version trained models, promote them to production and trace where they came from.' }}
                renderDetails={(family) => <FamilyDetails key={family.id} family={family} projectName={projectName} onVersion={upsertVersion} />}
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'create' && (
                        <FamilyForm
                            onCreated={(family) => {
                                recent.remember({ ...family, versions: [] });
                                close();
                                select(family.id);
                            }}
                        />
                    )}
                    {modal.type === 'lineage' && <Lineage versionId={modal.item.id} />}
                </Modal>
            )}
        </>
    );
};

export default ModelRegistryDashboard;
