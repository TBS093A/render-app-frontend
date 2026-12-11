import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, telemetry } from '../../../services';
import { formatDate, formatPercent, shortId } from '../../../utils/format';
import { DetailRows, Message, StatusText } from '../../ui';
import { useDashboard } from '../DashboardContext';

const LIVE_REFRESH_MS = 10000;

const formatMetricValue = (value, suffix = '') => {
    if (value === 'unsupported' || value === null || value === undefined) return 'unsupported';
    return `${value}${suffix}`;
};

/**
 * Host Telemetry drawer/modal (Stage E3: O01, O02, OBS02).
 *
 * Displays CPU/RAM/GPU metrics (explicitly showing "unsupported" on CPU-only hosts or
 * missing sensors — never fabricating 0), hardware alerts with device_uuid & correlated
 * attempt_id, and multiline tracebacks correlated with trace_id/operation_id.
 */
export function HostTelemetryModal({ server }) {
    const { open: openTab } = useDashboard();
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [traceId, setTraceId] = useState(null);
    const [traceSpans, setTraceSpans] = useState([]);
    const [traceError, setTraceError] = useState(null);

    const load = useCallback(async () => {
        setError(null);
        try {
            const res = await telemetry.hostSummary(server.id);
            setSummary(res);
        } catch (err) {
            setError(apiErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [server.id]);

    // live: the node reports a new sample with every heartbeat
    useEffect(() => {
        load();
        const timer = setInterval(load, LIVE_REFRESH_MS);
        return () => clearInterval(timer);
    }, [load]);

    const inspectTrace = async (id) => {
        setTraceId(id);
        setTraceError(null);
        setTraceSpans([]);
        try {
            const res = await telemetry.trace(id, summary?.project_id ? { project_id: summary.project_id } : {});
            setTraceSpans(res.spans || []);
        } catch (err) {
            setTraceError(apiErrorMessage(err));
        }
    };

    const metrics = summary?.metrics || {};
    const gpuMetrics = metrics.gpu;
    const activeWorkloads = summary?.active_workloads || [];
    const alerts = summary?.alerts || [];
    const logs = summary?.logs || [];

    return (
        <div className="form host-telemetry-modal">
            <h2>HOST TELEMETRY: {server.name}</h2>
            <div style={{ marginBottom: '0.75rem' }}>
                <button type="button" className="secondary-button" onClick={load} disabled={loading}>
                    {loading ? 'Refreshing...' : 'Refresh telemetry'}
                </button>
            </div>

            {error && <Message type="error">{error}</Message>}
            {loading && !summary && <p>Loading host telemetry...</p>}

            {summary && (
                <>
                    <DetailRows
                        rows={[
                            ['Status', <StatusText status={summary.status} />],
                            ['Lifecycle', summary.lifecycle_state || 'SCHEDULABLE'],
                            ['Lifecycle reason', summary.lifecycle_reason || '-'],
                            ['CPU', formatMetricValue(metrics.cpu_percent, '%')],
                            ['RAM', formatMetricValue(metrics.ram_percent, '%')],
                            ['GPU Telemetry', gpuMetrics === 'unsupported' ? 'unsupported' : `${(gpuMetrics || []).length} recent sample(s)`],
                        ]}
                    />

                    <h3>GPU Devices</h3>
                    {gpuMetrics === 'unsupported' ? (
                        <p>GPU telemetry: <strong>unsupported</strong> (CPU-only host or no GPU sensors exposed).</p>
                    ) : gpuMetrics && gpuMetrics.length > 0 ? (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Device UUID</th>
                                    <th>Name</th>
                                    <th>Util</th>
                                    <th>VRAM</th>
                                    <th>Temp</th>
                                    <th>Power</th>
                                    <th>XID / ECC</th>
                                </tr>
                            </thead>
                            <tbody>
                                {gpuMetrics.map((sample, idx) => (
                                    <tr key={`${sample.device_uuid}-${idx}`}>
                                        <td><code>{sample.device_uuid}</code></td>
                                        <td>{sample.device_name}</td>
                                        <td>{formatMetricValue(sample.gpu_util_pct, '%')}</td>
                                        <td>
                                            {sample.memory_used_mb != null && sample.memory_total_mb != null
                                                ? `${sample.memory_used_mb}/${sample.memory_total_mb} MB`
                                                : 'unsupported'}
                                        </td>
                                        <td>{formatMetricValue(sample.temperature_c, '°C')}</td>
                                        <td>{formatMetricValue(sample.power_watts, ' W')}</td>
                                        <td>
                                            {(sample.xid_errors || []).length > 0 ? `XID ${(sample.xid_errors || []).join(',')}` : 'OK'}
                                            {sample.ecc_uncorrected > 0 ? ` | ECC:${sample.ecc_uncorrected}` : ''}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p>No GPU samples ingested yet.</p>
                    )}

                    <h3>Active Workloads ({activeWorkloads.length})</h3>
                    {activeWorkloads.length === 0 ? (
                        <p>No active workloads running on this host.</p>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Workload</th>
                                    <th>Job</th>
                                    <th>Status</th>
                                    <th>Progress</th>
                                    <th>Allocated GPUs</th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeWorkloads.map((w) => (
                                    <tr key={w.attempt_id}>
                                        <td>{w.workload_type}</td>
                                        <td>
                                            <button type="button" className="link-button" onClick={() => openTab('jobs', w.job_id)}>
                                                <code>{shortId(w.job_id)}</code> (task #{w.task_index})
                                            </button>
                                        </td>
                                        <td><StatusText status={w.status} /></td>
                                        <td>{formatPercent(w.progress)}</td>
                                        <td>
                                            {w.allocated_gpu_uuids?.length
                                                ? w.allocated_gpu_uuids.map((u) => <code key={u} style={{ marginRight: 6 }}>{u}</code>)
                                                : '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    <h3>Hardware &amp; Operational Alerts</h3>
                    {alerts.length === 0 ? (
                        <p>No alerts recorded for this host.</p>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Severity</th>
                                    <th>Code</th>
                                    <th>Device UUID</th>
                                    <th>Attempt</th>
                                    <th>Detail</th>
                                    <th>At</th>
                                </tr>
                            </thead>
                            <tbody>
                                {alerts.map((alert) => (
                                    <tr key={alert.alert_id}>
                                        <td><strong>{alert.severity}</strong></td>
                                        <td><code>{alert.code}</code></td>
                                        <td><code>{alert.device_uuid || '-'}</code></td>
                                        <td>{alert.attempt_id ?? '-'}</td>
                                        <td>{alert.detail}</td>
                                        <td>{formatDate(alert.occurred_at)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    <h3>Recent Logs (Multiline Preserved)</h3>
                    {logs.length === 0 ? (
                        <p>No recent host logs.</p>
                    ) : (
                        <div>
                            {logs.map((log, idx) => (
                                <div key={`${log.timestamp}-${idx}`} style={{ marginBottom: '0.75rem' }}>
                                    <div style={{ fontSize: '0.85em', opacity: 0.85 }}>
                                        <strong>[{log.level}]</strong> {log.source} — {formatDate(log.timestamp)}
                                        {log.operation_id && <> | op: <code>{log.operation_id}</code></>}
                                        {log.trace_id && (
                                            <>
                                                {' '}| trace:{' '}
                                                <button
                                                    type="button"
                                                    className="link-button"
                                                    onClick={() => inspectTrace(log.trace_id)}
                                                >
                                                    <code>{log.trace_id}</code>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                    <pre className="code-block" style={{ whiteSpace: 'pre-wrap', marginTop: '0.25rem' }}>
                                        {log.message}
                                    </pre>
                                </div>
                            ))}
                        </div>
                    )}

                    {traceId && (
                        <div style={{ marginTop: '1rem' }}>
                            <h3>Trace Spans: <code>{traceId}</code></h3>
                            {traceError && <Message type="error">{traceError}</Message>}
                            {traceSpans.length === 0 && !traceError ? (
                                <p>No spans found for trace <code>{traceId}</code>.</p>
                            ) : (
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Service</th>
                                            <th>Span</th>
                                            <th>Status</th>
                                            <th>Duration</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {traceSpans.map((span) => (
                                            <tr key={span.span_id}>
                                                <td><code>{span.service}</code></td>
                                                <td>{span.name}</td>
                                                <td>{span.status}</td>
                                                <td>{span.duration_ms} ms</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
