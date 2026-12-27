import { Head, usePage } from '@inertiajs/react';
import { ArrowUpRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import AppLayout from '@/layouts/AppLayout';

const resources = [
    {
        title: 'Documentation',
        description: 'Learn routing, models, validation, queues, and everything else Laravel Rust offers.',
        href: 'https://laravel.com/rust/docs',
    },
    {
        title: 'shadcn/ui components',
        description: 'Build your interface with buttons, forms, tables, dialogs, and more from shadcn/ui.',
        href: 'https://ui.shadcn.com/docs/components',
    },
    {
        title: 'Laravel Cloud',
        description: 'Deploy your application in seconds, with databases, queues, and scaling handled for you.',
        href: 'https://cloud.laravel.com',
    },
];

export default function Dashboard() {
    const { user } = usePage().props.auth;

    return (
        <AppLayout>
            <Head title="Dashboard" />

            <h1 className="text-xl font-medium">Welcome back, {user!.name}</h1>
            <p className="mt-2 mb-6 text-muted-foreground">You're logged in. Here are a few places to go next.</p>

            <Separator />

            <div className="mt-6 grid gap-4 md:grid-cols-3">
                {resources.map((resource) => (
                    <Card key={resource.title}>
                        <CardHeader>
                            <CardTitle>
                                <h2>{resource.title}</h2>
                            </CardTitle>
                            <CardDescription>{resource.description}</CardDescription>
                        </CardHeader>
                        <CardFooter className="mt-auto">
                            <Button
                                variant="outline"
                                size="sm"
                                render={<a href={resource.href} target="_blank" rel="noreferrer" />}
                            >
                                Open
                                <ArrowUpRightIcon data-icon="inline-end" />
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </AppLayout>
    );
}
