import client, { data } from './client';
import { createResource } from './resource';

const resource = createResource('/groups');

/** Shareable object kinds -> URL segment of /groups/{id}/{segment}/{object_id}. */
export const SHARE_KINDS = {
    models3d: '3d-models',
    aiModels: 'ai-models',
    servers: 'servers',
    renders: 'renders',
    datasets: 'datasets',
    jobs: 'jobs',
};

/** Which list of a group answer holds which kind, and the id field inside it. */
export const GROUP_SHARED_LISTS = [
    { kind: 'models3d', field: 'three_d_models', idField: 'model_id', label: '3D models' },
    { kind: 'aiModels', field: 'ai_models', idField: 'model_id', label: 'AI models' },
    { kind: 'servers', field: 'servers', idField: 'server_id', label: 'Servers' },
    { kind: 'renders', field: 'renders', idField: 'render_id', label: 'Renders' },
    { kind: 'datasets', field: 'datasets', idField: 'dataset_id', label: 'Datasets' },
    { kind: 'jobs', field: 'jobs', idField: 'job_id', label: 'Jobs' },
];

export const GROUP_ROLES = ['USER', 'PRO_USER', 'ADMIN'];

const sharePath = (groupId, kind, objectId) =>
    `${resource.itemPath(groupId)}/${SHARE_KINDS[kind]}/${encodeURIComponent(objectId)}`;
const memberPath = (groupId, userId) => `${resource.itemPath(groupId)}/members/${encodeURIComponent(userId)}`;

export const groups = {
    ...resource,

    addMember: (groupId, { user_id, role }) =>
        client.post(`${resource.itemPath(groupId)}/members`, { user_id, role }).then(data),
    updateMember: (groupId, userId, role) => client.put(memberPath(groupId, userId), { role }).then(data),
    removeMember: (groupId, userId) => client.delete(memberPath(groupId, userId)).then(data),

    share: (groupId, kind, objectId) => client.post(sharePath(groupId, kind, objectId)).then(data),
    unshare: (groupId, kind, objectId) => client.delete(sharePath(groupId, kind, objectId)).then(data),
};
