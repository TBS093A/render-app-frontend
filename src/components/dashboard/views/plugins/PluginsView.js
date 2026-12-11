import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, plugins } from '../../../../services';
import { formatAgo, formatPercent } from '../../../../utils/format';
import { DetailRows, Message, Modal, StatusText, confirmed } from '../../../ui';
import { AvailablePluginsPanel } from './AvailablePluginsPanel';
import { PluginErrorBoundary } from './PluginErrorBoundary';
import { SchemaOperationForm } from './SchemaOperationForm';

const POLL_MS = 10000;

function PluginListPanel({ items, onRefresh, onRunOperation, onNotice }) {
    const [busyId, setBusyId] = useState(null);

    const handleEnable = async (plugin) => {
        setBusyId(plugin.plugin_id);
        try {
            await plugins.enable(plugin.plugin_id);
            onNotice({ kind: 'ok', text: `Enabled ${plugin.plugin_id}` });
            await onRefresh();
        } catch (err) {
            onNotice({ kind: 'error', text: apiErrorMessage(err) });
        } finally {
            setBusyId(null);
        }
    };

    const handleDisable = async (plugin) => {
        setBusyId(plugin.plugin_id);
        try {
            const impact = await plugins.impact(plugin.plugin_id);
            const dependents = impact?.enabled_dependents || [];
            let cascade = false;
            if (dependents.length > 0) {
                const ok = confirmed(
                    `Disabling "${plugin.plugin_id}" impacts active dependent plugin(s): ${dependents.join(', ')}. Disable them as well (cascade)?`,
                );
                if (!ok) return;
                cascade = true;
            }
            await plugins.disable(plugin.plugin_id, cascade);
            onNotice({
                kind: 'ok',
                text: cascade
                    ? `Disabled ${plugin.plugin_id} and dependents (${dependents.join(', ')})`
                    : `Disabled ${plugin.plugin_id}`,
            });
            await onRefresh();
        } catch (err) {
            onNotice({ kind: 'error', text: apiErrorMessage(err) });
        } finally {
            setBusyId(null);
        }
    };

    const handleHealth = async (plugin) => {
        setBusyId(plugin.plugin_id);
        try {
            const updated = await plugins.healthCheck(plugin.plugin_id);
            onNotice({
                kind: updated.health_status === 'HEALTHY' ? 'ok' : 'error',
                text: `${plugin.plugin_id}: ${updated.health_status}${updated.last_error ? ` (${updated.last_error})` : ''}`,
            });
            await onRefresh();
        } catch (err) {
            onNotice({ kind: 'error', text: apiErrorMessage(err) });
        } finally {
            setBusyId(null);
        }
    };

    if (!items.length) {
        return <p>No plugins installed yet. Install one from the "Available on GitHub" tab.</p>;
    }

    return (
        <div className="plugins-list">
            {items.map((plugin) => {
                const unmet = plugin.unmet_dependencies || [];
                const dependents = plugin.enabled_dependents || [];
                const isBusy = busyId === plugin.plugin_id;
                return (
                    <div
                        key={plugin.plugin_id}
                        style={{ border: '1px solid #333', borderRadius: 6, padding: 14, marginBottom: 12 }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                            <div>
                                <strong>{plugin.name}</strong> <code>{plugin.plugin_id}@{plugin.version}</code>{' '}
                                <span>({plugin.kind}, ns: <code>{plugin.tool_namespace}.*</code>)</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <StatusText status={plugin.state} />
                                <span>| Health: <strong>{plugin.health_status}</strong></span>
                                {plugin.state !== 'ENABLED' ? (
                                    <button type="button" disabled={isBusy} onClick={() => handleEnable(plugin)}>
                                        Enable
                                    </button>
                                ) : (
                                    <button type="button" disabled={isBusy} onClick={() => handleDisable(plugin)}>
                                        Disable
                                    </button>
                                )}
                                <button type="button" disabled={isBusy} onClick={() => handleHealth(plugin)}>
                                    Check Health
                                </button>
                            </div>
                        </div>

                        {plugin.last_error && (
                            <Message type="error">Health error: {plugin.last_error}</Message>
                        )}

                        {unmet.length > 0 && (
                            <Message type="error">
                                Missing/unmet dependencies:{' '}
                                {unmet.map((u) => `${u.plugin_id} (${u.detail || u.reason})`).join('; ')}
                            </Message>
                        )}

                        {dependents.length > 0 && (
                            <p style={{ fontSize: '0.85em', marginTop: 6 }}>
                                Required by active plugin(s): <strong>{dependents.join(', ')}</strong>
                            </p>
                        )}

                        {(plugin.requires || []).length > 0 && (
                            <p style={{ fontSize: '0.85em', marginTop: 4 }}>
                                Dependencies:{' '}
                                {plugin.requires.map((d) => `${d.plugin_id} (${d.version_range})`).join(', ')}
                            </p>
                        )}

                        {plugin.state === 'ENABLED' && (plugin.operations || []).length > 0 && (
                            <div style={{ marginTop: 10 }}>
                                <span style={{ fontSize: '0.85em', marginRight: 8 }}>Actions:</span>
                                {plugin.operations.map((op) => (
                                    <button
                                        key={op.name}
                                        type="button"
                                        style={{ marginRight: 6, marginBottom: 4 }}
                                        onClick={() => onRunOperation(op)}
                                    >
                                        {op.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function OperationsTimelinePanel({ operations, onRefresh, onNotice }) {
    const [selected, setSelected] = useState(null);

    const handleCancel = async (op) => {
        if (!confirmed(`Cancel operation ${op.operation_name} (${op.id})? Cancel semantics: ${op.cancel_semantics}.`)) {
            return;
        }
        try {
            await plugins.cancelOperation(op.id, 'Cancelled from dashboard');
            onNotice({ kind: 'ok', text: `Cancelled operation ${op.id}` });
            await onRefresh();
        } catch (err) {
            onNotice({ kind: 'error', text: apiErrorMessage(err) });
        }
    };

    if (!operations.length) {
        return <p>No plugin operations recorded yet (UI and MCP invocations appear here).</p>;
    }

    return (
        <div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                    <tr>
                        <th align="left">Operation</th>
                        <th align="left">Plugin</th>
                        <th align="left">Status</th>
                        <th align="left">Progress</th>
                        <th align="left">Actor</th>
                        <th align="left">Started</th>
                        <th align="left">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {operations.map((op) => {
                        const active = op.status === 'PENDING' || op.status === 'RUNNING';
                        return (
                            <tr key={op.id} style={{ borderTop: '1px solid #333' }}>
                                <td><code>{op.operation_name}</code></td>
                                <td>{op.plugin_id}</td>
                                <td><StatusText status={op.status} /></td>
                                <td>{formatPercent(op.progress ?? 0)}</td>
                                <td>{op.actor_type}:{op.actor_id}</td>
                                <td>{formatAgo(op.created_at)}</td>
                                <td>
                                    <button type="button" onClick={() => setSelected(op)} style={{ marginRight: 6 }}>
                                        Timeline
                                    </button>
                                    {op.logs_url && (
                                        <a href={op.logs_url} target="_blank" rel="noreferrer" style={{ marginRight: 6 }}>
                                            Logs
                                        </a>
                                    )}
                                    {active && (
                                        <button type="button" onClick={() => handleCancel(op)}>
                                            Cancel
                                        </button>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            {selected && (
                <Modal onClose={() => setSelected(null)}>
                    <h2>OPERATION: {selected.operation_name}</h2>
                    <DetailRows
                        rows={[
                            ['Operation ID', selected.id],
                            ['Plugin', selected.plugin_id],
                            ['Status', selected.status],
                            ['Mode', selected.mode],
                            ['Cancel semantics', selected.cancel_semantics],
                            ['Correlation ID', selected.correlation_id || '—'],
                            ['Logs', selected.logs_url || '—'],
                        ]}
                    />
                    {selected.error && <Message type="error">{selected.error}</Message>}
                    <h3>Steps Timeline</h3>
                    <ol>
                        {(selected.steps || []).map((step, idx) => (
                            <li key={idx}>
                                <strong>{step.name}</strong> — {step.status}
                                {step.at ? ` (${step.at})` : ''}
                                {step.detail ? `: ${step.detail}` : ''}
                            </li>
                        ))}
                    </ol>
                    {selected.output_payload && (
                        <>
                            <h3>Output</h3>
                            <pre className="code-block">{JSON.stringify(selected.output_payload, null, 2)}</pre>
                        </>
                    )}
                </Modal>
            )}
        </div>
    );
}

function PluginsViewInner() {
    const [tab, setTab] = useState('plugins');
    const [pluginItems, setPluginItems] = useState([]);
    const [catalogVersion, setCatalogVersion] = useState(0);
    const [operations, setOperations] = useState([]);
    const [activeOperation, setActiveOperation] = useState(null);
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(true);

    const refresh = useCallback(async () => {
        try {
            const [plgRes, opRes] = await Promise.all([plugins.list(), plugins.listOperations({ limit: 50 })]);
            setPluginItems(plgRes?.items || []);
            setCatalogVersion(plgRes?.catalog_version || 0);
            setOperations(opRes?.items || []);
        } catch (err) {
            setNotice({ kind: 'error', text: apiErrorMessage(err) });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, POLL_MS);
        return () => clearInterval(timer);
    }, [refresh]);

    const handleSubmitOperation = async (payload) => {
        const op = await plugins.submitOperation(payload);
        setActiveOperation(null);
        setNotice({ kind: 'ok', text: `Submitted ${op.operation_name} (${op.status}, id=${op.id})` });
        setTab('operations');
        await refresh();
    };

    return (
        <div className="plugins-dashboard" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                    <h2>PLUGINS & OPERATIONS</h2>
                    <span style={{ fontSize: '0.85em', opacity: 0.8 }}>
                        MCP / Catalog Revision: <strong>{catalogVersion}</strong>
                    </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={() => setTab('plugins')} disabled={tab === 'plugins'}>
                        Plugins ({pluginItems.length})
                    </button>
                    <button type="button" onClick={() => setTab('available')} disabled={tab === 'available'}>
                        Available on GitHub
                    </button>
                    <button type="button" onClick={() => setTab('operations')} disabled={tab === 'operations'}>
                        Operations ({operations.length})
                    </button>
                    <button type="button" onClick={refresh}>
                        Refresh
                    </button>
                </div>
            </div>

            {notice && <Message type={notice.kind === 'ok' ? 'success' : 'error'}>{notice.text}</Message>}
            {loading && <p>Loading plugins and operations...</p>}

            {!loading && tab === 'plugins' && (
                <PluginListPanel
                    items={pluginItems}
                    onRefresh={refresh}
                    onRunOperation={setActiveOperation}
                    onNotice={setNotice}
                />
            )}

            {tab === 'available' && <AvailablePluginsPanel onInstalled={refresh} onNotice={setNotice} />}

            {!loading && tab === 'operations' && (
                <OperationsTimelinePanel operations={operations} onRefresh={refresh} onNotice={setNotice} />
            )}

            {activeOperation && (
                <Modal onClose={() => setActiveOperation(null)}>
                    <PluginErrorBoundary>
                        <SchemaOperationForm
                            operation={activeOperation}
                            onSubmit={handleSubmitOperation}
                            onCancel={() => setActiveOperation(null)}
                        />
                    </PluginErrorBoundary>
                </Modal>
            )}
        </div>
    );
}

export default function PluginsDashboard() {
    return (
        <PluginErrorBoundary>
            <PluginsViewInner />
        </PluginErrorBoundary>
    );
}
