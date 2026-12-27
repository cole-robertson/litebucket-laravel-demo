import { Link, router, usePage } from '@inertiajs/react';
import { Building2Icon, CheckIcon, ChevronsUpDownIcon, PlusIcon, ShieldCheckIcon } from 'lucide-react';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenuButton, useSidebar } from '@/components/ui/sidebar';

function orgInitials(name: string) {
    return name
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .slice(0, 2)
        .join('')
        .toUpperCase();
}

export function OrgSwitcher({ onCreateOrg }: { onCreateOrg?: () => void }) {
    const { tenancy } = usePage().props;
    const { isMobile } = useSidebar();

    if (!tenancy) return null;

    const { activeOrg, organizations, isSuperAdmin, isSuperAdminView } = tenancy;
    const memberOrgs = organizations.filter((org) => org.isMember);
    const superAdminOrgs = isSuperAdmin ? organizations.filter((org) => !org.isMember) : [];

    function handleCreate() {
        if (onCreateOrg) {
            onCreateOrg();
            return;
        }
        router.visit(activeOrg ? `/orgs/${activeOrg.slug}/dashboard?new-org=1` : '/dashboard?new-org=1');
    }

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger
                render={
                    <SidebarMenuButton
                        size="lg"
                        className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                        aria-label="Switch organization"
                    />
                }
            >
                <span
                    className={`flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                        isSuperAdminView
                            ? 'bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30 dark:text-amber-400'
                            : 'bg-sidebar-primary text-sidebar-primary-foreground'
                    }`}
                >
                    {activeOrg ? orgInitials(activeOrg.name) : <Building2Icon className="size-4" />}
                </span>
                <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="flex items-center gap-1.5 truncate font-medium">
                        <span className="truncate">{activeOrg?.name ?? 'No organization'}</span>
                        {isSuperAdminView && (
                            <ShieldCheckIcon
                                className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                                aria-label="Super Admin inspection"
                            />
                        )}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                        {activeOrg
                            ? isSuperAdminView
                                ? `${activeOrg.slug} · super admin`
                                : `${activeOrg.slug} · ${activeOrg.role ?? activeOrg.plan}`
                            : 'Select a workspace'}
                    </span>
                </div>
                <ChevronsUpDownIcon className="ml-auto size-4" />
            </DropdownMenuTrigger>

            <DropdownMenuContent side={isMobile ? 'bottom' : 'top'} align="start" sideOffset={6} className="min-w-64">
                {memberOrgs.length > 0 && (
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Your Organizations</DropdownMenuLabel>
                        {memberOrgs.map((org) => (
                            <DropdownMenuItem
                                key={org.slug}
                                render={
                                    <Link
                                        href={`/orgs/${org.slug}/dashboard`}
                                        prefetch={activeOrg?.slug !== org.slug ? 'hover' : false}
                                        cacheFor="15s"
                                    />
                                }
                                className="gap-2 py-1.5"
                            >
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-[11px] font-medium">
                                    {orgInitials(org.name)}
                                </span>
                                <div className="flex min-w-0 flex-1 flex-col">
                                    <span className="truncate font-medium">{org.name}</span>
                                    <span className="truncate text-xs text-muted-foreground">
                                        {org.slug} · {org.role}
                                    </span>
                                </div>
                                {activeOrg?.slug === org.slug && <CheckIcon className="ml-auto size-4" />}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                )}

                {superAdminOrgs.length > 0 && (
                    <>
                        {memberOrgs.length > 0 && <DropdownMenuSeparator />}
                        <DropdownMenuGroup>
                            <DropdownMenuLabel className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                <ShieldCheckIcon className="size-3.5" />
                                All Organizations (Super Admin)
                            </DropdownMenuLabel>
                            {superAdminOrgs.map((org) => (
                                <DropdownMenuItem
                                    key={org.slug}
                                    render={
                                        <Link
                                            href={`/orgs/${org.slug}/dashboard`}
                                            prefetch={activeOrg?.slug !== org.slug ? 'hover' : false}
                                            cacheFor="15s"
                                        />
                                    }
                                    className="gap-2 py-1.5"
                                >
                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                        {orgInitials(org.name)}
                                    </span>
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate font-medium">{org.name}</span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            {org.slug} · {org.plan}
                                        </span>
                                    </div>
                                    {activeOrg?.slug === org.slug && <CheckIcon className="ml-auto size-4" />}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuGroup>
                    </>
                )}

                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={handleCreate} className="gap-2 py-1.5">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-dashed">
                            <PlusIcon className="size-3.5" />
                        </span>
                        <span className="font-medium">New organization</span>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
