// Where a job runs: the personal scope or one of the user's projects, and the project secrets it
// may read (secret_refs: names, resolved by the agent for this job only).
import React, { useState } from 'react';
import { secrets } from '../../../../services';
import { useAsync } from '../../../../hooks/useAsync';
import { Field } from '../../../forms/Field';
import { useProjectOptions } from '../../projectOptions';

/** State of the project/secret choice: { projectId, secretRefs, toggleSecret, setProjectId, body() }. */
export function useProjectScope() {
    const [projectId, setProject] = useState('');
    const [secretRefs, setSecretRefs] = useState([]);
    return {
        projectId,
        secretRefs,
        setProjectId: (id) => {
            setProject(id);
            setSecretRefs([]); // secrets belong to one project
        },
        toggleSecret: (name, on) =>
            setSecretRefs((current) => (on ? [...current, name] : current.filter((item) => item !== name))),
        /** Fields of the job body: nothing for the personal scope. */
        body: () => (projectId ? { project_id: Number(projectId), secret_refs: secretRefs } : {}),
    };
}

function SecretChoices({ scope }) {
    const state = useAsync(() => secrets.list(scope.projectId), [scope.projectId]);
    const active = (state.data || []).filter((secret) => !secret.revoked_at);
    if (state.loading) return <div className="field-help">Loading secrets…</div>;
    if (state.error) return <div className="field-help">Secrets cannot be listed (needs secrets:read in this project).</div>;
    if (!active.length) return <div className="field-help">This project has no secrets.</div>;
    return (
        <fieldset className="scope-grid">
            <legend>SECRETS THE JOB MAY READ</legend>
            {active.map((secret) => (
                <Field
                    key={secret.id}
                    name={`secret-${secret.name}`}
                    type="checkbox"
                    label={secret.name}
                    value={scope.secretRefs.includes(secret.name)}
                    onChange={(on) => scope.toggleSecret(secret.name, on)}
                />
            ))}
        </fieldset>
    );
}

/** `pipeline`: pipelines have no project yet, so the choice is shown disabled. */
export function ProjectScopeFields({ scope, pipeline = false }) {
    const { options, loading } = useProjectOptions();
    if (!loading && !options.length) return null; // no projects: everything is personal anyway
    return (
        <>
            <Field
                name="project"
                label="PROJECT"
                type="select"
                value={pipeline ? '' : scope.projectId}
                onChange={scope.setProjectId}
                disabled={pipeline}
                options={[{ value: '', label: 'Personal (no project)' }].concat(options)}
                help={
                    pipeline
                        ? 'Pipelines run in your personal scope.'
                        : 'Counts against the project quotas and budget; members can see the job.'
                }
            />
            {scope.projectId && !pipeline && <SecretChoices scope={scope} />}
        </>
    );
}
