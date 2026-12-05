import React, { useCallback, useState } from 'react';
import { errorText } from '../ui';

/**
 * Controlled form state with validation. `validate(values)` returns { field: message }; errors of
 * a field are shown once the user has touched it.
 */
export function useForm(initialValues, validate = () => ({})) {
    const [values, setValues] = useState(initialValues);
    const [touched, setTouched] = useState({});
    const errors = validate(values);

    const setValue = useCallback((name, value) => {
        setValues((current) => ({ ...current, [name]: value }));
        setTouched((current) => ({ ...current, [name]: true }));
    }, []);

    /** Props for <Field>: name, value, onChange, error. */
    const field = (name) => ({
        name,
        value: values[name],
        onChange: (value) => setValue(name, value),
        error: touched[name] ? errors[name] : null,
    });

    const reset = (next = initialValues) => {
        setValues(next);
        setTouched({});
    };

    return { values, setValues, setValue, errors, isValid: Object.keys(errors).length === 0, field, reset };
}

/**
 * <form> in the existing style with a submit button and success / error messages.
 * `onSubmit` may return a success message; a thrown error is shown below the form.
 */
export function Form({ title, onSubmit, submitLabel = 'SAVE', disabled = false, children, className = '' }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [info, setInfo] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (disabled || busy) return;
        setBusy(true);
        setError(null);
        setInfo(null);
        try {
            const message = await onSubmit();
            if (typeof message === 'string') setInfo(message);
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    };

    const blocked = disabled || busy;
    return (
        <div className={`form-container ${className}`}>
            <form onSubmit={handleSubmit} className="form">
                {title && <h2>{title}</h2>}
                {children}
                <button type="submit" disabled={blocked} className={blocked ? 'button-disabled' : ''}>
                    {busy ? 'PLEASE WAIT...' : submitLabel}
                </button>
            </form>
            {(info || error) && (
                <div className="form_info">
                    {info && <div className="success-message">{info}</div>}
                    {error && <div className="error-message">{error}</div>}
                </div>
            )}
        </div>
    );
}

export default Form;
