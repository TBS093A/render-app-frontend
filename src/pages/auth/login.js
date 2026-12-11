import React from 'react';
import UserLoginForm from '../../components/forms/user_auth/userLogin';
import { AuthLayout } from '../../components/PublicLayout';

const LoginPage = () => (
    <AuthLayout>
        <UserLoginForm />
    </AuthLayout>
);

export const Head = () => <title>Sign in · XGPU</title>;

export default LoginPage;
