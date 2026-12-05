import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_PAGE_LIMIT, jobs, models3d } from '../../../../services';
import { uuid } from '../../../../utils/uuid';
import { Field } from '../../../forms/Field';
import { Form, useForm } from '../../../forms/Form';
import { SchemaFields, initialSchemaValues, schemaParams, validateSchemaValues } from '../../../forms/SchemaForm';
import { Message, errorText } from '../../../ui';

const PRIORITY_FIELD = '__priority';

/** Parameters of one workload, generated from its params_schema. */
function WorkloadParamsForm({ workload, choices, onSubmitted }) {
    const schema = workload.params_schema;
    const form = useForm({ ...initialSchemaValues(schema), [PRIORITY_FIELD]: '0' }, (values) => {
        const errors = validateSchemaValues(schema, values);
        const priority = Number(values[PRIORITY_FIELD]);
        if (!Number.isInteger(priority) || priority < -100 || priority > 100) errors[PRIORITY_FIELD] = 'Whole number from -100 to 100';
        return errors;
    });
    // One key per form: a retried submission (e.g. after a dropped connection) cannot create a second job.
    const idempotencyKey = useRef(uuid());

    const submit = async () => {
        const job = await jobs.submit(
            {
                workload_type: workload.name,
                params: schemaParams(schema, form.values),
                priority: Number(form.values[PRIORITY_FIELD]),
            },
            idempotencyKey.current,
        );
        onSubmitted(job);
    };

    return (
        <Form title={`NEW JOB: ${workload.name}`} onSubmit={submit} submitLabel="SUBMIT JOB" disabled={!form.isValid}>
            {workload.description && <div className="field-help">{workload.description}</div>}
            <SchemaFields schema={schema} field={form.field} choices={choices} />
            <Field {...form.field(PRIORITY_FIELD)} label="PRIORITY" type="number" min={-100} max={100} step={1} help="Higher runs first (-100..100)." />
        </Form>
    );
}

/**
 * Pick a workload (GET /workloads), then fill its parameters. A `model_id` parameter is offered
 * as a choice of the user's 3D models.
 */
export function JobForm({ onSubmitted }) {
    const [workloads, setWorkloads] = useState(null);
    const [models, setModels] = useState([]);
    const [error, setError] = useState(null);
    const [selected, setSelected] = useState('');

    useEffect(() => {
        jobs.workloads()
            .then((list) => {
                setWorkloads(list);
                if (list.length === 1) setSelected(list[0].name);
            })
            .catch((err) => setError(errorText(err)));
        models3d
            .list({ page: 1, limit: MAX_PAGE_LIMIT })
            .then((page) => setModels(page.items))
            .catch(() => setModels([]));
    }, []);

    const choices = useMemo(
        () => ({
            model_id: models.map((model) => ({
                value: String(model.id),
                label: `${model.name} v${model.version} (.${model.extension})`,
            })),
        }),
        [models],
    );

    if (error) return <Message>{error}</Message>;
    if (!workloads) return <p>Loading workloads...</p>;
    if (!workloads.length) return <Message>The backend has no workloads registered.</Message>;

    const workload = workloads.find((item) => item.name === selected);
    return (
        <>
            {workloads.length > 1 && (
                <div className="form">
                    <Field
                        name="workload"
                        label="WORKLOAD"
                        type="select"
                        value={selected}
                        onChange={setSelected}
                        options={[{ value: '', label: '-- choose --' }, ...workloads.map((w) => ({ value: w.name, label: w.name }))]}
                    />
                </div>
            )}
            {workload && <WorkloadParamsForm key={workload.name} workload={workload} choices={choices} onSubmitted={onSubmitted} />}
        </>
    );
}

export default JobForm;
