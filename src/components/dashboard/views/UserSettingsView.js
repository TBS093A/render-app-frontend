import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { navigate } from 'gatsby';
import { deleteMe, logout, selectCurrentUser, updateMe } from '../../../redux/authSlice';
import { LOGIN_PAGE } from '../../../routes';
import { rules, validator } from '../../../utils/validation';
import { Field } from '../../forms/Field';
import { Form, useForm } from '../../forms/Form';
import { DetailRows } from '../../ui';

const validateEmail = validator({ email: [rules.required, rules.email], old_password: [rules.required] });
const validatePassword = validator({
    old_password: [rules.required],
    new_password: [rules.required, rules.strongPassword],
    confirm: [rules.sameAs('new_password', 'the new password')],
});
const validateDelete = validator({ password: [rules.required], confirm: [rules.equals('DELETE')] });

function ChangeEmailForm({ user }) {
    const dispatch = useDispatch();
    const form = useForm({ email: user.email, old_password: '' }, validateEmail);
    const save = async () => {
        await dispatch(updateMe({ email: form.values.email.trim(), old_password: form.values.old_password })).unwrap();
        form.reset({ email: form.values.email.trim(), old_password: '' });
        return 'E-mail changed';
    };
    return (
        <Form onSubmit={save} submitLabel="CHANGE E-MAIL" disabled={!form.isValid}>
            <Field {...form.field('email')} label="E-MAIL" type="email" />
            <Field {...form.field('old_password')} label="CURRENT PASSWORD" type="password" />
        </Form>
    );
}

function ChangePasswordForm() {
    const dispatch = useDispatch();
    const empty = { old_password: '', new_password: '', confirm: '' };
    const form = useForm(empty, validatePassword);
    const save = async () => {
        const { old_password, new_password } = form.values;
        await dispatch(updateMe({ old_password, new_password })).unwrap();
        form.reset(empty);
        return 'Password changed';
    };
    return (
        <Form onSubmit={save} submitLabel="CHANGE PASSWORD" disabled={!form.isValid}>
            <Field {...form.field('old_password')} label="CURRENT PASSWORD" type="password" />
            <Field {...form.field('new_password')} label="NEW PASSWORD" type="password" />
            <Field {...form.field('confirm')} label="CONFIRM NEW PASSWORD" type="password" />
        </Form>
    );
}

function DeleteAccountForm() {
    const dispatch = useDispatch();
    const form = useForm({ password: '', confirm: '' }, validateDelete);
    const remove = async () => {
        await dispatch(deleteMe(form.values.password)).unwrap();
        navigate('/');
    };
    return (
        <Form onSubmit={remove} submitLabel="DELETE ACCOUNT" disabled={!form.isValid}>
            <Field {...form.field('password')} label="PASSWORD" type="password" />
            <Field {...form.field('confirm')} label="TYPE DELETE TO CONFIRM" placeholder="DELETE" />
        </Form>
    );
}

const UserSettingsDashboard = () => {
    const dispatch = useDispatch();
    const user = useSelector(selectCurrentUser);

    const logoutEverywhere = async () => {
        await dispatch(logout({ allDevices: true }));
        navigate(LOGIN_PAGE);
    };

    return (
        <div className="list-container user-settings">
            <div className="settings-header">
                <h2>User Settings</h2>
                <div className="settings-actions">
                    <button className="delete-button" onClick={logoutEverywhere}>
                        Log out on all devices
                    </button>
                </div>
            </div>
            <div className="settings-sections-container">
                <div className="settings-section">
                    <h3>Profile</h3>
                    <DetailRows
                        rows={[
                            ['ID', user.id],
                            ['Login', user.login],
                            ['E-mail', user.email],
                            ['Role', user.role],
                        ]}
                    />
                </div>
                <div className="settings-section">
                    <h3>Change e-mail</h3>
                    <ChangeEmailForm user={user} />
                </div>
                <div className="settings-section">
                    <h3>Change password</h3>
                    <ChangePasswordForm />
                </div>
                <div className="settings-section delete-section">
                    <h3>Delete account</h3>
                    <DeleteAccountForm />
                </div>
            </div>
        </div>
    );
};

export default UserSettingsDashboard;
