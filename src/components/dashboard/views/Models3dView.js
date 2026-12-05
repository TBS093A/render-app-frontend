import React, { useState } from 'react';
import { models3d } from '../../../services';
import { useResource } from '../../../hooks/useResource';
import { resources } from '../../../redux/resources';
import { formatBytes } from '../../../utils/format';
import { rules, validator } from '../../../utils/validation';
import { FileDrop } from '../../forms/FileDrop';
import { Field } from '../../forms/Field';
import { Form, useForm } from '../../forms/Form';
import { ResourceList } from '../../ResourceList';
import { ShareWithGroup } from '../../ShareWithGroup';
import { DetailRows, Modal } from '../../ui';
import { useSelection } from '../DashboardContext';
import { RenameForm, UploadProgress, baseName, deleteAction, useActionRunner, useModal, useUpload } from '../common';

const BLEND_HELP = 'Rendering jobs (blender-render) need a .blend file.';

function UploadModelForm({ onUploaded }) {
    const form = useForm({ name: '' }, validator({ name: [rules.required] }));
    const [files, setFiles] = useState([]);
    const { progress, upload } = useUpload();

    const pick = (picked) => {
        setFiles(picked);
        if (!form.values.name && picked[0]) form.setValue('name', baseName(picked[0].name));
    };

    const send = async () =>
        onUploaded(await upload((onProgress) => models3d.upload({ name: form.values.name.trim(), file: files[0] }, onProgress)));

    return (
        <Form title="UPLOAD 3D MODEL" onSubmit={send} submitLabel="UPLOAD" disabled={!form.isValid || !files.length}>
            <Field {...form.field('name')} label="NAME" />
            <FileDrop name="model" label="FILE" files={files} onChange={pick} />
            <div className="field-help">{BLEND_HELP}</div>
            <UploadProgress value={progress} />
        </Form>
    );
}

function NewVersionForm({ model, onUploaded }) {
    const form = useForm({ version: '' });
    const [files, setFiles] = useState([]);
    const { progress, upload } = useUpload();

    const send = async () => {
        const version = form.values.version.trim();
        onUploaded(await upload((onProgress) => models3d.uploadVersion(model.id, { file: files[0], version }, onProgress)));
    };

    return (
        <Form title={`NEW VERSION OF ${model.name}`} onSubmit={send} submitLabel="UPLOAD" disabled={!files.length}>
            <Field {...form.field('version')} label="VERSION" placeholder={`next after ${model.version}`} />
            <FileDrop name="version" label="FILE" files={files} onChange={setFiles} />
            <UploadProgress value={progress} />
        </Form>
    );
}

const columns = [
    { label: 'Name', value: (model) => model.name },
    { label: 'Version', value: (model) => model.version },
    { label: 'Type', value: (model) => model.extension },
    { label: 'Size', value: (model) => formatBytes(model.size) },
];

const ThreeDModelsDashboard = () => {
    const [selectedId, select] = useSelection();
    const list = useResource(resources.models3d, { selectedId });
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();

    const download = run(async (model) => {
        window.open(model.download_url || (await models3d.downloadUrl(model.id)), '_blank', 'noopener');
    });

    const uploaded = (model) => {
        close();
        list.refresh();
        select(model.id);
    };

    const actions = (model) => [
        { label: 'Download', onClick: download },
        { label: 'New version', onClick: () => open('version', model) },
        { label: 'Rename', onClick: () => open('rename', model) },
        { label: 'Share', onClick: () => open('share', model) },
        {
            label: 'Delete',
            className: 'delete-button',
            onClick: run(deleteAction(list, { label: '3D model', selectedId, select })),
        },
    ];

    const renderDetails = (model) => (
        <>
            <h3>3D Model Details</h3>
            <DetailRows
                rows={[
                    ['ID', model.id],
                    ['Name', model.name],
                    ['Version', model.version],
                    ['File type', model.extension],
                    ['Size', formatBytes(model.size)],
                    ['Storage path', model.path],
                ]}
            />
            <div className="action-buttons details-actions">
                <button className="update-button" onClick={() => download(model)}>
                    <i className="fas fa-download" /> Download
                </button>
            </div>
        </>
    );

    return (
        <>
            <ResourceList
                title="3D Models"
                resource={list}
                notice={notice}
                columns={columns}
                actions={actions}
                selectedId={selectedId}
                onSelect={select}
                renderDetails={renderDetails}
                onCreate={() => open('upload')}
                createLabel="Upload 3D Model"
                createIcon="fa-upload"
                emptyText="No 3D models yet. Upload one to render it."
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'upload' && <UploadModelForm onUploaded={uploaded} />}
                    {modal.type === 'version' && <NewVersionForm model={modal.item} onUploaded={uploaded} />}
                    {modal.type === 'rename' && (
                        <RenameForm
                            title="RENAME 3D MODEL"
                            initialName={modal.item.name}
                            onRename={async (name) => {
                                await list.update(modal.item.id, { name });
                                close();
                            }}
                        />
                    )}
                    {modal.type === 'share' && (
                        <ShareWithGroup kind="models3d" objectId={modal.item.id} objectName={modal.item.name} />
                    )}
                </Modal>
            )}
        </>
    );
};

export default ThreeDModelsDashboard;
