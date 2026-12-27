import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

import laravel from '../../images/laravel.svg';

interface Props {
    laravelVersion: string;
}

const links = [
    { label: 'LiteBucket documentation (litebucket.dev)', href: 'https://litebucket.dev' },
    { label: 'laravel-tenanted documentation (tenanted.dev)', href: 'https://tenanted.dev' },
    { label: 'laravel-litebucket on crates.io', href: 'https://crates.io/crates/laravel-litebucket' },
    { label: 'LiteBucket on GitHub', href: 'https://github.com/cole-robertson/litebucket' },
];

export default function Welcome({ laravelVersion }: Props) {
    const { auth } = usePage().props;

    return (
        <div className="flex min-h-dvh flex-col p-6">
            <Head title="Welcome" />

            <header className="flex w-full justify-end gap-2">
                {auth.user ? (
                    <Button size="sm" variant="outline" render={<Link href="/dashboard" />}>
                        Dashboard
                    </Button>
                ) : (
                    <>
                        <Button size="sm" variant="ghost" render={<Link href="/login" />}>
                            Log in
                        </Button>
                        <Button size="sm" render={<Link href="/register" />}>
                            Register
                        </Button>
                    </>
                )}
            </header>

            <main className="flex flex-1 items-center justify-center py-10">
                <Card className="w-full max-w-lg">
                    <CardHeader>
                        <img src={laravel} alt="Laravel" className="mb-6 h-8 w-auto self-start dark:invert" />
                        <CardTitle>
                            <h1 className="text-lg">LiteBucket + Laravel Tenanted live demo</h1>
                        </CardTitle>
                        <CardDescription>
                            Durable database-per-tenant SQLite stored directly in Laravel Cloud Object Storage (R2) —
                            zero Postgres, zero sidecar, zero persistent disk. Powered by{' '}
                            <code className="font-mono text-xs text-foreground">laravel-litebucket</code> and{' '}
                            <code className="font-mono text-xs text-foreground">laravel-tenanted</code>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <Button render={<Link href={auth.user ? '/dashboard' : '/login'} />}>
                            {auth.user ? 'Open dashboard' : 'Try the live demo'}
                            <ArrowRightIcon data-icon="inline-end" />
                        </Button>

                        <ul className="flex flex-col gap-2 text-sm">
                            {links.map((link) => (
                                <li key={link.href}>
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-medium underline decoration-foreground/20 underline-offset-4 hover:decoration-current"
                                    >
                                        {link.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                    <CardFooter>
                        <p className="text-xs text-muted-foreground">
                            Laravel Rust v{laravelVersion} · laravel-litebucket v0.2 · laravel-tenanted v0.2
                        </p>
                    </CardFooter>
                </Card>
            </main>
        </div>
    );
}
