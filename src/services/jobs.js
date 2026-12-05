import client, { data } from './client';
import { createResource } from './resource';

const { create, update, remove, ...resource } = createResource('/jobs');

export const JOB_STATUSES = ['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'];
export const TERMINAL_JOB_STATUSES = ['SUCCEEDED', 'FAILED', 'CANCELLED'];

export const isJobFinished = (job) => TERMINAL_JOB_STATUSES.includes(job?.status);

export const jobs = {
    ...resource,

    /** [{ name, description, params_schema }] - params_schema is the JSON Schema of `params`. */
    workloads: () => client.get('/workloads').then(data),

    /**
     * One idempotency key per form submission: a retried request returns the job created by the
     * first one (200) instead of creating another (201).
     */
    submit: ({ workload_type, params, priority = 0 }, idempotencyKey) =>
        client
            .post('/jobs', { workload_type, params, priority }, { headers: { 'Idempotency-Key': idempotencyKey } })
            .then(data),

    cancel: (id) => client.post(`${resource.itemPath(id)}/cancel`).then(data),
};
