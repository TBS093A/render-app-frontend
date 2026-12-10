import client, { data } from './client';

/**
 * Authorized Telemetry QueryGateway client (Stage E3: O01, O02, OBS02).
 *
 * Frontend queries telemetry strictly through Core's `/telemetry/v1/*` gateway so
 * project boundaries are derived exclusively from the authenticated principal.
 */
export const telemetry = {
    hostSummary: (serverId) => client.get(`/telemetry/v1/hosts/${serverId}/summary`).then(data),
    logs: (params = {}) => client.get('/telemetry/v1/logs', { params }).then(data),
    alerts: (params = {}) => client.get('/telemetry/v1/alerts', { params }).then(data),
    trace: (traceId, params = {}) => client.get(`/telemetry/v1/traces/${encodeURIComponent(traceId)}`, { params }).then(data),
};
