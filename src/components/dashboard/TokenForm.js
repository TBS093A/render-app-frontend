// Issue an API token (personal or of a service account): name, scopes, lifetime. The answer holds
// the token once; the caller shows it with <SecretReveal>.
import React from 'react';
import { DEFAULT_TOKEN_SCOPES, TOKEN_SCOPES } from '../../services';
import { rules, validator } from '../../utils/validation';
import { Field } from '../forms/Field';
import { Form, useForm } from '../forms/Form';

const DAY = 24 * 3600;
const LIFETIMES = [
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
    { value: '90', label: '90 days' },
    { value: '365', label: '1 year' },
    { value: '', label: 'No expiry' },
];

const scopeField = (scope) => `scope:${scope}`;

export function TokenForm({ title = 'NEW ACCESS TOKEN', onIssue }) {
    const initial = { name: '', lifetime: '90' };
    TOKEN_SCOPES.forEach((scope) => {
        initial[scopeField(scope)] = DEFAULT_TOKEN_SCOPES.includes(scope);
    });
    const form = useForm(initial, (values) => {
        const errors = validator({ name: [rules.required] })(values);
        if (!TOKEN_SCOPES.some((scope) => values[scopeField(scope)])) errors.lifetime = 'Choose at least one scope';
        return errors;
    });

    const issue = () =>
        onIssue({
            name: form.values.name.trim(),
            scopes: TOKEN_SCOPES.filter((scope) => form.values[scopeField(scope)]),
            ttl_seconds: form.values.lifetime ? Number(form.values.lifetime) * DAY : null,
        });

    return (
        <Form title={title} onSubmit={issue} submitLabel="ISSUE TOKEN" disabled={!form.isValid}>
            <Field {...form.field('name')} label="NAME" placeholder="ci-pipeline" />
            <Field {...form.field('lifetime')} error={form.errors.lifetime} label="EXPIRES" type="select" options={LIFETIMES} />
            <fieldset className="scope-grid">
                <legend>Scopes</legend>
                {TOKEN_SCOPES.map((scope) => (
                    <Field key={scope} {...form.field(scopeField(scope))} type="checkbox" label={scope} />
                ))}
            </fieldset>
        </Form>
    );
}

export default TokenForm;
