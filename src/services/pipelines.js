import client, { data } from './client';
import { createResource, postOnce } from './resource';

const { create, update, remove, ...resource } = createResource('/pipelines');

/**
 * Jobs run one after another (e.g. render -> video). Each step is an ordinary job; the next one
 * starts when the previous one succeeded and takes its bound params from that job's result.
 * Pipeline = { id, name, status, current_step, error, result, steps: [{ index, workload_type, params, job }] }.
 */
export const pipelines = {
    ...resource,

    /** Workloads that can follow `workloadName`: [{ workload, bound: [params taken from its result] }]. */
    followers: (workloads, workloadName) =>
        (workloads || [])
            .filter((workload) => workload.chains_from?.[workloadName])
            .map((workload) => ({ workload, bound: Object.keys(workload.chains_from[workloadName]) })),

    submit: ({ steps, name, priority = 0 }, idempotencyKey) => postOnce('/pipelines', { steps, name, priority }, idempotencyKey),

    cancel: (id) => client.post(`${resource.itemPath(id)}/cancel`).then(data),
};
