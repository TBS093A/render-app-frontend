import React, { useState } from 'react';

import passwordVisibleImg from '../../images/password-visible.png';
import passwordHiddenImg from '../../images/password-hidden.png';

const ErrorPopup = ({ error }) =>
    error ? (
        <div className="popup">
            <div className="popup-content">{error}</div>
        </div>
    ) : null;

function PasswordInput({ inputProps, invalid }) {
    const [hidden, setHidden] = useState(true);
    return (
        <div className="horizontal-container-input">
            <input {...inputProps} type={hidden ? 'password' : 'text'} />
            <img
                src={hidden ? passwordHiddenImg : passwordVisibleImg}
                className={invalid ? 'input-visible-incorrect' : ''}
                onClick={() => setHidden(!hidden)}
                alt={hidden ? 'Show password' : 'Hide password'}
            />
        </div>
    );
}

/**
 * One controlled form field in the existing form style.
 * type: text | email | password | number | select | checkbox | textarea
 * options (select): [{ value, label }]
 */
export function Field({ label, name, type = 'text', value, onChange, error, options = [], help, ...rest }) {
    const id = `field-${name}`;
    const invalid = Boolean(error);
    const className = invalid ? 'input-incorrect' : '';

    if (type === 'checkbox') {
        return (
            <div className="form-field form-field-checkbox">
                <label htmlFor={id}>
                    <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
                    {label}
                </label>
                {help && <div className="field-help">{help}</div>}
            </div>
        );
    }

    const inputProps = {
        id,
        name,
        className,
        value: value ?? '',
        onChange: (event) => onChange(event.target.value),
        ...rest,
    };

    let control;
    if (type === 'password') control = <PasswordInput inputProps={inputProps} invalid={invalid} />;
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
            {help && <div className="field-help">{help}</div>}
            <ErrorPopup error={error} />
        </div>
    );
}

export default Field;
