import React, { useState } from 'react';
import { aiModels } from '../../../services';
import { useResource } from '../../../hooks/useResource';
import { resources } from '../../../redux/resources';
import { rules, validator } from '../../../utils/validation';
import { FileDrop } from '../../forms/FileDrop';
import { Field } from '../../forms/Field';
import { Form, useForm } from '../../forms/Form';
import { ResourceList } from '../../ResourceList';
import { ShareWithGroup } from '../../ShareWithGroup';
import { DetailRows, Modal } from '../../ui';
import { useSelection } from '../DashboardContext';
import {
    RenameForm,
    UploadProgress,
    deleteAction,
    useActionRunner,
    useModal,
    useCanManage,
    useUpload,
} from '../common';

function CreateAiModelForm({ onCreated }) {
    const form = useForm({ name: '', is_public: false }, validator({ name: [rules.required] }));
    const [files, setFiles] = useState([]);
    const { progress, upload } = useUpload();

    const create = async () => {
        const { name, is_public } = form.values;
        onCreated(await upload((onProgress) => aiModels.createWithFiles({ name: name.trim(), is_public, files }, onProgress)));
    };

    return (
        <Form title="NEW AI MODEL" onSubmit={create} submitLabel="CREATE" disabled={!form.isValid}>
            <Field {...form.field('name')} label="NAME" />
            <Field {...form.field('is_public')} type="checkbox" label="Public (every user can see and use it)" />
            <FileDrop name="ai-files" label="FILES" files={files} onChange={setFiles} multiple folder />
            <UploadProgress value={progress} />
        </Form>
    );
}

function UploadFilesForm({ model, onUploaded }) {
    const [files, setFiles] = useState([]);
    const { progress, upload } = useUpload();

    const send = async () => {
        await upload((onProgress) => aiModels.uploadFiles(model, files, onProgress));
        setFiles([]);
        onUploaded();
        return `${files.length} file(s) uploaded`;
    };

    return (
        <Form title="UPLOAD FILES" onSubmit={send} submitLabel="UPLOAD" disabled={!files.length} className="inline-form">
            <FileDrop name={`ai-files-${model.id}`} files={files} onChange={setFiles} multiple folder />
            <UploadProgress value={progress} />
        </Form>
    );
}

const fileName = (model, key) => (key.startsWith(model.path) ? key.slice(model.path.length) : key);

const columns = [
    { label: 'Name', value: (model) => model.name },
    { label: 'Visibility', value: (model) => (model.is_public ? 'Public' : 'Private') },
    { label: 'Owner', value: (model) => `user #${model.user_id}` },
];

const AIModelsDashboard = () => {
    const [selectedId, select] = useSelection();
    const list = useResource(resources.aiModels, { selectedId });
    const { modal, open, close } = useModal();
    const { notice, run } = useActionRunner();
    const owns = useCanManage();

    const togglePublic = run(async (model) => {
        await list.update(model.id, { is_public: !model.is_public });
        return `${model.name} is now ${model.is_public ? 'private' : 'public'}`;
    });

    const actions = (model) =>
        owns(model)
            ? [
                  { label: model.is_public ? 'Make private' : 'Make public', onClick: togglePublic },
                  { label: 'Rename', onClick: () => open('rename', model) },
                  { label: 'Share', onClick: () => open('share', model) },
                  {
                      label: 'Delete',
                      className: 'delete-button',
                      onClick: run(deleteAction(list, { label: 'AI model', selectedId, select })),
                  },
              ]
            : [{ label: 'Share', onClick: () => open('share', model) }];

    const renderDetails = (model) => (
        <>
            <h3>AI Model Details</h3>
            <DetailRows
                rows={[
                    ['ID', model.id],
                    ['Name', model.name],
                    ['Visibility', model.is_public ? 'Public' : 'Private'],
                    ['Owner', `user #${model.user_id}`],
                    ['Storage prefix', model.path],
                ]}
            />
            <h3>Files</h3>
            {!model.files ? (
                <p>Loading files...</p>
            ) : model.files.length === 0 ? (
                <p>No files uploaded yet.</p>
            ) : (
                <ul className="file-list">
                    {model.files.map((file) => (
                        <li key={file.key}>
                            <a href={file.url} target="_blank" rel="noopener noreferrer">
                                <i className="fas fa-file" /> {fileName(model, file.key)}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
            {model.upload && <UploadFilesForm model={model} onUploaded={() => list.fetchDetail(model.id)} />}
        </>
    );

    return (
        <>
            <ResourceList
                title="AI Models"
                resource={list}
                notice={notice}
                columns={columns}
                actions={actions}
                selectedId={selectedId}
                onSelect={select}
                renderDetails={renderDetails}
                onCreate={() => open('create')}
                createLabel="New AI Model"
                emptyText="No AI models yet."
            />
            {modal && (
                <Modal onClose={close}>
                    {modal.type === 'create' && (
                        <CreateAiModelForm
                            onCreated={(model) => {
                                close();
                                list.refresh();
                                select(model.id);
                            }}
                        />
                    )}
                    {modal.type === 'rename' && (
                        <RenameForm
                            title="RENAME AI MODEL"
                            initialName={modal.item.name}
                            onRename={async (name) => {
                                await list.update(modal.item.id, { name });
                                close();
                            }}
                        />
                    )}
                    {modal.type === 'share' && (
                        <ShareWithGroup kind="aiModels" objectId={modal.item.id} objectName={modal.item.name} />
                    )}
                </Modal>
            )}
        </>
    );
};

export default AIModelsDashboard;
