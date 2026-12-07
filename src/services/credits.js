import client, { data } from './client';

/** Kinds of ledger lines: admin grants, work on other users' nodes, a node's earnings, corrections. */
export const CREDIT_ENTRY_KINDS = ['GRANT', 'USAGE', 'EARNING', 'ADJUSTMENT'];

/**
 * GPU-hour credits. The ledger (GET /credits/entries) is a paged resource of
 * Entry = { id, kind, amount, job_id, server_id, seconds, note, created_at }; amounts are
 * decimal strings, negative for usage. Lines are only ever added, so there is no detail call.
 */
export const credits = {
    path: '/credits/entries',
    list: (params) => client.get('/credits/entries', { params }).then(data),

    /** { balance, billing, may_use_other_nodes } */
    summary: () => client.get('/credits').then(data),

    /** { credits_per_gpu_hour, credits_per_cpu_hour, provider_share } */
    prices: () => client.get('/credits/prices').then(data),
};

/** "-1.2500" -> "-1.25"; credits keep at most 4 decimals. */
export const formatCredits = (amount) => {
    const value = Number(amount);
    return Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 4 }) : '-';
};
