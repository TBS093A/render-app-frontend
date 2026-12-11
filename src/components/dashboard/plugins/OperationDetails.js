// One plugin operation record: status, its steps and its output (dialog content).
import React from 'react';
import { formatAgo } from '../../../utils/format';
import { DetailRows, Message, StatusText } from '../../ui';

export function OperationOutput({ output }) {
    if (output == null) return null;
    return <pre className="code-block plugin-output">{JSON.stringify(output, null, 2)}</pre>;
}

export function OperationDetails({ operation }) {
    return (
        <>
            <h2>{operation.operation_name}</h2>
            <DetailRows
                rows={[
                    ['Status', <StatusText status={operation.status} />],
                    ['Operation ID', <code>{operation.id}</code>],
                    ['Plugin', operation.plugin_id],
                    ['Mode', operation.mode],
                    ['By', `${operation.actor_type}:${operation.actor_id}`],
                    ['Started', formatAgo(operation.created_at)],
                    ['Project', operation.project_id ? `#${operation.project_id}` : undefined],
                    ['Cancel semantics', operation.cancel_semantics],
                    ['Correlation ID', operation.correlation_id || undefined],
                    [
                        'Logs',
                        operation.logs_url ? (
                            <a href={operation.logs_url} target="_blank" rel="noreferrer">
                                open
                            </a>
                        ) : undefined,
                    ],
                ]}
            />
            {operation.error && <Message type="error">{operation.error}</Message>}
            {(operation.steps || []).length > 0 && (
                <>
                    <h3>Steps</h3>
                    <ol className="operation-steps">
                        {operation.steps.map((step, index) => (
                            <li key={index} className={`operation-steps__step is-${String(step.status || '').toLowerCase()}`}>
                                <strong>{step.name || step.step}</strong> <StatusText status={step.status} />
                                {step.detail && <span className="xg-help"> {step.detail}</span>}
                            </li>
                        ))}
                    </ol>
                </>
            )}
            {operation.output_payload && (
                <>
                    <h3>Output</h3>
                    <OperationOutput output={operation.output_payload} />
                </>
            )}
        </>
    );
}

export default OperationDetails;
