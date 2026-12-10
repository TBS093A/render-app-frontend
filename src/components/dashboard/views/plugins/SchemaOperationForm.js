import React, { useMemo, useState } from 'react';
import { apiErrorMessage } from '../../../../services';
import { Message } from '../../../ui';

/**
 * Safe, trusted, declarative form renderer built strictly from an operation's JSON Schema (PLG06).
 * Never evaluates remote code or arbitrary JS.
 */
export function SchemaOperationForm({ operation, onSubmit, onCancel }) {
    const schema = operation?.input_schema || {};
    const properties = useMemo(() => schema.properties || {}, [schema]);
    const requiredSet = useMemo(() => new Set(schema.required || []), [schema]);

    const [values, setValues] = useState(() => {
        const init = {};
        Object.entries(properties).forEach(([key, def]) => {
            if (def?.default !== undefined) {
                init[key] = def.default;
            } else if (def?.type === 'boolean') {
                init[key] = false;
            } else if (Array.isArray(def?.enum) && def.enum.length > 0) {
                init[key] = def.enum[0];
            } else {
                init[key] = '';
            }
        });
        return init;
    });
    const [idempotencyKey, setIdempotencyKey] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const setField = (key, val) => setValues((prev) => ({ ...prev, [key]: val }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);
        const input = {};
        try {
            for (const [key, def] of Object.entries(properties)) {
                const raw = values[key];
                const isEmpty = raw === '' || raw === null || raw === undefined;
                if (isEmpty) {
                    if (requiredSet.has(key)) {
                        throw new Error(`Field "${key}" is required`);
                    }
                    continue;
                }
                if (def?.type === 'integer') {
                    input[key] = parseInt(raw, 10);
                } else if (def?.type === 'number') {
                    input[key] = Number(raw);
                } else if (def?.type === 'boolean') {
                    input[key] = Boolean(raw);
                } else if (def?.type === 'object' || def?.type === 'array') {
                    input[key] = typeof raw === 'string' ? JSON.parse(raw) : raw;
                } else {
                    input[key] = String(raw);
                }
            }
        } catch (parseErr) {
            setError(parseErr.message);
            return;
        }

        setSubmitting(true);
        try {
            await onSubmit({
                operation_name: operation.name,
                input,
                idempotency_key: idempotencyKey.trim() || undefined,
            });
        } catch (err) {
            setError(apiErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form className="form" onSubmit={handleSubmit}>
            <h2>RUN OPERATION: {operation.name}</h2>
            <p>{operation.description || operation.summary}</p>
            <p style={{ fontSize: '0.85em', opacity: 0.8 }}>
                Mode: <strong>{operation.mode}</strong> | Mutating: <strong>{operation.mutating ? 'yes' : 'no'}</strong> |
                Scopes: <code>{(operation.required_scopes || []).join(', ')}</code>
            </p>
            {error && <Message type="error">{error}</Message>}

            {Object.entries(properties).map(([key, def]) => {
                const isReq = requiredSet.has(key);
                const label = `${key}${isReq ? ' *' : ''}`;
                if (Array.isArray(def?.enum)) {
                    return (
                        <label key={key} style={{ display: 'block', marginBottom: 10 }}>
                            <span>{label}</span>
                            <select value={values[key] ?? ''} onChange={(e) => setField(key, e.target.value)}>
                                {def.enum.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </label>
                    );
                }
                if (def?.type === 'boolean') {
                    return (
                        <label key={key} style={{ display: 'block', marginBottom: 10 }}>
                            <input
                                type="checkbox"
                                checked={Boolean(values[key])}
                                onChange={(e) => setField(key, e.target.checked)}
                            />{' '}
                            {label}
                        </label>
                    );
                }
                if (def?.type === 'object' || def?.type === 'array') {
                    return (
                        <label key={key} style={{ display: 'block', marginBottom: 10 }}>
                            <span>{label} (JSON)</span>
                            <textarea
                                rows={3}
                                value={typeof values[key] === 'string' ? values[key] : JSON.stringify(values[key])}
                                placeholder={def.type === 'array' ? '[]' : '{}'}
                                onChange={(e) => setField(key, e.target.value)}
                            />
                        </label>
                    );
                }
                return (
                    <label key={key} style={{ display: 'block', marginBottom: 10 }}>
                        <span>{label}</span>
                        <input
                            type={def?.type === 'integer' || def?.type === 'number' ? 'number' : 'text'}
                            required={isReq}
                            value={values[key] ?? ''}
                            onChange={(e) => setField(key, e.target.value)}
                        />
                    </label>
                );
            })}

            <label style={{ display: 'block', marginBottom: 12 }}>
                <span>Idempotency key (optional)</span>
                <input
                    type="text"
                    value={idempotencyKey}
                    placeholder="e.g. sync-lab-001"
                    onChange={(e) => setIdempotencyKey(e.target.value)}
                />
            </label>

            <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" disabled={submitting}>
                    {submitting ? 'SUBMITTING...' : 'EXECUTE'}
                </button>
                <button type="button" onClick={onCancel}>
                    CANCEL
                </button>
            </div>
        </form>
    );
}
