// Paged list of one backend resource in the dashboard list style: header with search and the
// create button, rows with actions, server-side pagination and the selected item's details.
import React, { useMemo, useState } from 'react';
import { MAX_PAGE_LIMIT } from '../services';
import { Message, errorText } from './ui';

const PAGE_SIZES = [5, 10, 25, 50, MAX_PAGE_LIMIT];

function Pagination({ query, totalCount, onChange }) {
    const pages = Math.max(1, Math.ceil(totalCount / query.limit));
    const go = (page) => onChange({ page: Math.min(Math.max(1, page), pages) });
    return (
        <div className="pagination-controls">
            <div className="items-per-page">
                <span>Items per page:</span>
                <select value={query.limit} onChange={(event) => onChange({ page: 1, limit: Number(event.target.value) })}>
                    {PAGE_SIZES.map((size) => (
                        <option key={size} value={size}>
                            {size}
                        </option>
                    ))}
                </select>
            </div>
            <div className="pagination-buttons">
                <button className="pagination-button" onClick={() => go(1)} disabled={query.page <= 1}>
                    &lt;&lt;
                </button>
                <button className="pagination-button" onClick={() => go(query.page - 1)} disabled={query.page <= 1}>
                    &lt;
                </button>
                <span className="page-info">
                    Page {query.page} of {pages} ({totalCount} total)
                </span>
                <button className="pagination-button" onClick={() => go(query.page + 1)} disabled={query.page >= pages}>
                    &gt;
                </button>
                <button className="pagination-button" onClick={() => go(pages)} disabled={query.page >= pages}>
                    &gt;&gt;
                </button>
            </div>
        </div>
    );
}

/**
 * @param resource   value of useResource()
 * @param columns    [{ label, value: item => text, render?: item => node }]
 * @param actions    item => [{ label, onClick, className?, disabled? }]
 * @param selectedId id of the selected item (from the URL), onSelect(id | null)
 * @param renderDetails item => node, with the detail (GET /{id}) once it is loaded
 * @param toolbar    extra controls next to the search (e.g. a status filter)
 * @param notice     { type: 'success' | 'error', text } result of the last action
 */
export function ResourceList({
    title,
    resource,
    notice,
    columns,
    actions,
    selectedId,
    onSelect,
    renderDetails,
    toolbar,
    onCreate,
    createLabel,
    createIcon = 'fa-plus',
    emptyText = 'Nothing here yet.',
}) {
    const [search, setSearch] = useState('');
    const { items, totalCount, query, status, error, detail, detailError } = resource;

    const visibleItems = useMemo(() => {
        const needle = search.trim().toLowerCase();
        if (!needle) return items;
        return items.filter((item) =>
            columns.some((column) => String(column.value(item) ?? '').toLowerCase().includes(needle)),
        );
    }, [items, columns, search]);

    const isSelected = (item) => selectedId != null && String(item.id) === String(selectedId);
    const selected =
        selectedId == null
            ? null
            : String(detail?.id) === String(selectedId)
              ? detail
              : items.find(isSelected) || null;

    return (
        <div className="list-container">
            <div className="dashboard-header">
                <h2>{title}</h2>
                <div className="dashboard-controls">
                    {toolbar}
                    <div className="search-container">
                        <input
                            type="text"
                            placeholder="Search this page..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="search-input"
                        />
                        {search && (
                            <button className="clear-search" onClick={() => setSearch('')}>
                                ×
                            </button>
                        )}
                    </div>
                    {onCreate && (
                        <button className="create-button" onClick={onCreate}>
                            <i className={`fas ${createIcon}`} />
                            {createLabel}
                        </button>
                    )}
                </div>
            </div>

            <Message>{error && errorText(error)}</Message>
            {notice && <Message type={notice.type}>{notice.text}</Message>}

            <div className="list-generator-container">
                <div className="table-header">
                    <div className="header-actions">
                        <button className="refresh-button" onClick={resource.refresh} disabled={status === 'loading'}>
                            {status === 'loading' ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                </div>

                <div className="items-columns">
                    {columns.map((column) => (
                        <div key={column.label} className="item-column-row">
                            {column.label.toUpperCase()}
                        </div>
                    ))}
                    {actions && <div className="item-column-row">ACTIONS</div>}
                </div>

                <div className="items-list">
                    {visibleItems.length === 0 ? (
                        <div className="no-data">{status === 'loading' ? 'Loading...' : emptyText}</div>
                    ) : (
                        visibleItems.map((item) => (
                            <div
                                key={item.id}
                                className={`item-row ${isSelected(item) ? 'selected' : ''}`}
                                onClick={() => onSelect(isSelected(item) ? null : item.id)}
                            >
                                {columns.map((column) => (
                                    <div key={column.label} className="item-info">
                                        {column.render ? column.render(item) : <span>{column.value(item) ?? '-'}</span>}
                                    </div>
                                ))}
                                {actions && (
                                    <div className="action-buttons">
                                        {actions(item).map((action) => (
                                            <button
                                                key={action.label}
                                                className={action.className || 'update-button'}
                                                disabled={action.disabled}
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    action.onClick(item);
                                                }}
                                            >
                                                {action.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>

                <Pagination query={query} totalCount={totalCount} onChange={resource.fetchPage} />

                <div className="element-details">
                    {selected ? (
                        <div className="details-content">{renderDetails(selected)}</div>
                    ) : (
                        <div className="no-selection">
                            {selectedId == null
                                ? 'Select an item to view details'
                                : detailError
                                  ? errorText(detailError)
                                  : 'Loading...'}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ResourceList;
