import React from 'react';
import UserRegisterForm from '../../components/forms/user_auth/userRegister';
import { AuthLayout } from '../../components/PublicLayout';

const RegisterPage = () => (
    <AuthLayout>
        <UserRegisterForm />
    </AuthLayout>
);

export const Head = () => <title>Sign up · XGPU</title>;

export default RegisterPage;
