import React from 'react';
import { useResource } from '../../../hooks/useResource';
import { resources } from '../../../redux/resources';
import { shortId } from '../../../utils/format';
import { ResourceList } from '../../ResourceList';
import { ShareWithGroup } from '../../ShareWithGroup';
import { DetailRows, Modal } from '../../ui';
import { useDashboard, useSelection } from '../DashboardContext';
import { RenameForm, deleteAction, useActionRunner, useModal } from '../common';

const IMAGE = /\.(png|jpe?g|webp|gif|bmp)$/i;
const fileName = (key) => key.split('/').pop();

/** Frames of a render (presigned URLs from GET /3d/renders/{id}). */
function FrameGallery({ files }) {
    if (!files) return <p>Loading frames...</p>;
    if (!files.length) return <p>No frames stored for this render.</p>;
    return (
        <div className="render-gallery">
            {files.map((file) => (
                <a key={file.key} href={file.url} target="_blank" rel="noopener noreferrer" className="render-frame">
                    {IMAGE.test(file.key) ? (
                        <img src={file.url} alt={fileName(file.key)} loading="lazy" />
                    ) : (
                        <i className="fas fa-file-image fa-3x" />
                    )}
                    <span>{fileName(file.key)}</span>
                </a>
            ))}
        </div>
    );
}

const columns = [
    { label: 'Name', value: (render) => render.name },
    { label: 'Job', value: (render) => (render.job_id ? shortId(render.job_id) : '-') },
    { label: '3D model', value: (render) => (render.model_id != null ? `#${render.model_id}` : '-') },
];

const RendersDashboard = () => {
    const [selectedId, select] = useSelection();
    const { open: openView } = useDashboard();
    const list = useResource(resources.renders, { selectedId });
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();

    const actions = () => [
        { label: 'Rename', onClick: (render) => open('rename', render) },
        { label: 'Share', onClick: (render) => open('share', render) },
        {
            label: 'Delete',
            className: 'delete-button',
            onClick: run(deleteAction(list, { label: 'Render', selectedId, select })),
        },
    ];

    const renderDetails = (render) => (
        <>
            <h3>Render Details</h3>
            <DetailRows
                rows={[
                    ['ID', render.id],
                    ['Name', render.name],
                    ['Storage prefix', render.path],
                    ['Frames', render.files ? render.files.length : '...'],
                ]}
            />
            <div className="action-buttons details-actions">
                {render.job_id && (
                    <button className="update-button" onClick={() => openView('jobs', render.job_id)}>
                        <i className="fas fa-tasks" /> Job {shortId(render.job_id)}
                    </button>
                )}
                {render.model_id != null && (
                    <button className="update-button" onClick={() => openView('3d-models', render.model_id)}>
                        <i className="fas fa-cube" /> 3D model #{render.model_id}
                    </button>
                )}
            </div>
            <h3>Frames</h3>
            <FrameGallery files={render.files} />
        </>
    );

    return (
        <>
            <ResourceList
                title="Renders"
                resource={list}
                notice={notice}
                columns={columns}
                actions={actions}
                selectedId={selectedId}
                onSelect={select}
                renderDetails={renderDetails}
                emptyText="No renders yet. They appear when a blender-render job succeeds."
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'rename' && (
                        <RenameForm
                            title="RENAME RENDER"
                            initialName={modal.item.name}
                            onRename={async (name) => {
                                await list.update(modal.item.id, { name });
                                close();
                            }}
                        />
                    )}
                    {modal.type === 'share' && <ShareWithGroup kind="renders" objectId={modal.item.id} objectName={modal.item.name} />}
                </Modal>
            )}
        </>
    );
};

export default RendersDashboard;
