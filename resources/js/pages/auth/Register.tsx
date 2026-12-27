import { Head, useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';

import { PasswordField, SubmitButton, TextField } from '@/components/form-field';
import { TextLink } from '@/components/text-link';
import { FieldGroup } from '@/components/ui/field';
import AuthLayout from '@/layouts/AuthLayout';

export default function Register() {
    const form = useForm('post', '/register', {
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    function handleSubmit(e: FormEvent) {
        e.preventDefault();
        form.submit({
            onError: () => form.reset('password', 'password_confirmation'),
        });
    }

    return (
        <AuthLayout
            title="Create an account"
            description="Enter your details below to create your account"
            footer={
                <>
                    Already have an account? <TextLink href="/login">Log in</TextLink>
                </>
            }
        >
            <Head title="Register" />

            <form onSubmit={handleSubmit}>
                <FieldGroup>
                    <TextField
                        name="name"
                        label="Name"
                        placeholder="Full name"
                        autoComplete="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        onBlur={() => form.validate('name')}
                        error={form.errors.name}
                        autoFocus
                        required
                    />

                    <TextField
                        name="email"
                        type="email"
                        label="Email address"
                        placeholder="email@example.com"
                        autoComplete="email"
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                        onBlur={() => form.validate('email')}
                        error={form.errors.email}
                        required
                    />

                    <PasswordField
                        name="password"
                        label="Password"
                        placeholder="Password"
                        autoComplete="new-password"
                        value={form.data.password}
                        onChange={(e) => form.setData('password', e.target.value)}
                        onBlur={() => form.validate('password')}
                        error={form.errors.password}
                        required
                    />

                    <PasswordField
                        name="password_confirmation"
                        label="Confirm password"
                        placeholder="Confirm password"
                        autoComplete="new-password"
                        value={form.data.password_confirmation}
                        onChange={(e) => form.setData('password_confirmation', e.target.value)}
                        onBlur={() => form.validate('password')}
                        error={form.errors.password_confirmation}
                        required
                    />

                    <SubmitButton processing={form.processing}>Create account</SubmitButton>
                </FieldGroup>
            </form>
        </AuthLayout>
    );
}
