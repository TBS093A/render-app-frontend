import React from 'react';
import { useDispatch } from 'react-redux';
import { Link, navigate } from 'gatsby';
import { register } from '../../../redux/authSlice';
import { DASHBOARD_PATH, LOGIN_PAGE } from '../../../routes';
import { rules, validator } from '../../../utils/validation';
import { Field } from '../Field';
import { Form, useForm } from '../Form';

const validate = validator({
    login: [rules.required],
    email: [rules.required, rules.email],
    password: [rules.required, rules.strongPassword],
    confirm: [rules.sameAs('password', 'the password')],
});

/** Creates the account, signs in and opens the dashboard. */
const UserRegister = () => {
    const dispatch = useDispatch();
    const form = useForm({ login: '', email: '', password: '', confirm: '' }, validate);

    const submit = async () => {
        const { login, email, password } = form.values;
        await dispatch(register({ login: login.trim(), email: email.trim(), password })).unwrap();
        navigate(DASHBOARD_PATH);
    };

    return (
        <Form title="SIGN UP" onSubmit={submit} submitLabel="CREATE ACCOUNT" disabled={!form.isValid}>
            <Field {...form.field('login')} label="LOGIN" autoComplete="username" />
            <Field {...form.field('email')} label="E-MAIL" type="email" autoComplete="email" />
            <Field {...form.field('password')} label="PASSWORD" type="password" autoComplete="new-password" />
            <Field {...form.field('confirm')} label="CONFIRM PASSWORD" type="password" autoComplete="new-password" />
            <p className="form-link">
                Have an account? <Link to={LOGIN_PAGE}>Log in</Link>
            </p>
        </Form>
    );
};

export default UserRegister;
