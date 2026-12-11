// Client-side form rules, each defined once. A rule returns an error message or null.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG = /^[a-z0-9][a-z0-9._-]*$/;
const STRONG_PASSWORD =/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,64}$/;

export const rules = {
    required: (value) => (value === '' || value == null ? 'This field is required' : null),
    email: (value) => (value && !EMAIL.test(value) ? 'Enter a valid e-mail address' : null),
    strongPassword: (value) =>
        value && !STRONG_PASSWORD.test(value)
            ? 'At least 8 characters with a lower case letter, an upper case letter, a digit and a special character'
            : null,
    sameAs: (otherField, label) => (value, values) => (value !== values[otherField] ? `Must match ${label}` : null),
    equals: (expected) => (value) => (value !== expected ? `Type ${expected} to confirm` : null),
    /** Slugs of organizations, projects, pools, service accounts. */
    slug: (value) => (value && !SLUG.test(value) ? 'Lower-case letters, digits and . _ - (starting with a letter or digit)' : null),
    integer: (value) => (value !== '' && value != null && !Number.isInteger(Number(value)) ? 'A whole number' : null),
    min: (minimum) => (value) => (value !== '' && value != null && Number(value) < minimum ? `At least ${minimum}` : null),
    json: (value) => {
        if (!value || !value.trim()) return null;
        try {
            JSON.parse(value);
            return null;
        } catch (error) {
            return `Not valid JSON: ${error.message}`;
        }
    },
};

/** { field: [rule, ...] } -> validate(values) -> { field: firstError } */
export const validator = (schema) => (values) =>
    Object.fromEntries(
        Object.entries(schema)
            .map(([field, fieldRules]) => [field, fieldRules.map((rule) => rule(values[field], values)).find(Boolean)])
            .filter(([, error]) => error),
    );
