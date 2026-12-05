// CRUD calls shared by every backend resource; list endpoints return
// Page = { page, limit, total_count, items } for `?page=&limit=`.
import client, { data } from './client';

/**
 * POST with an Idempotency-Key (one per form submission): a retried request returns what the
 * first one created (200) instead of creating another (201).
 */
export const postOnce = (path, body, idempotencyKey) =>
    client.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data);

export function createResource(path) {
    const itemPath = (id) => `${path}/${encodeURIComponent(id)}`;
    return {
        path,
        itemPath,
        list: (params) => client.get(path, { params }).then(data),
        get: (id) => client.get(itemPath(id)).then(data),
        create: (body) => client.post(path, body).then(data),
        update: (id, changes) => client.put(itemPath(id), changes).then(data),
        remove: (id) => client.delete(itemPath(id)).then(data),
    };
}
