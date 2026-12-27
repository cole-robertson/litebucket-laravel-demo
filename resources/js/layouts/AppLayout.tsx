import { Link, router, usePage } from '@inertiajs/react';
import {
    BookOpenIcon,
    ChevronsUpDownIcon,
    CodeXmlIcon,
    DatabaseIcon,
    HouseIcon,
    LogOutIcon,
    ShieldCheckIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { OrgSwitcher } from '@/components/org-switcher';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarSeparator,
    SidebarTrigger,
    useSidebar,
} from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { User } from '@/types/inertia';

const footerNav = [
    { title: 'LiteBucket GitHub', href: 'https://github.com/cole-robertson/litebucket', icon: CodeXmlIcon },
    { title: 'litebucket.dev', href: 'https://litebucket.dev', icon: BookOpenIcon },
    { title: 'tenanted.dev', href: 'https://tenanted.dev', icon: BookOpenIcon },
];

export default function AppLayout({ children, onCreateOrg }: { children: ReactNode; onCreateOrg?: () => void }) {
    const { name, auth, tenancy } = usePage().props;
    const { url } = usePage();
    const user = auth.user!;
    const dashboardHref = tenancy?.activeOrg ? `/orgs/${tenancy.activeOrg.slug}/dashboard` : '/dashboard';
    const navItems = [{ title: 'Dashboard', href: dashboardHref, icon: HouseIcon }];

    return (
        <SidebarProvider>
            <Sidebar collapsible="icon" variant="inset">
                <SidebarHeader>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton size="lg" render={<Link href={dashboardHref} />}>
                                <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
                                    {name.charAt(0)}
                                </span>
                                <div className="grid flex-1 text-left text-sm leading-tight">
                                    <span className="truncate font-medium">{name}</span>
                                    <span className="truncate text-xs text-muted-foreground">
                                        LiteBucket + Tenanted
                                    </span>
                                </div>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarHeader>

                <SidebarContent role="navigation" aria-label="Main">
                    <SidebarGroup>
                        <SidebarMenu>
                            {navItems.map((item) => {
                                const isActive = url.startsWith('/dashboard') || url.includes('/dashboard');
                                return (
                                    <SidebarMenuItem key={item.title}>
                                        <SidebarMenuButton
                                            isActive={isActive}
                                            tooltip={item.title}
                                            render={
                                                <Link href={item.href} aria-current={isActive ? 'page' : undefined} />
                                            }
                                        >
                                            <item.icon />
                                            <span>{item.title}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </SidebarGroup>

                    <SidebarGroup className="mt-auto">
                        <SidebarGroupContent>
                            <SidebarMenu>
                                {footerNav.map((item) => (
                                    <SidebarMenuItem key={item.href}>
                                        <SidebarMenuButton
                                            size="sm"
                                            tooltip={item.title}
                                            render={<a href={item.href} target="_blank" rel="noreferrer" />}
                                        >
                                            <item.icon />
                                            <span>{item.title}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>

                <SidebarFooter>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <OrgSwitcher onCreateOrg={onCreateOrg} />
                        </SidebarMenuItem>
                    </SidebarMenu>
                    <SidebarSeparator />
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <UserMenu user={user} />
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            </Sidebar>

            <SidebarInset>
                <header className="flex h-12 items-center gap-2 border-b px-4">
                    <SidebarTrigger className="-ml-1" />
                    {tenancy?.activeOrg && (
                        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                            <DatabaseIcon className="size-3.5 shrink-0" />
                            <span className="truncate font-mono text-foreground">tenant_{tenancy.activeOrg.slug}</span>
                            {tenancy.isSuperAdminView && (
                                <Tooltip>
                                    <TooltipTrigger
                                        render={
                                            <span className="inline-flex shrink-0 cursor-default items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-400" />
                                        }
                                    >
                                        <ShieldCheckIcon className="size-3 shrink-0" />
                                        <span>Super Admin</span>
                                        <span className="hidden text-amber-700/75 sm:inline dark:text-amber-300/75">
                                            · Inspecting {tenancy.activeOrg.name} (non-member)
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom" align="start">
                                        You are not a direct member of {tenancy.activeOrg.name} — viewing its isolated
                                        tenant database with Super Admin privileges. Switch tenants from the sidebar.
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    )}
                    <MobileUserMenu user={user} />
                </header>
                <div className="flex flex-1 flex-col px-6 py-6 lg:px-8">{children}</div>
            </SidebarInset>
            <Toaster />
        </SidebarProvider>
    );
}

function initials(name: string) {
    return name
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .slice(0, 2)
        .join('')
        .toUpperCase();
}

function UserAvatar({ user, decorative }: { user: User; decorative?: boolean }) {
    return (
        <Avatar className="rounded-lg" aria-hidden={decorative}>
            <AvatarFallback className="rounded-lg text-foreground">{initials(user.name)}</AvatarFallback>
        </Avatar>
    );
}

function UserMenuContent({ user, side, align }: { user: User; side: 'top' | 'bottom'; align: 'start' | 'end' }) {
    return (
        <DropdownMenuContent side={side} align={align} className="min-w-52">
            <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-0.5">
                        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                            {user.name}
                            {user.is_super_admin && (
                                <ShieldCheckIcon className="size-3.5 text-amber-600 dark:text-amber-400" />
                            )}
                        </span>
                        <span className="text-xs text-muted-foreground">{user.email}</span>
                    </div>
                </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                <DropdownMenuItem onSelect={() => router.post('/logout')}>
                    <LogOutIcon />
                    Log out
                </DropdownMenuItem>
            </DropdownMenuGroup>
        </DropdownMenuContent>
    );
}

// On phones the sidebar is a sheet, so the header carries the user menu, as in the Flux kit.
function MobileUserMenu({ user }: { user: User }) {
    if (!useSidebar().isMobile) return null;

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="ml-auto" aria-label={`${user.name} menu`} />}
            >
                <UserAvatar user={user} decorative />
            </DropdownMenuTrigger>
            <UserMenuContent user={user} side="bottom" align="end" />
        </DropdownMenu>
    );
}

function UserMenu({ user }: { user: User }) {
    return (
        // Non-modal, so the page stays in the accessibility tree while the menu is open.
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="data-open:bg-sidebar-accent" />}>
                <UserAvatar user={user} />
                <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="flex items-center gap-1.5 truncate font-medium">
                        <span className="truncate">{user.name}</span>
                        {user.is_super_admin && (
                            <ShieldCheckIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                        {user.is_super_admin ? 'Super Admin' : user.email}
                    </span>
                </div>
                <ChevronsUpDownIcon className="ml-auto" />
            </DropdownMenuTrigger>
            <UserMenuContent user={user} side="top" align="start" />
        </DropdownMenu>
    );
}
