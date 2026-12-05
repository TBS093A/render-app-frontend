import React, { useRef } from 'react';
import { DURATION_METRIC, MAX_SWEEP_TRIALS, sweeps } from '../../../../services';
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
import { Message } from '../../../ui';
import { WorkloadPicker, useChoices, useWorkloads } from '../jobs/workloads';

// Form values of the sweep itself, apart from the workload's params.
const NAME = '__name';
const GRID = '__grid';
const METRIC = '__metric';
const GOAL = '__goal';
const PARALLEL = '__max_parallel';

/** The grid typed as JSON: { param: [values] }, or an error message. */
function parseGrid(text, schema) {
    let grid;
    try {
        grid = JSON.parse(text);
    } catch (error) {
        return { error: 'Enter valid JSON, e.g. {"learning_rate": [0.0001, 0.0002]}' };
    }
    if (!grid || typeof grid !== 'object' || Array.isArray(grid) || !Object.keys(grid).length) {
        return { error: 'An object of params, each with a list of values' };
    }
    const known = Object.keys(schema?.properties || {});
    const unknown = Object.keys(grid).filter((param) => !known.includes(param));
    if (unknown.length) return { error: `Not a param of this workload: ${unknown.join(', ')}` };
    const empty = Object.keys(grid).filter((param) => !Array.isArray(grid[param]) || !grid[param].length);
    if (empty.length) return { error: `Give a non-empty list of values for: ${empty.join(', ')}` };
    const size = sweeps.gridSize(grid);
    if (size > MAX_SWEEP_TRIALS) return { error: `${size} trials; a sweep has at most ${MAX_SWEEP_TRIALS}` };
    return { grid };
}

/** The workload's form without the swept params (each trial sets those), the grid and the objective. */
function SweepParamsForm({ workload, choices, onSubmitted }) {
    const schema = workload.params_schema;
    const form = useForm(
        { ...initialSchemaValues(schema), [NAME]: '', [GRID]: '', [METRIC]: '', [GOAL]: 'min', [PARALLEL]: '4' },
        (values) => {
            const { grid, error } = parseGrid(values[GRID], schema);
            const errors = validateSchemaValues(omitProperties(schema, Object.keys(grid || {})), values);
            if (error) errors[GRID] = error;
            const parallel = Number(values[PARALLEL]);
            if (!Number.isInteger(parallel) || parallel < 1 || parallel > 50) errors[PARALLEL] = 'Whole number from 1 to 50';
            return errors;
        },
    );
    const { grid } = parseGrid(form.values[GRID], schema);
    const shared = omitProperties(schema, Object.keys(grid || {}));
    // One key per form: a retried submission cannot start a second sweep.
    const idempotencyKey = useRef(uuid());

    const submit = async () => {
        const metric = form.values[METRIC].trim();
        const sweep = await sweeps.submit(
            {
                name: form.values[NAME].trim() || undefined,
                workload_type: workload.name,
                params: schemaParams(shared, form.values),
                grid,
                objective: metric ? { metric, goal: form.values[GOAL] } : undefined,
                max_parallel: Number(form.values[PARALLEL]),
            },
            idempotencyKey.current,
        );
        onSubmitted(sweep);
    };

    return (
        <Form
            title={`NEW SWEEP: ${workload.name}`}
            onSubmit={submit}
            submitLabel={grid ? `START ${sweeps.gridSize(grid)} TRIALS` : 'START SWEEP'}
            disabled={!form.isValid}
        >
            <Field {...form.field(NAME)} label="NAME" />
            <Field
                {...form.field(GRID)}
                label="SWEEP OVER *"
                type="textarea"
                help='Values per param as JSON, e.g. {"learning_rate": [0.0001, 0.0002], "lora_r": [8, 16]}: every combination is a trial.'
            />
            <Field
                {...form.field(METRIC)}
                label="OBJECTIVE METRIC"
                help={`A key of the job result (dotted when nested, e.g. metrics.eval_loss) or ${DURATION_METRIC}; empty: no best trial.`}
            />
            <Field
                {...form.field(GOAL)}
                label="GOAL"
                type="select"
                options={[
                    { value: 'min', label: 'minimise' },
                    { value: 'max', label: 'maximise' },
                ]}
            />
            <Field {...form.field(PARALLEL)} label="TRIALS AT ONCE" type="number" min={1} max={50} step={1} />
            {workload.description && <div className="field-help">{workload.description}</div>}
            <SchemaFields schema={shared} field={form.field} choices={choices} />
        </Form>
    );
}

/** Pick a workload, then the params every trial shares and the grid of the ones that vary. */
export function SweepForm({ onSubmitted }) {
    const { workloads, error, selected, select, workload } = useWorkloads();
    const choices = useChoices(workloads);

    if (error) return <Message>{error}</Message>;
    if (!workloads) return <p>Loading workloads...</p>;
    if (!workloads.length) return <Message>The backend has no workloads registered.</Message>;
    return (
        <>
            <WorkloadPicker workloads={workloads} selected={selected} select={select} />
            {workload && <SweepParamsForm key={workload.name} workload={workload} choices={choices} onSubmitted={onSubmitted} />}
        </>
    );
}

export default SweepForm;
