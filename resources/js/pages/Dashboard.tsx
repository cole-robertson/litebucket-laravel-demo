import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Building2Icon,
    CircleCheckIcon,
    CloudIcon,
    DatabaseIcon,
    FolderIcon,
    GitBranchIcon,
    HardDriveIcon,
    LayersIcon,
    LockIcon,
    PlusIcon,
    RefreshCwIcon,
    Trash2Icon,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldError } from '@/components/ui/field';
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

interface BranchPreviewResult {
    ok: boolean;
    error?: string;
    sourcePrefix?: string;
    branchPrefix?: string;
    branchMs?: number;
    virtualBranch?: boolean;
    zeroCopy?: boolean;
    bytesUploaded?: number;
    sourceTxid?: number;
    commitPages?: number;
    primaryProjects?: number;
    primaryProjectsAfter?: number;
    branchProjectsAfterWrite?: number;
    shreddedObjects?: number;
    totalMs?: number;
}

function readCookie(name: string): string | null {
    if (typeof document === 'undefined') return null;
    const prefix = `${name}=`;
    for (const part of document.cookie.split(';')) {
        const trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
            return decodeURIComponent(trimmed.slice(prefix.length));
        }
    }
    return null;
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

function CreateProjectForm({ orgSlug, orgName }: { orgSlug: string; orgName: string }) {
    const form = useForm('post', `/orgs/${orgSlug}/projects`, {
        name: '',
        status: 'active' as 'active' | 'paused' | 'shipped',
    });

    function handleSubmit(e: FormEvent) {
        e.preventDefault();
        form.submit({
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-1.5 sm:w-auto">
            <div className="flex w-full gap-2 sm:w-auto">
                <Input
                    name="name"
                    placeholder={`Add project in ${orgName}…`}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    onBlur={() => form.validate('name')}
                    aria-invalid={form.errors.name ? true : undefined}
                    className="sm:w-64"
                    required
                />
                <Button type="submit" size="sm" disabled={form.processing}>
                    <PlusIcon className="size-4" />
                    Add
                </Button>
            </div>
            <FieldError>{form.errors.name}</FieldError>
        </form>
    );
}

export default function Dashboard({ projects, tenancyInfo }: DashboardProps) {
    const { auth, status } = usePage().props;
    const user = auth.user!;

    const [showNewOrg, setShowNewOrg] = useState(
        typeof window !== 'undefined' && window.location.search.includes('new-org=1'),
    );
    const [slugTouched, setSlugTouched] = useState(false);
    const orgForm = useForm('post', '/organizations', {
        name: '',
        slug: '',
        plan: 'pro' as 'starter' | 'pro' | 'enterprise',
    });

    const [branching, setBranching] = useState(false);
    const [branchResult, setBranchResult] = useState<BranchPreviewResult | null>(null);

    async function handleRunBranchPreview() {
        if (!tenancyInfo || branching) return;
        setBranching(true);
        setBranchResult(null);
        try {
            const xsrf = readCookie('XSRF-TOKEN');
            const res = await fetch(`/orgs/${tenancyInfo.orgSlug}/branch-preview`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
                },
                credentials: 'same-origin',
            });
            const data = (await res.json()) as BranchPreviewResult;
            setBranchResult(data);
        } catch (err) {
            setBranchResult({ ok: false, error: err instanceof Error ? err.message : 'Request failed' });
        } finally {
            setBranching(false);
        }
    }

    function handleCreateOrg(e: FormEvent) {
        e.preventDefault();
        orgForm.submit({
            onSuccess: () => {
                orgForm.reset();
                setSlugTouched(false);
                setShowNewOrg(false);
            },
        });
    }

    const previewSlug = orgForm.data.slug.trim().toLowerCase();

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
                        {tenancyInfo?.litebucket?.durable && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                <CloudIcon className="size-3" />
                                LiteBucket Durable R2
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {tenancyInfo?.litebucket?.durable
                            ? 'Every organization below has its own encrypted SQLite database stored directly in Laravel Cloud Object Storage (R2) via LiteBucket — zero Postgres, zero persistent disk, survives container redeploys.'
                            : tenancyInfo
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
                            and migrate a{' '}
                            {tenancyInfo?.litebucket?.durable
                                ? 'dedicated encrypted SQLite database in R2 via LiteBucket'
                                : 'dedicated physical SQLite file on disk'}
                            , then opens{' '}
                            <code className="font-mono text-xs">/orgs/{previewSlug || '{slug}'}/dashboard</code>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreateOrg} className="grid gap-4 md:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="org-name">Organization name</Label>
                                <Input
                                    id="org-name"
                                    name="name"
                                    placeholder="Stark Industries"
                                    value={orgForm.data.name}
                                    onChange={(e) => {
                                        const nextName = e.target.value;
                                        orgForm.setData((prev) => ({
                                            ...prev,
                                            name: nextName,
                                            slug: slugTouched ? prev.slug : slugify(nextName),
                                        }));
                                    }}
                                    onBlur={() => orgForm.validate('name')}
                                    aria-invalid={orgForm.errors.name ? true : undefined}
                                    required
                                />
                                <FieldError>{orgForm.errors.name}</FieldError>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="org-slug">Tenant slug</Label>
                                <Input
                                    id="org-slug"
                                    name="slug"
                                    placeholder="stark"
                                    value={orgForm.data.slug}
                                    onChange={(e) => {
                                        setSlugTouched(true);
                                        orgForm.setData('slug', e.target.value);
                                    }}
                                    onBlur={() => orgForm.validate('slug')}
                                    aria-invalid={orgForm.errors.slug ? true : undefined}
                                    required
                                />
                                <FieldError>{orgForm.errors.slug}</FieldError>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                    {tenancyInfo?.litebucket?.durable
                                        ? `r2://${tenancyInfo.litebucket.bucket}/tenants/${previewSlug || '{slug}'}/main`
                                        : `storage/tenants/${previewSlug || '{slug}'}/main.sqlite3`}
                                </p>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="org-plan">Plan</Label>
                                <div className="flex gap-2">
                                    <Select
                                        value={orgForm.data.plan}
                                        onValueChange={(value) => {
                                            if (value) {
                                                orgForm.setData('plan', value as 'starter' | 'pro' | 'enterprise');
                                            }
                                        }}
                                    >
                                        <SelectTrigger
                                            id="org-plan"
                                            className="w-full"
                                            onBlur={() => orgForm.validate('plan')}
                                            aria-invalid={orgForm.errors.plan ? true : undefined}
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="starter">Starter</SelectItem>
                                            <SelectItem value="pro">Pro</SelectItem>
                                            <SelectItem value="enterprise">Enterprise</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button type="submit" disabled={orgForm.processing}>
                                        {orgForm.processing ? 'Creating…' : 'Create'}
                                    </Button>
                                </div>
                                <FieldError>{orgForm.errors.plan}</FieldError>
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
                                {tenancyInfo.litebucket?.durable
                                    ? 'LiteBucket R2 Durability'
                                    : 'Cache & Storage Isolation'}
                            </CardDescription>
                            <CardTitle className="truncate font-mono text-sm">
                                {tenancyInfo.litebucket?.durable
                                    ? `txid #${tenancyInfo.litebucket.txid} · ${tenancyInfo.litebucket.commitPages} pages`
                                    : tenancyInfo.cacheNamespace}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                            {tenancyInfo.litebucket?.durable ? (
                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                    {tenancyInfo.litebucket.encrypted && (
                                        <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
                                            <LockIcon className="size-3" /> AES-256-GCM HKDF
                                        </span>
                                    )}
                                    <span>·</span>
                                    <span>
                                        pod{' '}
                                        <code className="font-mono text-foreground">
                                            {tenancyInfo.litebucket.bootId}
                                        </code>
                                    </span>
                                </span>
                            ) : (
                                <>
                                    Files prefixed under{' '}
                                    <code className="font-mono text-foreground">{tenancyInfo.storagePrefix}</code>
                                </>
                            )}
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

                            <CreateProjectForm
                                key={tenancyInfo.orgSlug}
                                orgSlug={tenancyInfo.orgSlug}
                                orgName={tenancyInfo.orgName}
                            />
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

            {tenancyInfo?.litebucket?.durable && (
                <Card className="mt-6">
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <GitBranchIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
                                    Instant 1-PUT Virtual CoW Branch
                                </CardTitle>
                                <CardDescription>
                                    Fork <code className="font-mono text-xs">{tenancyInfo.dbPath}</code> in 1 metadata
                                    PUT (0 chunks copied), write a preview row inside the branch, verify zero leakage
                                    into primary, and shred the branch + release its parent GC pin.
                                </CardDescription>
                            </div>
                            <Button size="sm" variant="outline" onClick={handleRunBranchPreview} disabled={branching}>
                                <GitBranchIcon className="size-3.5" />
                                {branching ? 'Forking on R2…' : 'Fork & Verify 1-PUT Branch'}
                            </Button>
                        </div>
                    </CardHeader>
                    {branchResult && (
                        <CardContent>
                            {branchResult.ok ? (
                                <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-xs sm:grid-cols-3">
                                    <div>
                                        <div className="text-muted-foreground">Branch time (1 PUT)</div>
                                        <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                                            {branchResult.branchMs} ms ·{' '}
                                            {branchResult.virtualBranch
                                                ? 'virtual CoW (0 chunks copied)'
                                                : 'CopyObject'}
                                        </div>
                                        <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                            {branchResult.bytesUploaded} B manifest · txid #{branchResult.sourceTxid}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Isolated branch write</div>
                                        <div className="mt-0.5 font-mono text-sm font-semibold">
                                            Branch: {branchResult.branchProjectsAfterWrite} rows · Primary:{' '}
                                            {branchResult.primaryProjectsAfter} rows
                                        </div>
                                        <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                            {branchResult.branchPrefix}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Auto-shred &amp; pin cleanup</div>
                                        <div className="mt-0.5 font-mono text-sm font-semibold">
                                            {branchResult.shreddedObjects} objects deleted ({branchResult.totalMs} ms
                                            total)
                                        </div>
                                        <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                            Parent GC pin released cleanly
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                    {branchResult.error ?? 'Branch preview failed'}
                                </div>
                            )}
                        </CardContent>
                    )}
                </Card>
            )}
        </AppLayout>
    );
}
