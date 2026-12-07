import React, { useEffect, useState } from 'react';
import { useResource } from '../../../hooks/useResource';
import { resources } from '../../../redux/resources';
import { CREDIT_ENTRY_KINDS, credits, formatCredits } from '../../../services';
import { formatDate, formatPercent, shortId } from '../../../utils/format';
import { ResourceList } from '../../ResourceList';
import { DetailRows, Message, errorText } from '../../ui';
import { useDashboard, useSelection } from '../DashboardContext';

const hours = (seconds) => (seconds == null ? '-' : `${(seconds / 3600).toFixed(2)} h`);

const columns = [
    { label: 'Date', value: (entry) => formatDate(entry.created_at) },
    { label: 'Kind', value: (entry) => entry.kind },
    {
        label: 'Amount',
        value: (entry) => formatCredits(entry.amount),
        render: (entry) => (
            <span className={Number(entry.amount) < 0 ? 'credit-negative' : 'credit-positive'}>
                {formatCredits(entry.amount)}
            </span>
        ),
    },
    { label: 'Job', value: (entry) => (entry.job_id ? shortId(entry.job_id) : '-') },
    { label: 'Time', value: (entry) => hours(entry.seconds) },
];

/** Balance, whether it limits placement, and the price list. */
function Summary() {
    const [state, setState] = useState({ summary: null, prices: null, error: null });
    useEffect(() => {
        Promise.all([credits.summary(), credits.prices()])
            .then(([summary, prices]) => setState({ summary, prices, error: null }))
            .catch((error) => setState((current) => ({ ...current, error })));
    }, []);
    const { summary, prices, error } = state;
    if (error) return <Message>{errorText(error)}</Message>;
    if (!summary || !prices) return <p>Loading...</p>;

    const placement = summary.may_use_other_nodes
        ? 'Your work may run on other users’ shared nodes.'
        : 'Out of credits: new work runs only on your own nodes.';
    return (
        <div className="user-settings">
            <div className="settings-sections-container">
                <div className="settings-section">
                    <h3>Balance</h3>
                    <p className="credit-balance" data-testid="credit-balance">
                        {formatCredits(summary.balance)} credits
                    </p>
                    <p>{summary.billing ? placement : 'Billing is off: usage is recorded, nothing is refused.'}</p>
                </div>
                <div className="settings-section">
                    <h3>Prices</h3>
                    <DetailRows
                        rows={[
                            ['GPU hour (per GPU of the node)', formatCredits(prices.credits_per_gpu_hour)],
                            ['CPU hour', formatCredits(prices.credits_per_cpu_hour)],
                            ['Node owner’s share', formatPercent(Number(prices.provider_share))],
                            ['Your own nodes', 'free'],
                        ]}
                    />
                </div>
            </div>
        </div>
    );
}

const CreditsDashboard = () => {
    const [selectedId, select] = useSelection();
    const { open: openView } = useDashboard();
    const list = useResource(resources.credits);
    const kind = list.query.filters.kind || '';

    const kindFilter = (
        <select
            className="status-filter"
            value={kind}
            onChange={(event) => list.fetchPage({ page: 1, filters: { kind: event.target.value } })}
        >
            <option value="">All kinds</option>
            {CREDIT_ENTRY_KINDS.map((value) => (
                <option key={value} value={value}>
                    {value}
                </option>
            ))}
        </select>
    );

    const renderDetails = (entry) => (
        <>
            <h3>Ledger line</h3>
            <DetailRows
                rows={[
                    ['ID', entry.id],
                    ['Date', formatDate(entry.created_at)],
                    ['Kind', entry.kind],
                    ['Amount', formatCredits(entry.amount)],
                    ['Time', hours(entry.seconds)],
                    ['Node', entry.server_id ?? '-'],
                    ['Note', entry.note || '-'],
                ]}
            />
            {entry.job_id && (
                <div className="action-buttons details-actions">
                    <button className="update-button" onClick={() => openView('jobs', entry.job_id)}>
                        <i className="fas fa-tasks" /> Job {shortId(entry.job_id)}
                    </button>
                </div>
            )}
        </>
    );

    return (
        <>
            <Summary />
            <ResourceList
                title="Credits"
                resource={list}
                columns={columns}
                selectedId={selectedId}
                onSelect={select}
                toolbar={kindFilter}
                renderDetails={renderDetails}
                emptyText={kind ? `No ${kind} lines.` : 'No credit activity yet.'}
            />
        </>
    );
};

export default CreditsDashboard;
