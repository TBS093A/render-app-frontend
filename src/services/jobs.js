import client, { data } from './client';
import { createResource, postOnce } from './resource';

const { create, update, remove, ...resource } = createResource('/jobs');

export const JOB_STATUSES = ['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'];
export const TERMINAL_JOB_STATUSES = ['SUCCEEDED', 'FAILED', 'CANCELLED'];

export const isJobFinished = (job) => TERMINAL_JOB_STATUSES.includes(job?.status);

export const jobs = {
    ...resource,

    /**
     * [{ name, description, params_schema, chains_from }] - params_schema is the JSON Schema of
     * `params`; chains_from = { workload it can follow: { its param: key of that job's result } }.
     */
    workloads: () => client.get('/workloads').then(data),

    submit: ({ workload_type, params, priority = 0 }, idempotencyKey) =>
        postOnce('/jobs', { workload_type, params, priority }, idempotencyKey),

    cancel: (id) => client.post(`${resource.itemPath(id)}/cancel`).then(data),

    /** { url }: presigned link to the full log of a finished attempt (404 until the node uploaded it). */
    attemptLog: (id, attemptId) => client.get(`${resource.itemPath(id)}/attempts/${attemptId}/log`).then(data),

    /** Page of the files the job produced: { total_count, items: [{ name, url }] } (404: none kept). */
    outputs: (id, { page = 1, limit = 20, folder = '' } = {}) =>
        client.get(`${resource.itemPath(id)}/outputs`, { params: { page, limit, folder } }).then(data),
};
