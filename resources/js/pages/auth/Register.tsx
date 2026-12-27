import { Form, Head } from '@inertiajs/react';

import { PasswordField, SubmitButton, TextField } from '@/components/form-field';
import { TextLink } from '@/components/text-link';
import { FieldGroup } from '@/components/ui/field';
import AuthLayout from '@/layouts/AuthLayout';

export default function Register() {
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

            <Form action="/register" method="post" resetOnError={['password', 'password_confirmation']}>
                <FieldGroup>
                    <TextField
                        name="name"
                        label="Name"
                        placeholder="Full name"
                        autoComplete="name"
                        autoFocus
                        required
                    />

                    <TextField
                        name="email"
                        type="email"
                        label="Email address"
                        placeholder="email@example.com"
                        autoComplete="email"
                        required
                    />

                    <PasswordField
                        name="password"
                        label="Password"
                        placeholder="Password"
                        autoComplete="new-password"
                        required
                    />

                    <PasswordField
                        name="password_confirmation"
                        label="Confirm password"
                        placeholder="Confirm password"
                        autoComplete="new-password"
                        required
                    />

                    <SubmitButton>Create account</SubmitButton>
                </FieldGroup>
            </Form>
        </AuthLayout>
    );
}
