// Serving: inference endpoints (replica jobs scaled by their queue), their revisions and traffic.
import client, { data } from './client';
import { createResource } from './resource';

// InferenceServerParams of the backend (workloads/inference_server.py, endpoints/runtimes.py).
export const SERVING_TASKS = ['text-generation', 'embeddings', 'caption', 'ocr', 'classification'];
export const SERVING_RUNTIMES = ['simple-transformers', 'vllm', 'sglang', 'tgi', 'triton'];
export const SERVING_DEVICES = ['CUDA', 'CPU'];

/** An example request body per task, for the invoke form. */
export const EXAMPLE_INPUTS = {
    'text-generation': { prompt: 'Write a haiku about GPUs.' },
    embeddings: { text: 'a red car' },
    caption: { image_base64: '' },
    ocr: { image_base64: '' },
    classification: { text: 'This render looks great!' },
};

const resource = createResource('/endpoints');
const revisionsPath = (id) => `${resource.itemPath(id)}/revisions`;

export const endpoints = {
    ...resource,

    revisions: (id) => client.get(revisionsPath(id)).then(data),
    addRevision: (id, params) => client.post(revisionsPath(id), { params }).then(data),
    markReady: (id, revisionId) => client.post(`${revisionsPath(id)}/${encodeURIComponent(revisionId)}/ready`).then(data),
    /** weights: { revision_id: 0..100 }, summing to 100 */
    setTraffic: (id, weights) => client.put(`${resource.itemPath(id)}/traffic`, { weights }).then(data),
    rollback: (id, targetRevisionId) =>
        client.post(`${resource.itemPath(id)}/rollback`, { target_revision_id: targetRevisionId }).then(data),

    /** One request; waits up to `wait_seconds` for the answer. */
    invoke: (id, input, waitSeconds = 20) =>
        client.post(`${resource.itemPath(id)}/invoke`, { input, wait_seconds: waitSeconds }).then(data),
};
