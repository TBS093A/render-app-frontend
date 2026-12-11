import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, plugins } from '../../../../services';
import { Message } from '../../../ui';

/**
 * Plugins offered from GitHub (xgpu-plugin-* repositories with plugin.manifest.json): install a
 * release, or upgrade an installed plugin to it. Installing registers the plugin's contract; its
 * service has to run at the given base URL for health checks and operations.
 */
export function AvailablePluginsPanel({ onInstalled, onNotice }) {
    const [items, setItems] = useState([]);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busyRepo, setBusyRepo] = useState(null);
    const [baseUrls, setBaseUrls] = useState({});

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await plugins.available();
            setItems(res?.items || []);
            setError(null);
        } catch (err) {
            setError(apiErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const install = async (item) => {
        setBusyRepo(item.repo);
        try {
            const baseUrl = (baseUrls[item.repo] || '').trim();
            const row = await plugins.install({ repo: item.repo, ref: item.ref, base_url: baseUrl || undefined });
            onNotice({ kind: 'ok', text: `Installed ${row.plugin_id}@${row.version} from ${item.repo}` });
            await Promise.all([load(), onInstalled()]);
        } catch (err) {
            onNotice({ kind: 'error', text: apiErrorMessage(err) });
        } finally {
            setBusyRepo(null);
        }
    };

    if (loading) return <p>Looking for plugins on GitHub...</p>;
    if (error) {
        return (
            <Message type="error">
                Cannot list GitHub plugins: {error}{' '}
                <button type="button" onClick={load}>
                    Retry
                </button>
            </Message>
        );
    }
    if (!items.length) {
        return <p>No xgpu-plugin-* repositories with a plugin.manifest.json were found.</p>;
    }

    return (
        <div className="plugins-available">
            {items.map((item) => {
                const installed = Boolean(item.installed_version);
                const label = !installed ? 'Install' : item.update_available ? `Upgrade to ${item.version}` : 'Installed';
                return (
                    <div
                        key={item.repo}
                        style={{ border: '1px solid #333', borderRadius: 6, padding: 14, marginBottom: 12 }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                            <div>
                                <strong>{item.name}</strong> <code>{item.plugin_id}@{item.version}</code>{' '}
                                <span>({item.kind})</span>
                                <div style={{ fontSize: '0.85em', opacity: 0.8 }}>
                                    <a href={item.url} target="_blank" rel="noreferrer">
                                        {item.repo}
                                    </a>{' '}
                                    @ <code>{item.ref}</code>
                                    {!item.is_release && ' (no release yet: default branch)'}
                                    {installed && ` | installed ${item.installed_version} (${item.state})`}
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <input
                                    type="url"
                                    placeholder="Service URL, e.g. http://xgpu-infra:8000"
                                    aria-label={`Service URL of ${item.plugin_id}`}
                                    value={baseUrls[item.repo] || ''}
                                    onChange={(e) => setBaseUrls({ ...baseUrls, [item.repo]: e.target.value })}
                                    disabled={installed && !item.update_available}
                                    style={{ minWidth: 260 }}
                                />
                                <button
                                    type="button"
                                    disabled={busyRepo === item.repo || (installed && !item.update_available)}
                                    onClick={() => install(item)}
                                >
                                    {label}
                                </button>
                            </div>
                        </div>
                        {item.description && <p style={{ fontSize: '0.85em', marginTop: 6 }}>{item.description}</p>}
                    </div>
                );
            })}
        </div>
    );
}
