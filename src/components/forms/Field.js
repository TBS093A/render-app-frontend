import React, { useState } from 'react';

const ErrorPopup = ({ id, error }) =>
    error ? (
        <div className="popup" id={id} role="alert">
            <div className="popup-content">{error}</div>
        </div>
    ) : null;

function PasswordInput({ inputProps }) {
    const [hidden, setHidden] = useState(true);
    return (
        <div className="horizontal-container-input">
            <input {...inputProps} type={hidden ? 'password' : 'text'} />
            <button
                type="button"
                className="password-toggle"
                onClick={() => setHidden(!hidden)}
                aria-label={hidden ? 'Show password' : 'Hide password'}
                aria-pressed={!hidden}
            >
                <i className={`fas ${hidden ? 'fa-eye' : 'fa-eye-slash'}`} aria-hidden="true" />
            </button>
        </div>
    );
}

/**
 * One controlled form field: label, control, help and the validation message, wired for screen
 * readers (aria-invalid / aria-describedby).
 * type: text | email | password | number | select | checkbox | textarea
 * options (select): [{ value, label }]
 */
export function Field({ label, name, type = 'text', value, onChange, error, options = [], help, ...rest }) {
    const id = `field-${name}`;
    const invalid = Boolean(error);
    const helpId = help ? `${id}-help` : undefined;
    const errorId = invalid ? `${id}-error` : undefined;
    const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined;

    if (type === 'checkbox') {
        return (
            <div className="form-field form-field-checkbox">
                <label htmlFor={id}>
                    <input
                        id={id}
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => onChange(e.target.checked)}
                        aria-describedby={describedBy}
                    />
                    {label}
                </label>
                {help && (
                    <div className="field-help" id={helpId}>
                        {help}
                    </div>
                )}
            </div>
        );
    }

    const inputProps = {
        id,
        name,
        className: invalid ? 'input-incorrect' : '',
        value: value ?? '',
        onChange: (event) => onChange(event.target.value),
        'aria-invalid': invalid || undefined,
        'aria-describedby': describedBy,
        ...rest,
    };

    let control;
    if (type === 'password') control = <PasswordInput inputProps={inputProps} />;
    else if (type === 'select')
        control = (
            <select {...inputProps}>
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        );
    else if (type === 'textarea') control = <textarea rows={4} {...inputProps} />;
    else control = <input type={type} autoComplete="off" {...inputProps} />;

    return (
        <div className="form-field">
            <label htmlFor={id}>{label}</label>
            {control}
            {help && (
                <div className="field-help" id={helpId}>
                    {help}
                </div>
            )}
            <ErrorPopup id={errorId} error={error} />
        </div>
    );
}

export default Field;
