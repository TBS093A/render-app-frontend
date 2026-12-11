// Running a plugin operation from a page: straight away (with a confirmation for changes), or
// through its form when it needs input the page does not give. The result shows in a dialog.
import React, { useState } from 'react';
import { Message, Modal, confirmed, errorText } from '../../../ui';
import { SchemaOperationForm } from '../../views/plugins/SchemaOperationForm';
import { OperationOutput } from '../OperationDetails';
import { usePageOperations } from '../PageOperations';
import { fillTemplate } from '../templates';

const missingRequired = (operation, input) =>
    (operation?.input_schema?.required || []).some((key) => input[key] === undefined || input[key] === '');

/** Label of an action: its own, or the operation's summary. */
export const actionLabel = (spec, operation) => spec.label || operation?.summary || spec.operation;

/**
 * { run(spec, row?), element }: `spec` = { operation, input?, label?, confirm?, form? } of the page;
 * `element` (notices and the dialog) must be rendered by the widget.
 */
export function useOperationActions() {
    const ops = usePageOperations();
    const [dialog, setDialog] = useState(null); // { spec, operation, initial, record }
    const [notice, setNotice] = useState(null);

    const finish = (operation, record) => {
        if (operation?.mutating) ops.refresh();
        return record;
    };

    const run = async (spec, row) => {
        setNotice(null);
        const operation = ops.operation(spec.operation);
        if (!operation) {
            setNotice({ type: 'error', text: `The plugin does not offer ${spec.operation}.` });
            return;
        }
        const input = fillTemplate(spec.input || {}, ops.context({ row }));
        // the page's project fills a project_id the operation takes and the action leaves open
        if (operation.input_schema?.properties?.project_id && input.project_id === undefined && ops.projectId) {
            input.project_id = Number(ops.projectId);
        }
        if (spec.form || missingRequired(operation, input)) {
            setDialog({ spec, operation, initial: input, record: null });
            return;
        }
        const question = typeof spec.confirm === 'string' ? spec.confirm : `${actionLabel(spec, operation)}?`;
        if ((spec.confirm || operation.mutating) && !confirmed(question)) return;
        try {
            const record = finish(operation, await ops.submit(operation.name, input));
            if (operation.mutating) setNotice({ type: 'success', text: `${actionLabel(spec, operation)}: ${record.status.toLowerCase()}` });
            else setDialog({ spec, operation, initial: input, record });
        } catch (error) {
            setNotice({ type: 'error', text: errorText(error) });
        }
    };

    const element = (
        <>
            {notice && <Message type={notice.type}>{notice.text}</Message>}
            {dialog && (
                <Modal onClose={() => setDialog(null)} label={actionLabel(dialog.spec, dialog.operation)}>
                    {dialog.record ? (
                        <>
                            <h2>{actionLabel(dialog.spec, dialog.operation)}</h2>
                            <Message type="success">Done: {dialog.record.status.toLowerCase()}</Message>
                            <OperationOutput output={dialog.record.output_payload} />
                        </>
                    ) : (
                        <SchemaOperationForm
                            operation={dialog.operation}
                            initial={dialog.initial}
                            title={actionLabel(dialog.spec, dialog.operation)}
                            onCancel={() => setDialog(null)}
                            onSubmit={async ({ input }) => {
                                const record = finish(dialog.operation, await ops.submit(dialog.operation.name, input));
                                setDialog((current) => current && { ...current, record });
                            }}
                        />
                    )}
                </Modal>
            )}
        </>
    );

    return { run, element };
}
