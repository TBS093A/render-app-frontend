import client, { data } from './client';
import { createResource, postOnce } from './resource';

const { create, update, remove, ...resource } = createResource('/sweeps');

/** A sweep has at most this many trials (the backend's MAX_TRIALS). */
export const MAX_SWEEP_TRIALS = 100;

/** Metric every trial has: the job's wall time (benchmarks). */
export const DURATION_METRIC = 'duration_seconds';

/**
 * One workload run once per trial: shared `params` with each point of a `grid` (every
 * combination of its values). With an `objective` ({ metric, goal: min|max }) the result names
 * the best trial.
 * Sweep = { id, name, workload_type, status, objective, max_parallel, error, trials: [{ index,
 * overrides, job }], result: { trials: [{ trial, status, metric, job_id }], best, succeeded, failed } }.
 */
export const sweeps = {
    ...resource,

    submit: ({ name, workload_type, params, grid, objective, max_parallel, priority = 0 }, idempotencyKey) =>
        postOnce('/sweeps', { name, workload_type, params, grid, objective, max_parallel, priority }, idempotencyKey),

    cancel: (id) => client.post(`${resource.itemPath(id)}/cancel`).then(data),

    /** Number of grid points: the product of the value counts. */
    gridSize: (grid) => Object.values(grid || {}).reduce((count, values) => count * values.length, 1),
};
