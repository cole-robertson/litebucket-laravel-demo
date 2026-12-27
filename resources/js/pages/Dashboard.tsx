import { Head, router, usePage } from '@inertiajs/react';
import {
    Building2Icon,
    CircleCheckIcon,
    DatabaseIcon,
    FolderIcon,
    HardDriveIcon,
    LayersIcon,
    PlusIcon,
    RefreshCwIcon,
    Trash2Icon,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import AppLayout from '@/layouts/AppLayout';
import type { Project, TenancyInfo } from '@/types/inertia';

interface DashboardProps {
    projects: Project[];
    tenancyInfo: TenancyInfo | null;
}

function slugify(value: string) {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
}

const statusStyles: Record<string, string> = {
    active: 'bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-400',
    shipped: 'bg-blue-500/12 text-blue-700 ring-blue-500/25 dark:text-blue-400',
    paused: 'bg-zinc-500/12 text-zinc-700 ring-zinc-500/25 dark:text-zinc-400',
};

export default function Dashboard({ projects, tenancyInfo }: DashboardProps) {
    const { auth, status } = usePage().props;
    const user = auth.user!;

    const [projectName, setProjectName] = useState('');
    const [creatingProject, setCreatingProject] = useState(false);

    const [showNewOrg, setShowNewOrg] = useState(
        typeof window !== 'undefined' && window.location.search.includes('new-org=1'),
    );
    const [orgName, setOrgName] = useState('');
    const [orgSlug, setOrgSlug] = useState('');
    const [slugTouched, setSlugTouched] = useState(false);
    const [orgPlan, setOrgPlan] = useState<'starter' | 'pro' | 'enterprise'>('pro');
    const [creatingOrg, setCreatingOrg] = useState(false);

    function handleCreateProject(e: FormEvent) {
        e.preventDefault();
        if (!projectName.trim() || !tenancyInfo) return;
        setCreatingProject(true);
        router.post(
            `/orgs/${tenancyInfo.orgSlug}/projects`,
            { name: projectName.trim(), status: 'active' },
            {
                preserveScroll: true,
                onSuccess: () => setProjectName(''),
                onFinish: () => setCreatingProject(false),
            },
        );
    }

    function handleCreateOrg(e: FormEvent) {
        e.preventDefault();
        const slug = slugTouched ? slugify(orgSlug) : slugify(orgName);
        if (!orgName.trim() || !slug) return;
        setCreatingOrg(true);
        router.post(
            '/organizations',
            { name: orgName.trim(), slug, plan: orgPlan },
            {
                onSuccess: () => {
                    setOrgName('');
                    setOrgSlug('');
                    setSlugTouched(false);
                    setShowNewOrg(false);
                },
                onFinish: () => setCreatingOrg(false),
            },
        );
    }

    const previewSlug = slugTouched ? slugify(orgSlug) : slugify(orgName);

    return (
        <AppLayout onCreateOrg={() => setShowNewOrg(true)}>
            <Head title={tenancyInfo ? `${tenancyInfo.orgName} — Dashboard` : 'Dashboard'} />

            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl font-semibold tracking-tight">
                            {tenancyInfo ? tenancyInfo.orgName : `Welcome back, ${user.name}`}
                        </h1>
                        {tenancyInfo && (
                            <span className="rounded-md border bg-muted px-2 py-0.5 text-xs font-medium capitalize text-muted-foreground">
                                {tenancyInfo.orgPlan}
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {tenancyInfo
                            ? 'Every project below is read directly from this organization’s isolated SQLite database via laravel-tenanted.'
                            : 'Create your first organization to provision an isolated tenant database.'}
                    </p>
                </div>

                <Button
                    variant={showNewOrg ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setShowNewOrg((v) => !v)}
                >
                    <PlusIcon className="size-4" />
                    New organization
                </Button>
            </div>

            {status && (
                <Alert className="mt-4">
                    <CircleCheckIcon />
                    <AlertTitle>{status}</AlertTitle>
                </Alert>
            )}

            {showNewOrg && (
                <Card className="mt-5">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Building2Icon className="size-4" />
                            Provision New Organization
                        </CardTitle>
                        <CardDescription>
                            Calls <code className="font-mono text-xs">laravel_tenanted::create(slug)</code> to create
                            and migrate a dedicated physical SQLite file on disk, then opens{' '}
                            <code className="font-mono text-xs">/orgs/{previewSlug || '{slug}'}/dashboard</code>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreateOrg} className="grid gap-4 md:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="org-name">Organization name</Label>
                                <Input
                                    id="org-name"
                                    placeholder="Stark Industries"
                                    value={orgName}
                                    onChange={(e) => {
                                        setOrgName(e.target.value);
                                        if (!slugTouched) setOrgSlug(slugify(e.target.value));
                                    }}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="org-slug">Tenant slug</Label>
                                <Input
                                    id="org-slug"
                                    placeholder="stark"
                                    value={slugTouched ? orgSlug : slugify(orgName)}
                                    onChange={(e) => {
                                        setSlugTouched(true);
                                        setOrgSlug(e.target.value);
                                    }}
                                    required
                                />
                                <p className="font-mono text-[11px] text-muted-foreground">
                                    storage/tenants/{previewSlug || '{slug}'}/main.sqlite3
                                </p>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="org-plan">Plan</Label>
                                <div className="flex gap-2">
                                    <Select
                                        value={orgPlan}
                                        onValueChange={(value) => {
                                            if (value) setOrgPlan(value as 'starter' | 'pro' | 'enterprise');
                                        }}
                                    >
                                        <SelectTrigger id="org-plan" className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="starter">Starter</SelectItem>
                                            <SelectItem value="pro">Pro</SelectItem>
                                            <SelectItem value="enterprise">Enterprise</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button type="submit" disabled={creatingOrg}>
                                        {creatingOrg ? 'Creating…' : 'Create'}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Separator className="my-6" />

            {tenancyInfo && (
                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription className="flex items-center gap-1.5">
                                <DatabaseIcon className="size-3.5" />
                                Active Tenant Database
                            </CardDescription>
                            <CardTitle className="truncate font-mono text-sm">{tenancyInfo.dbPath}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                            Connection <code className="font-mono text-foreground">{tenancyInfo.connection}</code> (zero{' '}
                            <code className="font-mono">organization_id</code> columns)
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription className="flex items-center gap-1.5">
                                <LayersIcon className="size-3.5" />
                                LRU Connection Pool
                            </CardDescription>
                            <CardTitle className="font-mono text-sm">
                                {tenancyInfo.poolOpen} / {tenancyInfo.poolMax} open
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                            Evictions: <span className="font-mono text-foreground">{tenancyInfo.evictions}</span> ·
                            Resolved from URL <code className="font-mono">/orgs/{tenancyInfo.orgSlug}</code>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription className="flex items-center gap-1.5">
                                <HardDriveIcon className="size-3.5" />
                                Cache &amp; Storage Isolation
                            </CardDescription>
                            <CardTitle className="truncate font-mono text-sm">{tenancyInfo.cacheNamespace}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                            Files prefixed under{' '}
                            <code className="font-mono text-foreground">{tenancyInfo.storagePrefix}</code>
                        </CardContent>
                    </Card>
                </div>
            )}

            {tenancyInfo && (
                <Card className="mt-6">
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <FolderIcon className="size-4" />
                                    {tenancyInfo.orgName} Projects
                                    <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs font-normal text-muted-foreground">
                                        {projects.length}
                                    </span>
                                </CardTitle>
                                <CardDescription>
                                    Vanilla <code className="font-mono text-xs">Project::query().get()</code> — switch
                                    organizations in the bottom-left sidebar and watch this list swap databases
                                    instantly.
                                </CardDescription>
                            </div>

                            <form onSubmit={handleCreateProject} className="flex w-full gap-2 sm:w-auto">
                                <Input
                                    placeholder={`Add project in ${tenancyInfo.orgName}…`}
                                    value={projectName}
                                    onChange={(e) => setProjectName(e.target.value)}
                                    className="sm:w-64"
                                    required
                                />
                                <Button type="submit" size="sm" disabled={creatingProject}>
                                    <PlusIcon className="size-4" />
                                    Add
                                </Button>
                            </form>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {projects.length === 0 ? (
                            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                                No projects in <strong>{tenancyInfo.orgName}</strong> yet. Add one above — it will be
                                written exclusively to <code className="font-mono">{tenancyInfo.dbPath}</code>.
                            </div>
                        ) : (
                            <div className="divide-y rounded-lg border">
                                {projects.map((project) => (
                                    <div
                                        key={project.id}
                                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2.5">
                                                <span className="truncate font-medium">{project.name}</span>
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ${
                                                        statusStyles[project.status] ?? statusStyles.paused
                                                    }`}
                                                >
                                                    {project.status}
                                                </span>
                                            </div>
                                            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                                                #{project.id} · owner {project.owner_email}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    router.post(
                                                        `/orgs/${tenancyInfo.orgSlug}/projects/${project.id}/toggle`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                            >
                                                <RefreshCwIcon className="size-3.5" />
                                                Cycle status
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Delete ${project.name}`}
                                                onClick={() =>
                                                    router.delete(
                                                        `/orgs/${tenancyInfo.orgSlug}/projects/${project.id}`,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Trash2Icon className="size-4 text-muted-foreground" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </AppLayout>
    );
}
