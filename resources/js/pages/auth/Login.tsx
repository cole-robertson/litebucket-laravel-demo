import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import { CircleCheckIcon, ShieldCheckIcon, UserIcon } from 'lucide-react';

import { PasswordField, SubmitButton, TextField } from '@/components/form-field';
import { TextLink } from '@/components/text-link';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import AuthLayout from '@/layouts/AuthLayout';

const demoAccounts = [
    {
        name: 'Cole Admin',
        email: 'admin@example.com',
        role: 'Super Admin · All orgs',
        superAdmin: true,
    },
    {
        name: 'Alice Mercer',
        email: 'alice@acme.test',
        role: 'Acme Corp + Initech',
        superAdmin: false,
    },
    {
        name: 'Bob Vance',
        email: 'bob@globex.test',
        role: 'Globex Labs only',
        superAdmin: false,
    },
];

export default function Login() {
    const { status } = usePage().props;

    function quickLogin(email: string) {
        router.post('/login', { email, password: 'password', remember: true });
    }

    return (
        <AuthLayout
            title="Log in to your account"
            description="Enter your email and password below, or sign in with a seeded demo persona"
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

            <div className="mt-6">
                <div className="relative flex items-center justify-center">
                    <Separator />
                    <span className="absolute bg-background px-2 text-xs text-muted-foreground">
                        Quick demo personas
                    </span>
                </div>

                <div className="mt-4 grid gap-2">
                    {demoAccounts.map((account) => (
                        <Button
                            key={account.email}
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-auto justify-between px-3 py-2 text-left"
                            onClick={() => quickLogin(account.email)}
                        >
                            <span className="flex items-center gap-2">
                                {account.superAdmin ? (
                                    <ShieldCheckIcon className="size-4 text-amber-600 dark:text-amber-400" />
                                ) : (
                                    <UserIcon className="size-4 text-muted-foreground" />
                                )}
                                <span className="flex flex-col">
                                    <span className="text-xs font-medium">{account.name}</span>
                                    <span className="font-mono text-[11px] text-muted-foreground">{account.email}</span>
                                </span>
                            </span>
                            <span className="text-[11px] text-muted-foreground">{account.role}</span>
                        </Button>
                    ))}
                </div>
            </div>
        </AuthLayout>
    );
}
