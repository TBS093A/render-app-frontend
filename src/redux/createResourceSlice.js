// One Redux pattern for every paged backend resource (Page = {page, limit, total_count, items}).
// The slice keeps the current page and the selected item's detail; the thunks call the API module.
import { createSlice } from '@reduxjs/toolkit';
import { DEFAULT_PAGE_LIMIT } from '../services';
import { apiThunk } from './apiThunk';

const initialState = {
    items: [],
    totalCount: 0,
    query: { page: 1, limit: DEFAULT_PAGE_LIMIT, filters: {} },
    status: 'idle', // idle | loading | ready | failed
    error: null,
    detail: null,
    detailError: null,
};

const withoutEmpty = (filters) =>
    Object.fromEntries(Object.entries(filters || {}).filter(([, value]) => value !== '' && value != null));

export function createResourceSlice(name, api) {
    const thunks = {
        /** Merge `changes` into the current query ({page, limit, filters}) and load that page. */
        fetchPage: apiThunk(`${name}/fetchPage`, async (changes = {}, { getState }) => {
            const current = getState()[name].query;
            const query = {
                ...current,
                ...changes,
                filters: { ...current.filters, ...(changes.filters || {}) },
            };
            const page = await api.list({ page: query.page, limit: query.limit, ...withoutEmpty(query.filters) });
            return { query, page };
        }),
        fetchDetail: apiThunk(`${name}/fetchDetail`, (id) => api.get(id)),
        update: apiThunk(`${name}/update`, ({ id, changes }) => api.update(id, changes)),
        remove: apiThunk(`${name}/remove`, async (id) => {
            await api.remove(id);
            return id;
        }),
    };

    // Update answers leave detail-only lists (e.g. `files`) null: keep what the detail had.
    const merge = (current, item) => {
        const next = { ...current, ...item };
        Object.keys(item).forEach((key) => {
            if (item[key] == null && Array.isArray(current[key])) next[key] = current[key];
        });
        return next;
    };

    const upsert = (state, item) => {
        state.items = state.items.map((current) => (current.id === item.id ? merge(current, item) : current));
        if (state.detail?.id === item.id) state.detail = merge(state.detail, item);
    };

    const slice = createSlice({
        name,
        initialState,
        reducers: {
            upserted: (state, { payload }) => upsert(state, payload),
            detailCleared: (state) => {
                state.detail = null;
                state.detailError = null;
            },
        },
        extraReducers: (builder) => {
            builder
                .addCase(thunks.fetchPage.pending, (state) => {
                    state.status = 'loading';
                    state.error = null;
                })
                .addCase(thunks.fetchPage.fulfilled, (state, { payload }) => {
                    state.status = 'ready';
                    state.query = payload.query;
                    state.items = payload.page.items;
                    state.totalCount = payload.page.total_count;
                })
                .addCase(thunks.fetchPage.rejected, (state, { payload }) => {
                    state.status = 'failed';
                    state.error = payload;
                })
                .addCase(thunks.fetchDetail.pending, (state, { meta }) => {
                    // ids from the URL are strings, ids from the API may be numbers
                    if (String(state.detail?.id) !== String(meta.arg)) state.detail = null;
                    state.detailError = null;
                })
                .addCase(thunks.fetchDetail.fulfilled, (state, { payload }) => {
                    state.detail = payload;
                    upsert(state, payload);
                })
                .addCase(thunks.fetchDetail.rejected, (state, { payload }) => {
                    state.detailError = payload;
                })
                .addCase(thunks.update.fulfilled, (state, { payload }) => upsert(state, payload))
                .addCase(thunks.remove.fulfilled, (state, { payload: id }) => {
                    state.items = state.items.filter((item) => item.id !== id);
                    state.totalCount = Math.max(0, state.totalCount - 1);
                    if (state.detail?.id === id) state.detail = null;
                });
        },
    });

    return {
        name,
        api,
        reducer: slice.reducer,
        actions: { ...slice.actions, ...thunks },
        select: (state) => state[name],
    };
}
