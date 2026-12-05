import React, { useEffect, useState } from 'react';
import { groups, MAX_PAGE_LIMIT } from '../services';
import { Field } from './forms/Field';
import { Form, useForm } from './forms/Form';
import { errorText, Message } from './ui';

/** Share one object (kind: a key of SHARE_KINDS) with one of the user's groups. */
export function ShareWithGroup({ kind, objectId, objectName }) {
    const [options, setOptions] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const form = useForm({ groupId: '' }, (values) => (values.groupId ? {} : { groupId: 'Choose a group' }));

    useEffect(() => {
        groups
            .list({ page: 1, limit: MAX_PAGE_LIMIT })
            .then((page) => setOptions(page.items.map((group) => ({ value: String(group.id), label: group.name }))))
            .catch((error) => setLoadError(errorText(error)));
    }, []);

    if (loadError) return <Message>{loadError}</Message>;
    if (!options) return <p>Loading groups...</p>;
    if (!options.length) return <Message type="success">Create a group first (Groups in the menu).</Message>;

    const share = async () => {
        await groups.share(form.values.groupId, kind, objectId);
        const group = options.find((option) => option.value === form.values.groupId);
        return `${objectName || 'Object'} is now shared with ${group.label}`;
    };

    return (
        <Form title={`Share ${objectName || ''}`} onSubmit={share} submitLabel="SHARE" disabled={!form.isValid}>
            <Field
                {...form.field('groupId')}
                label="GROUP"
                type="select"
                options={[{ value: '', label: '-- choose a group --' }, ...options]}
            />
        </Form>
    );
}

export default ShareWithGroup;
