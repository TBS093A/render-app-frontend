import React from 'react';
import { JOB_STATUSES, isJobFinished, jobs } from '../../../../services';
import { useResource } from '../../../../hooks/useResource';
import { resources } from '../../../../redux/resources';
import { formatDate, shortId } from '../../../../utils/format';
import { ResourceList } from '../../../ResourceList';
import { ShareWithGroup } from '../../../ShareWithGroup';
import { Modal, ProgressBar, StatusText, confirmed } from '../../../ui';
import { useSelection } from '../../DashboardContext';
import { useActionRunner, useModal } from '../../common';
import { JobDetails } from './JobDetails';
import { JobForm } from './JobForm';

const LIST_POLL_MS = 10000;

const columns = [
    { label: 'Job', value: (job) => shortId(job.id) },
    { label: 'Workload', value: (job) => job.workload_type },
    { label: 'Status', value: (job) => job.status, render: (job) => <StatusText status={job.status} /> },
    { label: 'Progress', value: (job) => job.progress, render: (job) => <ProgressBar value={job.progress} /> },
    { label: 'Created', value: (job) => formatDate(job.created_at) },
];

const JobsDashboard = () => {
    const [selectedId, select] = useSelection();
    const list = useResource(resources.jobs, { selectedId, pollMs: LIST_POLL_MS });
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();
    const status = list.query.filters.status || '';

    const cancel = run(async (job) => {
        if (!confirmed(`Cancel job ${shortId(job.id)}?`)) return null;
        list.upserted(await jobs.cancel(job.id));
        return `Job ${shortId(job.id)} cancelled`;
    });

    const actions = (job) => [
        { label: 'Cancel', className: 'delete-button', onClick: cancel, disabled: isJobFinished(job) },
        { label: 'Share', onClick: () => open('share', job) },
    ];

    const statusFilter = (
        <select
            className="search-input status-filter"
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
                title="Jobs"
                resource={list}
                notice={notice}
                columns={columns}
                actions={actions}
                selectedId={selectedId}
                onSelect={select}
                toolbar={statusFilter}
                renderDetails={(job) => <JobDetails key={job.id} jobId={job.id} onCancel={cancel} onChange={list.upserted} />}
                onCreate={() => open('create')}
                createLabel="New Job"
                emptyText={status ? `No ${status} jobs.` : 'No jobs yet. Submit one to use your GPU nodes.'}
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'create' && (
                        <JobForm
                            onSubmitted={(job) => {
                                close();
                                list.refresh();
                                select(job.id);
                            }}
                        />
                    )}
                    {modal.type === 'share' && <ShareWithGroup kind="jobs" objectId={modal.item.id} objectName={`job ${shortId(modal.item.id)}`} />}
                </Modal>
            )}
        </>
    );
};

export default JobsDashboard;
