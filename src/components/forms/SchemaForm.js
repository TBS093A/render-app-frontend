// Form fields generated from a JSON Schema (pydantic's model_json_schema of a workload's params):
// enums -> select, booleans -> checkbox, integers / numbers -> number input, lists of strings ->
// textarea with one value per line, other objects and arrays -> JSON textarea, everything else ->
// text. Nothing here knows any particular workload.
import React from 'react';
import { Field } from './Field';

const refName = (ref) => ref.split('/').pop();

/** "frame_start" -> "Frame Start", the way pydantic titles plain fields. */
const humanize = (name) => name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Inline $ref / single allOf and unwrap Optional[...] (anyOf with a null branch). */
function resolve(property, defs) {
    const { $ref, allOf, anyOf, ...own } = property;
    if ($ref) return { ...resolve(defs[refName($ref)] || {}, defs), ...own };
    if (allOf?.length === 1) return { ...resolve(allOf[0], defs), ...own };
    if (anyOf) {
        const branches = anyOf.filter((branch) => branch.type !== 'null');
        const nullable = branches.length < anyOf.length;
        if (branches.length === 1) return { ...resolve(branches[0], defs), ...own, nullable };
        return { ...own, nullable };
    }
    return property;
}

function kindOf(property) {
    if (property.enum) return 'select';
    if (property.type === 'boolean') return 'checkbox';
    if (property.type === 'integer' || property.type === 'number') return 'number';
    if (property.type === 'array' && property.items?.type === 'string' && !property.items.enum) return 'lines';
    if (property.type === 'object' || property.type === 'array') return 'json';
    return 'text';
}

/** [{ name, label, kind, required, ... }] in schema order. */
export function schemaFields(schema) {
    const defs = schema?.$defs || schema?.definitions || {};
    const required = new Set(schema?.required || []);
    return Object.entries(schema?.properties || {}).map(([name, raw]) => {
        const property = resolve(raw, defs);
        return {
            name,
            // a $ref field takes its title from the referenced type ("RenderEngine"): prefer the field's own
            label: raw.title || humanize(name),
            description: property.description,
            kind: kindOf(property),
            integer: property.type === 'integer',
            required: required.has(name),
            enum: property.enum,
            min: property.minimum ?? property.exclusiveMinimum,
            max: property.maximum ?? property.exclusiveMaximum,
            minItems: property.minItems,
            maxItems: property.maxItems,
            default: property.default,
        };
    });
}

/** Non-empty lines of a textarea, trimmed. */
const lines = (value) =>
    String(value)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

const toInput = (field, value) => {
    if (value === null || value === undefined) return field.kind === 'checkbox' ? false : '';
    if (field.kind === 'json') return JSON.stringify(value, null, 2);
    if (field.kind === 'lines') return value.join('\n');
    return value;
};

/** The schema without some properties (e.g. params another step fills in). */
export function omitProperties(schema, names) {
    const left = Object.entries(schema?.properties || {}).filter(([name]) => !names.includes(name));
    return {
        ...schema,
        properties: Object.fromEntries(left),
        required: (schema?.required || []).filter((name) => !names.includes(name)),
    };
}

/** Form values (strings for inputs) filled with the schema defaults. */
export const initialSchemaValues = (schema) =>
    Object.fromEntries(schemaFields(schema).map((field) => [field.name, toInput(field, field.default)]));

/** Form values -> params object; empty optional fields are left out so the backend applies defaults. */
export function schemaParams(schema, values) {
    const params = {};
    schemaFields(schema).forEach((field) => {
        const value = values[field.name];
        if (field.kind === 'checkbox') {
            params[field.name] = Boolean(value);
            return;
        }
        if (value === '' || value === undefined) return;
        if (field.kind === 'number') params[field.name] = Number(value);
        else if (field.kind === 'json') params[field.name] = JSON.parse(value);
        else if (field.kind === 'lines') params[field.name] = lines(value);
        else params[field.name] = value;
    });
    return params;
}

/** Client-side checks the schema states (required, number ranges, JSON syntax). */
export function validateSchemaValues(schema, values) {
    const errors = {};
    schemaFields(schema).forEach((field) => {
        const value = values[field.name];
        if (field.kind === 'checkbox') return;
        if (value === '' || value === undefined) {
            if (field.required) errors[field.name] = 'This field is required';
            return;
        }
        if (field.kind === 'number') {
            const number = Number(value);
            if (!Number.isFinite(number) || (field.integer && !Number.isInteger(number))) {
                errors[field.name] = field.integer ? 'Enter a whole number' : 'Enter a number';
            } else if (field.min !== undefined && number < field.min) errors[field.name] = `Minimum ${field.min}`;
            else if (field.max !== undefined && number > field.max) errors[field.name] = `Maximum ${field.max}`;
        }
        if (field.kind === 'json') {
            try {
                JSON.parse(value);
            } catch (error) {
                errors[field.name] = 'Enter valid JSON';
            }
        }
        if (field.kind === 'lines') {
            const count = lines(value).length;
            if (field.minItems !== undefined && count < field.minItems) errors[field.name] = `At least ${field.minItems} line(s)`;
            else if (field.maxItems !== undefined && count > field.maxItems) errors[field.name] = `At most ${field.maxItems} lines`;
        }
    });
    return errors;
}

/**
 * Inputs for every schema property. `choices` optionally turns a property into a select of
 * existing objects (e.g. { model_id: [{ value, label }] }) - a UI hint, the schema stays the source.
 */
export function SchemaFields({ schema, field, choices = {} }) {
    return schemaFields(schema).map((spec) => {
        const props = field(spec.name);
        const label = spec.required ? `${spec.label} *` : spec.label;
        const help = spec.description;
        const options = choices[spec.name] || (spec.enum && spec.enum.map((value) => ({ value, label: String(value) })));

        if (options) {
            const blank = spec.required && !spec.default ? [{ value: '', label: '-- choose --' }] : [];
            const none = !spec.required ? [{ value: '', label: '(default)' }] : [];
            return (
                <Field key={spec.name} {...props} label={label} help={help} type="select" options={[...blank, ...none, ...options]} />
            );
        }
        if (spec.kind === 'number') {
            return (
                <Field
                    key={spec.name}
                    {...props}
                    label={label}
                    help={help}
                    type="number"
                    min={spec.min}
                    max={spec.max}
                    step={spec.integer ? 1 : 'any'}
                />
            );
        }
        if (spec.kind === 'json') return <Field key={spec.name} {...props} label={label} help={help} type="textarea" />;
        if (spec.kind === 'lines') {
            const perLine = help ? `${help} (one per line)` : 'One per line';
            return <Field key={spec.name} {...props} label={label} help={perLine} type="textarea" />;
        }
        return <Field key={spec.name} {...props} label={label} help={help} type={spec.kind} />;
    });
}
