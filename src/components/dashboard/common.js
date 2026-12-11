// Small building blocks every dashboard view uses the same way.
import React, { useCallback, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../../redux/authSlice';
import { Field } from '../forms/Field';
import { Form, useForm } from '../forms/Form';
import { ProgressBar, confirmed, errorText } from '../ui';
import { rules, validator } from '../../utils/validation';

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];

/** Which modal is open ({ type, item }) and how to open / close it. */
export function useModal() {
    const [modal, setModal] = useState(null);
    const open = useCallback((type, item = null) => setModal({ type, item }), []);
    const close = useCallback(() => setModal(null), []);
    return { modal, open, close };
}

/** Wrap list actions: their failures end up in one notice above the list. */
export function useActionRunner() {
    const [notice, setNotice] = useState(null);
    const run = useCallback(
        (action) =>
            async (...args) => {
                setNotice(null);
                try {
                    const message = await action(...args);
                    if (typeof message === 'string') setNotice({ type: 'success', text: message });
                } catch (error) {
                    setNotice({ type: 'error', text: errorText(error) });
                }
            },
        [],
    );
    return { notice, run };
}

/** item => the signed-in user owns it (`ownerField`) or is a platform admin. */
export function useCanManage(ownerField = 'user_id') {
    const user = useSelector(selectCurrentUser);
    return (item) => Boolean(user && item && (item[ownerField] === user.id || ADMIN_ROLES.includes(user.role)));
}

/** Delete with confirmation, then clear the selection if the deleted item was selected. */
export const deleteAction = (list, { label, selectedId, select }) => async (item) => {
    if (!confirmed(`Delete ${label} "${item.name ?? item.id}"? This cannot be undone.`)) return null;
    await list.remove(item.id);
    if (String(selectedId) === String(item.id)) select(null);
    return `${label} "${item.name ?? item.id}" deleted`;
};

export function RenameForm({ title, initialName, onRename }) {
    const form = useForm({ name: initialName || '' }, validator({ name: [rules.required] }));
    return (
        <Form title={title} onSubmit={() => onRename(form.values.name.trim())} submitLabel="RENAME" disabled={!form.isValid}>
            <Field {...form.field('name')} label="NAME" />
        </Form>
    );
}

/** Upload progress (null = idle, 0..1); a failure resets the bar and is rethrown for <Form>. */
export function useUpload() {
    const [progress, setProgress] = useState(null);
    const upload = async (call) => {
        setProgress(0);
        try {
            return await call(setProgress);
        } catch (error) {
            setProgress(null);
            throw error;
        }
    };
    return { progress, upload };
}

export function UploadProgress({ value }) {
    if (value === null || value === undefined) return null;
    return (
        <div className="form-field upload-progress">
            <span className="xg-label" id="upload-progress-label">UPLOAD</span>
            <ProgressBar value={value} />
        </div>
    );
}

/** "scene.v2.blend" -> "scene.v2" */
export const baseName = (fileName) => fileName.replace(/\.[^.]+$/, '');

/** ['A', 'B'] -> select options [{ value: 'A', label: 'A' }, ...] */
export const optionsOf = (values) => values.map((value) => ({ value, label: value }));
