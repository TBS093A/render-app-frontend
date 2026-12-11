import client, { data } from './client';

/**
 * Plugin Registry and unified Operations API client (PLG02, PLG04, PLG06).
 * Shares the exact same typed operation contract as Core REST and MCP (ADR A03).
 */
export const plugins = {
    list: () => client.get('/plugins').then(data),
    /** xgpu-plugin-* repositories on GitHub offered for install (admin only). */
    available: () => client.get('/plugins/available').then(data),
    /** Register (or upgrade to) a GitHub plugin release: { repo, ref?, base_url? }. */
    install: (payload) => client.post('/plugins/install', payload).then(data),
    get: (pluginId) => client.get(`/plugins/${encodeURIComponent(pluginId)}`).then(data),
    impact: (pluginId) => client.get(`/plugins/${encodeURIComponent(pluginId)}/impact`).then(data),
    enable: (pluginId) => client.post(`/plugins/${encodeURIComponent(pluginId)}/enable`).then(data),
    disable: (pluginId, cascade = false) =>
        client.post(`/plugins/${encodeURIComponent(pluginId)}/disable`, { cascade }).then(data),
    healthCheck: (pluginId) => client.post(`/plugins/${encodeURIComponent(pluginId)}/health-check`).then(data),

    listOperations: (params = {}) => client.get('/plugins/operations', { params }).then(data),
    getOperation: (operationId) => client.get(`/plugins/operations/${encodeURIComponent(operationId)}`).then(data),
    submitOperation: (payload) => client.post('/plugins/operations', payload).then(data),
    cancelOperation: (operationId, reason) =>
        client.post(`/plugins/operations/${encodeURIComponent(operationId)}/cancel`, { reason }).then(data),
};
