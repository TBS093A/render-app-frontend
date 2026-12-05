// CRUD calls shared by every backend resource; list endpoints return
// Page = { page, limit, total_count, items } for `?page=&limit=`.
import client, { data } from './client';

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
