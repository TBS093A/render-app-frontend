import React, { useEffect, useRef, useState } from 'react';
import { MAX_PAGE_LIMIT, aiModels, datasets, jobs, models3d, pipelines, renders } from '../../../../services';
import { uuid } from '../../../../utils/uuid';
import { Field } from '../../../forms/Field';
import { Form, useForm } from '../../../forms/Form';
import {
    SchemaFields,
    initialSchemaValues,
    omitProperties,
    schemaParams,
    validateSchemaValues,
} from '../../../forms/SchemaForm';
import { Message, errorText } from '../../../ui';

const PRIORITY_FIELD = '__priority';

const datasetChoice = {
    service: datasets,
    usable: datasets.isSealed, // jobs take only sealed datasets
    label: (dataset) => `${dataset.name} (${dataset.file_count} files, #${dataset.id})`,
};

/**
 * Parameters that name an object the user has: offered as a select of those objects.
 * param name -> where to load them, which ones fit (default: all) and how to label one.
 */
const CHOICE_SOURCES = {
    model_id: { service: models3d, label: (model) => `${model.name} v${model.version} (.${model.extension})` },
    render_id: { service: renders, label: (render) => `${render.name} (#${render.id})` },
    ai_model_id: { service: aiModels, label: (model) => `${model.name} (#${model.id})` },
    dataset_id: datasetChoice,
    background_dataset_id: datasetChoice,
};

const schemaProperties = (workload) => Object.keys(workload.params_schema?.properties || {});

/** { param: [{ value, label }] } for the CHOICE_SOURCES params the given workloads use. */
function useChoices(workloads) {
    const [choices, setChoices] = useState({});
    useEffect(() => {
        const used = new Set((workloads || []).flatMap(schemaProperties));
        Object.entries(CHOICE_SOURCES)
            .filter(([param]) => used.has(param))
            .forEach(([param, { service, label, usable = () => true }]) =>
                service
                    .list({ page: 1, limit: MAX_PAGE_LIMIT })
                    .then((page) =>
                        page.items.filter(usable).map((item) => ({ value: String(item.id), label: label(item) })),
                    )
                    .catch(() => [])
                    .then((options) => setChoices((current) => ({ ...current, [param]: options }))),
            );
    }, [workloads]);
    return choices;
}

const asInputs = (params = {}) => Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)]));

/**
 * Optional next step: a workload that can follow `workload` (its chains_from), with the params it
 * takes from this job's result left out of its form. step() is the pipeline step, or null.
 */
function useNextStep(workloads, workload) {
    const followers = pipelines.followers(workloads, workload.name);
    const [name, setName] = useState('');
    const schemaOf = (followerName) => {
        const follower = followers.find((item) => item.workload.name === followerName);
        return follower ? omitProperties(follower.workload.params_schema, follower.bound) : null;
    };
    const schema = schemaOf(name);
    const form = useForm({}, (values) => (schema ? validateSchemaValues(schema, values) : {}));

    const choose = (next) => {
        setName(next);
        form.reset(next ? initialSchemaValues(schemaOf(next)) : {});
    };
    return {
        followers,
        name,
        choose,
        schema,
        isValid: form.isValid,
        // its own field ids, so a param both workloads have does not clash
        field: (param) => ({ ...form.field(param), name: `next-${param}` }),
        step: () => (schema ? { workload_type: name, params: schemaParams(schema, form.values) } : null),
    };
}

/**
 * Parameters of one workload, generated from its params_schema; `initialParams` prefill it.
 * With a next step chosen it is submitted as a pipeline (this job, then the next one).
 */
function WorkloadParamsForm({ workloads, workload, choices, initialParams, onSubmitted }) {
    const schema = workload.params_schema;
    const initial = { ...initialSchemaValues(schema), ...asInputs(initialParams), [PRIORITY_FIELD]: '0' };
    const form = useForm(initial, (values) => {
        const errors = validateSchemaValues(schema, values);
        const priority = Number(values[PRIORITY_FIELD]);
        if (!Number.isInteger(priority) || priority < -100 || priority > 100) errors[PRIORITY_FIELD] = 'Whole number from -100 to 100';
        return errors;
    });
    const next = useNextStep(workloads, workload);
    // One key per form: a retried submission (e.g. after a dropped connection) cannot create a second job.
    const idempotencyKey = useRef(uuid());

    const submit = async () => {
        const first = { workload_type: workload.name, params: schemaParams(schema, form.values) };
        const priority = Number(form.values[PRIORITY_FIELD]);
        const nextStep = next.step();
        if (!nextStep) {
            onSubmitted(await jobs.submit({ ...first, priority }, idempotencyKey.current));
            return;
        }
        const pipeline = await pipelines.submit({ steps: [first, nextStep], priority }, idempotencyKey.current);
        onSubmitted(pipeline.steps[0].job);
    };

    return (
        <Form
            title={`NEW JOB: ${workload.name}`}
            onSubmit={submit}
            submitLabel={next.schema ? 'SUBMIT PIPELINE' : 'SUBMIT JOB'}
            disabled={!form.isValid || !next.isValid}
        >
            {workload.description && <div className="field-help">{workload.description}</div>}
            <SchemaFields schema={schema} field={form.field} choices={choices} />
            <Field {...form.field(PRIORITY_FIELD)} label="PRIORITY" type="number" min={-100} max={100} step={1} help="Higher runs first (-100..100)." />
            {next.followers.length > 0 && (
                <Field
                    name="next-step"
                    label="THEN RUN"
                    type="select"
                    value={next.name}
                    onChange={next.choose}
                    help="Starts when this job has succeeded, on its result."
                    options={[
                        { value: '', label: '(nothing)' },
                        ...next.followers.map(({ workload: follower }) => ({ value: follower.name, label: follower.name })),
                    ]}
                />
            )}
            {next.schema && <SchemaFields schema={next.schema} field={next.field} choices={choices} />}
        </Form>
    );
}

/**
 * Pick a workload (GET /workloads), then fill its parameters. Parameters naming the user's
 * objects (CHOICE_SOURCES) are selects. `initial` = { workload, params } opens a prefilled form,
 * e.g. "encode this render".
 */
export function JobForm({ onSubmitted, initial = {} }) {
    const [workloads, setWorkloads] = useState(null);
    const [error, setError] = useState(null);
    const [selected, setSelected] = useState(initial.workload || '');
    const choices = useChoices(workloads);

    useEffect(() => {
        jobs.workloads()
            .then((list) => {
                setWorkloads(list);
                if (list.length === 1) setSelected(list[0].name);
            })
            .catch((err) => setError(errorText(err)));
    }, []);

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
            {workload && (
                <WorkloadParamsForm
                    key={workload.name}
                    workloads={workloads}
                    workload={workload}
                    choices={choices}
                    initialParams={workload.name === initial.workload ? initial.params : undefined}
                    onSubmitted={onSubmitted}
                />
            )}
        </>
    );
}

export default JobForm;
