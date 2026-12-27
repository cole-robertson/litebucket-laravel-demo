import { Form, Head, Link, usePage } from '@inertiajs/react';
import { CircleCheckIcon } from 'lucide-react';

import { PasswordField, SubmitButton, TextField } from '@/components/form-field';
import { TextLink } from '@/components/text-link';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import AuthLayout from '@/layouts/AuthLayout';

export default function Login() {
    const { status } = usePage().props;

    return (
        <AuthLayout
            title="Log in to your account"
            description="Enter your email and password below to log in"
            footer={
                <>
                    Don't have an account? <TextLink href="/register">Sign up</TextLink>
                </>
            }
        >
            <Head title="Log in" />

            {status && (
                <Alert className="mb-6">
                    <CircleCheckIcon />
                    <AlertTitle>{status}</AlertTitle>
                </Alert>
            )}

            <Form action="/login" method="post" resetOnError={['password']}>
                <FieldGroup>
                    <TextField
                        name="email"
                        type="email"
                        label="Email address"
                        placeholder="email@example.com"
                        autoComplete="email"
                        autoFocus
                        required
                    />

                    <PasswordField
                        name="password"
                        label="Password"
                        placeholder="Password"
                        autoComplete="current-password"
                        required
                        aside={
                            <Link
                                href="/forgot-password"
                                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                            >
                                Forgot password?
                            </Link>
                        }
                    />

                    <Field orientation="horizontal">
                        <Checkbox id="remember" name="remember" />
                        <FieldLabel htmlFor="remember">Remember me</FieldLabel>
                    </Field>

                    <SubmitButton>Log in</SubmitButton>
                </FieldGroup>
            </Form>
        </AuthLayout>
    );
}
