import '@inertiajs/core';

export interface User {
    id: number;
    name: string;
    email: string;
    is_super_admin: boolean;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface OrgSummary {
    id: number;
    slug: string;
    name: string;
    plan: string;
    role: string | null;
    isMember: boolean;
}

export interface TenancySharedProps {
    activeOrg: OrgSummary | null;
    organizations: OrgSummary[];
    isSuperAdmin: boolean;
    isSuperAdminView: boolean;
}

export interface Project {
    id: number;
    name: string;
    status: string;
    owner_email: string;
    created_at: string;
    updated_at: string;
}

export interface LiteBucketInfo {
    durable: boolean;
    bucket: string;
    bootId: string;
    txid: number;
    commitPages: number;
    encrypted: boolean;
    s3Gets: number;
    s3Puts: number;
}

export interface TenancyInfo {
    orgSlug: string;
    orgName: string;
    orgPlan: string;
    connection: string;
    dbPath: string;
    cacheNamespace: string;
    storagePrefix: string;
    poolOpen: number;
    poolMax: number;
    evictions: number;
    isSuperAdminView: boolean;
    litebucket?: LiteBucketInfo | null;
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: { user: User | null };
            tenancy: TenancySharedProps | null;
            status: string | null;
        };
    }
}
