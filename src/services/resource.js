// CRUD calls shared by every backend resource; list endpoints return
// Page = { page, limit, total_count, items } for `?page=&limit=`.
import client, { data } from './client';

/**
 * POST with an Idempotency-Key (one per form submission): a retried request returns what the
 * first one created (200) instead of creating another (201).
 */
export const postOnce = (path, body, idempotencyKey) =>
    client.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data);

/** A whole array -> the Page shape of paged endpoints, cut to `page` / `limit` here. */
export function pageOf(items, { page = 1, limit = items.length || 1 } = {}) {
    const start = (page - 1) * limit;
    return { page, limit, total_count: items.length, items: items.slice(start, start + limit) };
}

/**
 * Like createResource for endpoints that answer a plain array (no `?page=`): the list is paged in
 * the browser, so the same slice, hook and <ResourceList> work for both kinds. `filter(item,
 * filters)` narrows the array by the list's filters.
 */
export function createListResource(path, { filter = () => true } = {}) {
    const resource = createResource(path);
    return {
        ...resource,
        list: ({ page, limit, ...filters } = {}) =>
            client
                .get(path)
                .then(data)
                .then((items) => pageOf(items.filter((item) => filter(item, filters)), { page, limit })),
    };
}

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
