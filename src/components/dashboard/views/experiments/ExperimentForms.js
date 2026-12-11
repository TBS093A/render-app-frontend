// Forms of the Experiments and Model registry views.
import React from 'react';
import { MODEL_FRAMEWORKS, MODEL_STAGES, experiments, modelRegistry } from '../../../../services';
import { rules, validator } from '../../../../utils/validation';
import { Field } from '../../../forms/Field';
import { Form, useForm } from '../../../forms/Form';
import { optionsOf } from '../../common';
import { useProjectOptions, withPlaceholder } from '../../projectOptions';

/** "a, b ,c" -> ['a', 'b', 'c'] */
export const splitList = (text) =>
    String(text || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

const jsonOrEmpty = (text) => (String(text || '').trim() ? JSON.parse(text) : {});

function ProjectField({ form }) {
    const projectOptions = useProjectOptions();
    const noProjects = !projectOptions.loading && !projectOptions.options.length;
    return (
        <Field
            {...form.field('project_id')}
            label="PROJECT"
            type="select"
            options={withPlaceholder(projectOptions)}
            help={noProjects ? 'Create a project first (Organization → Projects).' : undefined}
        />
    );
}

export function ExperimentForm({ onCreated }) {
    const form = useForm(
        { project_id: '', name: '', description: '', tags: '' },
        validator({ project_id: [rules.required], name: [rules.required] }),
    );
    const { values } = form;
    const create = async () =>
        onCreated(
            await experiments.create({
                project_id: Number(values.project_id),
                name: values.name.trim(),
                description: values.description.trim() || null,
                tags: splitList(values.tags),
            }),
        );
    return (
        <Form title="NEW EXPERIMENT" onSubmit={create} submitLabel="CREATE EXPERIMENT" disabled={!form.isValid}>
            <ProjectField form={form} />
            <Field {...form.field('name')} label="NAME" placeholder="lora-rank-sweep" />
            <Field {...form.field('description')} label="DESCRIPTION" type="textarea" />
            <Field {...form.field('tags')} label="TAGS" placeholder="baseline, sdxl" help="Comma separated" />
        </Form>
    );
}

export function RunForm({ experimentId, onCreated }) {
    const form = useForm(
        { name: '', job_id: '', tags: '', notes: '', params: '{\n  "learning_rate": 0.0001\n}' },
        validator({ name: [rules.required], params: [rules.json] }),
    );
    const { values } = form;
    const create = async () =>
        onCreated(
            await experiments.addRun(experimentId, {
                name: values.name.trim(),
                job_id: values.job_id.trim() || null,
                tags: splitList(values.tags),
                notes: values.notes.trim() || null,
                params: jsonOrEmpty(values.params),
            }),
        );
    return (
        <Form title="NEW RUN" onSubmit={create} submitLabel="ADD RUN" disabled={!form.isValid}>
            <Field {...form.field('name')} label="NAME" placeholder="rank-16" />
            <Field {...form.field('job_id')} label="JOB ID" help="Optional: the job that trains this run" />
            <Field {...form.field('params')} label="PARAMS (JSON)" type="textarea" spellCheck={false} />
            <Field {...form.field('tags')} label="TAGS" help="Comma separated" />
            <Field {...form.field('notes')} label="NOTES" type="textarea" />
        </Form>
    );
}

/** Open something the API cannot list by its id; `load(id)` checks it and returns what to remember. */
export function OpenByIdForm({ label, placeholder, load }) {
    const form = useForm({ id: '' }, validator({ id: [rules.required] }));
    const open = async () => {
        await load(form.values.id.trim());
        form.reset();
    };
    return (
        <Form onSubmit={open} submitLabel="OPEN" disabled={!form.isValid} className="inline-form open-by-id">
            <Field {...form.field('id')} label={label} placeholder={placeholder} />
        </Form>
    );
}

export function FamilyForm({ onCreated }) {
    const form = useForm(
        { project_id: '', name: '', framework: MODEL_FRAMEWORKS[0], license: '', model_card: '' },
        validator({ project_id: [rules.required], name: [rules.required] }),
    );
    const { values } = form;
    const create = async () =>
        onCreated(
            await modelRegistry.createFamily({
                project_id: Number(values.project_id),
                name: values.name.trim(),
                framework: values.framework,
                license: values.license.trim() || null,
                model_card: values.model_card.trim() || null,
            }),
        );
    return (
        <Form title="NEW MODEL FAMILY" onSubmit={create} submitLabel="CREATE FAMILY" disabled={!form.isValid}>
            <ProjectField form={form} />
            <Field {...form.field('name')} label="NAME" placeholder="product-captioner" />
            <div className="form-row">
                <Field {...form.field('framework')} label="FRAMEWORK" type="select" options={optionsOf(MODEL_FRAMEWORKS)} />
                <Field {...form.field('license')} label="LICENSE" placeholder="apache-2.0" />
            </div>
            <Field {...form.field('model_card')} label="MODEL CARD" type="textarea" help="Markdown: intended use, data, limits" />
        </Form>
    );
}

const DIGEST = /^(sha256:)?[a-f0-9]{10,}$/i;

export function VersionForm({ familyId, onRegistered }) {
    const form = useForm(
        { artifact_uri: '', artifact_digest: '', source_run_id: '', base_version_id: '', aliases: '' },
        validator({
            artifact_uri: [rules.required],
            artifact_digest: [rules.required, (value) => (DIGEST.test(value.trim()) ? null : 'A hex digest, e.g. sha256:4f2a…')],
        }),
    );
    const { values } = form;
    const register = async () =>
        onRegistered(
            await modelRegistry.registerVersion(familyId, {
                artifact_uri: values.artifact_uri.trim(),
                artifact_digest: values.artifact_digest.trim(),
                source_run_id: values.source_run_id.trim() || null,
                base_version_id: values.base_version_id.trim() || null,
                aliases: splitList(values.aliases),
            }),
        );
    return (
        <Form title="REGISTER VERSION" onSubmit={register} submitLabel="REGISTER" disabled={!form.isValid}>
            <Field {...form.field('artifact_uri')} label="ARTIFACT URI" placeholder="s3://models/captioner/v3/" />
            <Field {...form.field('artifact_digest')} label="ARTIFACT DIGEST" placeholder="sha256:…" />
            <div className="form-row">
                <Field {...form.field('source_run_id')} label="SOURCE RUN" help="Experiment run that produced it" />
                <Field {...form.field('base_version_id')} label="BASE VERSION" help="Fine-tuned from" />
            </div>
            <Field {...form.field('aliases')} label="ALIASES" placeholder="candidate" help="Comma separated" />
        </Form>
    );
}

export function PromoteForm({ version, onPromoted }) {
    const form = useForm({ stage: version.stage === 'STAGING' ? 'PRODUCTION' : 'STAGING', alias: '', note: '' });
    const promote = async () =>
        onPromoted(
            await modelRegistry.promote(version.id, {
                stage: form.values.stage,
                alias: form.values.alias.trim() || null,
                note: form.values.note.trim() || null,
            }),
        );
    return (
        <Form title={`PROMOTE VERSION ${version.version}`} onSubmit={promote} submitLabel="PROMOTE">
            <Field {...form.field('stage')} label="STAGE" type="select" options={optionsOf(MODEL_STAGES)} />
            <Field {...form.field('alias')} label="ALIAS" placeholder="prod" help="Optional, added to the version" />
            <Field {...form.field('note')} label="NOTE" type="textarea" help="Why: kept in the promotion history" />
        </Form>
    );
}
