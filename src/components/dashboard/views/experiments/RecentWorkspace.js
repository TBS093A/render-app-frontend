// Layout of a view over a collection the API cannot list (experiments, model families): a toolbar
// (create + open by id), the items this browser remembers and the details of the selected one.
import React from 'react';
import { DataTable } from '../../../DataTable';
import { Badge, Message } from '../../../ui';
import { OpenByIdForm } from './ExperimentForms';

/** Tags / aliases as plain badges. */
export const tagList = (tags) => (tags?.length ? tags.map((tag) => <Badge key={tag}>{tag}</Badge>) : '-');

/**
 * @param recent      useRecent() of the collection
 * @param columns     DataTable columns of a remembered item
 * @param open        { label, placeholder, load(id) } of the open-by-id form
 * @param selectedId / onSelect  selection (URL)
 * @param renderDetails item => node
 */
export function RecentWorkspace({ recent, columns, open, createLabel, onCreate, selectedId, onSelect, renderDetails, notice, empty }) {
    const selected = recent.items.find((item) => item.id === selectedId);
    const forget = (item) => {
        recent.forget(item.id);
        if (item.id === selectedId) onSelect(null);
    };

    return (
        <div className="list-container recent-workspace">
            <div className="dashboard-header recent-workspace__toolbar">
                <OpenByIdForm {...open} />
                <button type="button" className="create-button" onClick={onCreate}>
                    <i className="fas fa-plus" aria-hidden="true" /> {createLabel}
                </button>
            </div>
            {notice && <Message type={notice.type}>{notice.text}</Message>}
            <p className="xg-help recent-workspace__hint">
                <i className="fas fa-circle-info" aria-hidden="true" /> The API cannot list these yet: this browser remembers the
                ones you create or open by id.
            </p>
            <DataTable
                columns={[
                    ...columns.slice(0, 1).map((column) => ({
                        ...column,
                        render: (item) => (
                            <button
                                type="button"
                                className="link-button"
                                aria-current={item.id === selectedId || undefined}
                                onClick={() => onSelect(item.id)}
                            >
                                {column.render(item)}
                            </button>
                        ),
                    })),
                    ...columns.slice(1),
                ]}
                rows={recent.items}
                actions={(item) => [
                    { label: 'Open', onClick: () => onSelect(item.id) },
                    { label: 'Forget', className: 'secondary-button', onClick: forget },
                ]}
                empty={{ ...empty, action: { label: createLabel, icon: 'fa-plus', onClick: onCreate } }}
            />
            {selected && (
                <section className="element-details" aria-label="Details">
                    <button type="button" className="details-close" onClick={() => onSelect(null)} aria-label="Close details">
                        <i className="fas fa-xmark" aria-hidden="true" />
                    </button>
                    <div className="details-content">{renderDetails(selected)}</div>
                </section>
            )}
        </div>
    );
}

export default RecentWorkspace;
