import React from 'react';
import { useDispatch } from 'react-redux';
import { Link, navigate } from 'gatsby';
import { login } from '../../../redux/authSlice';
import { DASHBOARD_PATH, REGISTER_PAGE } from '../../../routes';
import { rules, validator } from '../../../utils/validation';
import { Field } from '../Field';
import { Form, useForm } from '../Form';

const validate = validator({ username: [rules.required], password: [rules.required] });

const UserLogin = () => {
    const dispatch = useDispatch();
    const form = useForm({ username: '', password: '' }, validate);

    const submit = async () => {
        await dispatch(login(form.values)).unwrap();
        navigate(DASHBOARD_PATH);
    };

    return (
        <Form title="SIGN IN" onSubmit={submit} submitLabel="LOG IN" disabled={!form.isValid}>
            <Field {...form.field('username')} label="LOGIN" autoComplete="username" />
            <Field {...form.field('password')} label="PASSWORD" type="password" autoComplete="current-password" />
            <p className="form-link">
                No account? <Link to={REGISTER_PAGE}>Sign up</Link>
            </p>
        </Form>
    );
};

export default UserLogin;
