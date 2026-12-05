import client, { data } from './client';
import { createResource } from './resource';

const resource = createResource('/servers');

export const SERVER_TYPES = ['RENDER', 'AI'];
export const WORKER_TYPES = ['MASTER', 'SLAVE'];

export const servers = {
    ...resource,

    /** Issues a new agent token; the previous one stops working at once. Shown only in this answer. */
    rotateToken: (id) => client.post(`${resource.itemPath(id)}/token`).then(data),
};
