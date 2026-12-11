// Values in a plugin page's props: dot paths into operation output and "{{...}}" placeholders.
// Placeholders are plain substitutions from a fixed context ({ row, project_id }), never expressions.

const PLACEHOLDER = /\{\{\s*([a-z_][a-z0-9_.]*)\s*\}\}/gi;
const WHOLE = /^\{\{\s*([a-z_][a-z0-9_.]*)\s*\}\}$/i;

/** getPath({ a: { b: [1, 2] } }, 'a.b.length') -> 2; '' -> the value itself. */
export function getPath(value, path) {
    if (!path) return value;
    return String(path)
        .split('.')
        .reduce((current, key) => {
            if (current == null) return undefined;
            if (key === 'length' && (Array.isArray(current) || typeof current === 'string')) return current.length;
            return Object.prototype.hasOwnProperty.call(Object(current), key) ? current[key] : undefined;
        }, value);
}

/**
 * Fill the placeholders of `template` (any JSON value) from `context`. A string that is one
 * placeholder keeps the value's type ("{{row.id}}" -> 42); keys whose value is undefined are dropped.
 */
export function fillTemplate(template, context) {
    if (typeof template === 'string') {
        const whole = WHOLE.exec(template);
        if (whole) return getPath(context, whole[1]);
        return template.replace(PLACEHOLDER, (_, path) => {
            const value = getPath(context, path);
            return value == null ? '' : String(value);
        });
    }
    if (Array.isArray(template)) return template.map((item) => fillTemplate(item, context));
    if (template && typeof template === 'object') {
        return Object.fromEntries(
            Object.entries(template)
                .map(([key, value]) => [key, fillTemplate(value, context)])
                .filter(([, value]) => value !== undefined),
        );
    }
    return template;
}

/** Does anything in `value` (a page layout, a node's props) use the {{project_id}} placeholder? */
export const usesProject = (value) => /\{\{\s*project_id\s*\}\}/.test(JSON.stringify(value || {}));
