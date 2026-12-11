// Audit log: your own trail (or everything, for platform admins), filtered by action and resource.
import React, { useState } from 'react';
import { useResource } from '../../../hooks/useResource';
import { resources } from '../../../redux/resources';
import { formatDate } from '../../../utils/format';
import { ResourceList } from '../../ResourceList';
import { DetailRows } from '../../ui';
import { useSelection } from '../DashboardContext';

const actionTone = (action = '') =>
    /delete|revoke|remove|cancel/i.test(action) ? 'danger' : /create|grant|add|issue/i.test(action) ? 'success' : 'info';

const columns = [
    { label: 'When', value: (event) => formatDate(event.occurred_at) },
    { label: 'Actor', value: (event) => event.actor_id },
    {
        label: 'Action',
        value: (event) => event.action,
        render: (event) => <span className={`xg-badge xg-badge--plain xg-badge--${actionTone(event.action)}`}>{event.action}</span>,
    },
    { label: 'Resource', value: (event) => `${event.resource_type} ${event.resource_id}` },
    { label: 'Project', value: (event) => (event.project_id != null ? `#${event.project_id}` : '-') },
];

const json = (value) => (value == null ? '-' : <pre className="code-block">{JSON.stringify(value, null, 2)}</pre>);

/** Filters typed in, applied on Enter / Apply (each one is a query of the API). */
function AuditFilters({ list }) {
    const [values, setValues] = useState({ action: '', resource_type: '', project_id: '', ...list.query.filters });
    const apply = (event) => {
        event.preventDefault();
        list.fetchPage({ page: 1, filters: values });
    };
    const input = (name, placeholder, label) => (
        <input
            className="xg-input audit-filter"
            aria-label={label}
            placeholder={placeholder}
            value={values[name] || ''}
            onChange={(event) => setValues({ ...values, [name]: event.target.value })}
        />
    );
    return (
        <form className="audit-filters" onSubmit={apply} role="search">
            {input('action', 'action, e.g. secret.rotate', 'Filter by action')}
            {input('resource_type', 'resource type', 'Filter by resource type')}
            {input('project_id', 'project id', 'Filter by project')}
            <button type="submit" className="xg-btn xg-btn--secondary">
                <i className="fas fa-filter" aria-hidden="true" /> Apply
            </button>
        </form>
    );
}

const AuditDashboard = () => {
    const [selectedId, select] = useSelection();
    const list = useResource(resources.audit);

    const renderDetails = (event) => (
        <>
            <h3>
                {event.action} <small className="xg-help">#{event.id}</small>
            </h3>
            <DetailRows
                rows={[
                    ['When', formatDate(event.occurred_at)],
                    ['Actor', `${event.actor_type} ${event.actor_id}`],
                    ['Resource', `${event.resource_type} ${event.resource_id}`],
                    ['Project', event.project_id ?? '-'],
                    ['Request', event.request_id || '-'],
                ]}
            />
            <div className="diff-grid">
                <div>
                    <h4>Before</h4>
                    {json(event.before)}
                </div>
                <div>
                    <h4>After</h4>
                    {json(event.after)}
                </div>
            </div>
            {event.meta && (
                <>
                    <h4>Meta</h4>
                    {json(event.meta)}
                </>
            )}
        </>
    );

    return (
        <ResourceList
            title="Audit Log"
            resource={list}
            columns={columns}
            selectedId={selectedId}
            onSelect={select}
            toolbar={<AuditFilters list={list} />}
            renderDetails={renderDetails}
            emptyText="No audit events."
            emptyIcon="fa-clipboard-list"
            emptyHint="Changes you make (secrets, tokens, projects, pools…) are recorded here."
        />
    );
};

export default AuditDashboard;
