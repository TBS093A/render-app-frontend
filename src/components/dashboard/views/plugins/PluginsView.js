// Plugins & Ops: installed plugins (each in its own accent), the GitHub catalog and the operation log.
// A plugin's everyday UI is its own dashboard section (manifest ui); this page manages them.
import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, plugins } from '../../../../services';
import { formatAgo } from '../../../../utils/format';
import { DataTable } from '../../../DataTable';
import { Badge, EmptyState, Message, Modal, Skeleton, StatusText, Tabs, confirmed } from '../../../ui';
import { useDashboard } from '../../DashboardContext';
import { accentStyle } from '../../plugins/accent';
import { OperationDetails } from '../../plugins/OperationDetails';
import { pluginView, usePluginUi } from '../../plugins/PluginUiContext';
import { AvailablePluginsPanel } from './AvailablePluginsPanel';
import { PluginErrorBoundary } from './PluginErrorBoundary';
import { SchemaOperationForm } from './SchemaOperationForm';

const POLL_MS = 10000;
const HEALTH_TONES = { HEALTHY: 'success', DEGRADED: 'warning', UNHEALTHY: 'danger', UNKNOWN: 'neutral' };

function PluginTile({ plugin, busy, onEnable, onDisable, onHealth, onRun }) {
    const { open } = useDashboard();
    const unmet = plugin.unmet_dependencies || [];
    const dependents = plugin.enabled_dependents || [];
    const enabled = plugin.state === 'ENABLED';
    const firstPage = plugin.ui?.sections?.[0]?.pages?.[0];

    return (
        <article className="xg-card plugin-tile" style={accentStyle(plugin.ui?.accent)}>
            <header className="plugin-tile__header">
                <span className="plugin-tile__icon" aria-hidden="true">
                    <i className={`fas ${plugin.ui?.icon || 'fa-plug'}`} />
                </span>
                <div className="plugin-tile__title">
                    <h2>{plugin.name}</h2>
                    <code>
                        {plugin.plugin_id}@{plugin.version}
                    </code>
                </div>
                <StatusText status={plugin.state} />
            </header>

            <div className="plugin-tile__meta">
                <Badge tone={HEALTH_TONES[plugin.health_status] || 'neutral'}>health: {plugin.health_status}</Badge>
                <Badge>{plugin.kind}</Badge>
                <Badge>
                    <code>{plugin.tool_namespace}.*</code>
                </Badge>
                {plugin.last_health_check_at && <span className="xg-help">checked {formatAgo(plugin.last_health_check_at)}</span>}
            </div>

            {plugin.last_error && <Message type="error">Health error: {plugin.last_error}</Message>}
            {unmet.length > 0 && (
                <Message type="error">Unmet dependencies: {unmet.map((u) => `${u.plugin_id} (${u.detail || u.reason})`).join('; ')}</Message>
            )}
            {(plugin.requires || []).length > 0 && (
                <p className="xg-help">Needs {plugin.requires.map((d) => `${d.plugin_id} ${d.version_range}`).join(', ')}</p>
            )}
            {dependents.length > 0 && <p className="xg-help">Required by {dependents.join(', ')}</p>}

            {enabled && (plugin.operations || []).length > 0 && (
                <div className="plugin-tile__operations">
                    <span className="xg-label">Operations</span>
                    <div className="xg-btn-row">
                        {plugin.operations.map((operation) => (
                            <button
                                key={operation.name}
                                type="button"
                                className="xg-btn xg-btn--secondary xg-btn--sm"
                                title={operation.summary}
                                onClick={() => onRun(operation)}
                            >
                                {operation.name.split('.').slice(1).join('.')}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <footer className="xg-btn-row plugin-tile__actions">
                {enabled && firstPage && (
                    <button type="button" className="xg-btn" onClick={() => open(pluginView(plugin.plugin_id, firstPage.id))}>
                        <i className="fas fa-arrow-right" aria-hidden="true" /> Open {plugin.ui.sections[0].label}
                    </button>
                )}
                {enabled ? (
                    <button type="button" className="xg-btn xg-btn--secondary" disabled={busy} onClick={() => onDisable(plugin)}>
                        Disable
                    </button>
                ) : (
                    <button type="button" className="xg-btn" disabled={busy} onClick={() => onEnable(plugin)}>
                        Enable
                    </button>
                )}
                <button type="button" className="xg-btn xg-btn--ghost" disabled={busy} onClick={() => onHealth(plugin)}>
                    <i className="fas fa-heart-pulse" aria-hidden="true" /> Check health
                </button>
            </footer>
        </article>
    );
}

function OperationsPanel({ operations, onRefresh, onNotice }) {
    const [selected, setSelected] = useState(null);
    const cancel = async (operation) => {
        if (!confirmed(`Cancel ${operation.operation_name}? Cancel semantics: ${operation.cancel_semantics}.`)) return;
        try {
            await plugins.cancelOperation(operation.id, 'Cancelled from dashboard');
            onNotice({ type: 'success', text: `Cancelled ${operation.operation_name}` });
            await onRefresh();
        } catch (error) {
            onNotice({ type: 'error', text: apiErrorMessage(error) });
        }
    };
    return (
        <>
            <DataTable
                columns={[
                    { label: 'Operation', render: (op) => <code>{op.operation_name}</code> },
                    { label: 'Plugin', render: (op) => op.plugin_id },
                    { label: 'Status', render: (op) => <StatusText status={op.status} /> },
                    { label: 'Progress', render: (op) => `${Math.round((op.progress ?? 0) * 100)}%` },
                    { label: 'By', render: (op) => `${op.actor_type}:${op.actor_id}` },
                    { label: 'Started', render: (op) => formatAgo(op.created_at) },
                ]}
                rows={operations}
                actions={(op) => [
                    { label: 'Details', onClick: () => setSelected(op) },
                    ...(['PENDING', 'RUNNING'].includes(op.status) ? [{ label: 'Cancel', className: 'delete-button', onClick: cancel }] : []),
                ]}
                empty={{ icon: 'fa-clock-rotate-left', title: 'No plugin operations yet.', text: 'Runs from the dashboard and from MCP clients appear here.' }}
            />
            {selected && (
                <Modal onClose={() => setSelected(null)}>
                    <OperationDetails operation={selected} />
                </Modal>
            )}
        </>
    );
}

function PluginsViewInner() {
    const pluginUi = usePluginUi();
    const [tab, setTab] = useState('installed');
    const [items, setItems] = useState([]);
    const [catalogVersion, setCatalogVersion] = useState(0);
    const [operations, setOperations] = useState([]);
    const [activeOperation, setActiveOperation] = useState(null);
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);

    const refresh = useCallback(async () => {
        try {
            const [list, ops] = await Promise.all([plugins.list(), plugins.listOperations({ limit: 50 })]);
            setItems(list?.items || []);
            setCatalogVersion(list?.catalog_version || 0);
            setOperations(ops?.items || []);
        } catch (error) {
            setNotice({ type: 'error', text: apiErrorMessage(error) });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, POLL_MS);
        return () => clearInterval(timer);
    }, [refresh]);

    /** A lifecycle change: refresh this page and the plugin sections of the navigation. */
    const lifecycle = (action) => async (plugin) => {
        setBusyId(plugin.plugin_id);
        setNotice(null);
        try {
            const text = await action(plugin);
            if (text) setNotice({ type: 'success', text });
            await refresh();
            pluginUi.reload();
        } catch (error) {
            setNotice({ type: 'error', text: apiErrorMessage(error) });
        } finally {
            setBusyId(null);
        }
    };

    const enable = lifecycle(async (plugin) => {
        await plugins.enable(plugin.plugin_id);
        return `Enabled ${plugin.name}`;
    });
    const disable = lifecycle(async (plugin) => {
        const dependents = (await plugins.impact(plugin.plugin_id))?.enabled_dependents || [];
        const cascade = dependents.length > 0;
        if (cascade && !confirmed(`Disabling ${plugin.name} also disables ${dependents.join(', ')}. Continue?`)) return null;
        await plugins.disable(plugin.plugin_id, cascade);
        return cascade ? `Disabled ${plugin.name} and ${dependents.join(', ')}` : `Disabled ${plugin.name}`;
    });
    const health = lifecycle(async (plugin) => {
        const updated = await plugins.healthCheck(plugin.plugin_id);
        return `${plugin.name}: ${updated.health_status}${updated.last_error ? ` (${updated.last_error})` : ''}`;
    });

    const submit = async (payload) => {
        const operation = await plugins.submitOperation(payload);
        setActiveOperation(null);
        setNotice({ type: 'success', text: `${operation.operation_name}: ${operation.status.toLowerCase()}` });
        setTab('operations');
        await refresh();
    };

    return (
        <div className="plugins-dashboard">
            <div className="plugins-dashboard__toolbar">
                <Tabs
                    tabs={[
                        { id: 'installed', label: 'Installed', count: items.length },
                        { id: 'available', label: 'Available on GitHub' },
                        { id: 'operations', label: 'Operations', count: operations.length },
                    ]}
                    active={tab}
                    onChange={setTab}
                    label="Plugin sections"
                />
                <span className="xg-help">catalog revision {catalogVersion}</span>
                <button type="button" className="refresh-button" onClick={refresh}>
                    <i className="fas fa-rotate" aria-hidden="true" /> Refresh
                </button>
            </div>

            {notice && <Message type={notice.type}>{notice.text}</Message>}

            {tab === 'installed' &&
                (loading ? (
                    <Skeleton lines={4} />
                ) : items.length ? (
                    <div className="plugin-tiles">
                        {items.map((plugin) => (
                            <PluginTile
                                key={plugin.plugin_id}
                                plugin={plugin}
                                busy={busyId === plugin.plugin_id}
                                onEnable={enable}
                                onDisable={disable}
                                onHealth={health}
                                onRun={setActiveOperation}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon="fa-plug"
                        title="No plugins installed yet."
                        text="Install one from GitHub: it brings its own section to the dashboard."
                        action={{ label: 'Browse plugins', icon: 'fa-magnifying-glass', onClick: () => setTab('available') }}
                    />
                ))}

            {tab === 'available' && (
                <AvailablePluginsPanel
                    onInstalled={async () => {
                        await refresh();
                        pluginUi.reload();
                    }}
                    onNotice={(next) => setNotice(next && { type: next.kind === 'ok' ? 'success' : next.type || 'error', text: next.text })}
                />
            )}

            {tab === 'operations' && !loading && <OperationsPanel operations={operations} onRefresh={refresh} onNotice={setNotice} />}

            {activeOperation && (
                <Modal onClose={() => setActiveOperation(null)}>
                    <PluginErrorBoundary>
                        <SchemaOperationForm operation={activeOperation} onSubmit={submit} onCancel={() => setActiveOperation(null)} />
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
