# LiteBucket + `laravel-tenanted` — Laravel for Rust Demo

**Live Demo:** **[demo.litebucket.dev](https://demo.litebucket.dev)** · **LiteBucket Docs:** [litebucket.dev](https://litebucket.dev) · **Tenancy Docs:** [tenanted.dev](https://tenanted.dev)

A reference multi-tenant SaaS app running on **Laravel Cloud with zero Postgres and zero persistent disks**. Every organization gets its own isolated SQLite database stored directly on Cloudflare R2 (or any S3-compatible object store) with per-tenant AES-256-GCM encryption — surviving redeploys, crashes, and container hibernation.

> **Note:** [LiteBucket](https://github.com/cole-robertson/litebucket) itself is **framework-agnostic** — it is a pure-Rust SQLite VFS you can use from Rust, Rails, Laravel for Rust, or any SQLite app. This repo is the **Laravel for Rust** reference demo pairing [`laravel-litebucket`](https://crates.io/crates/laravel-litebucket) with [`laravel-tenanted`](https://crates.io/crates/laravel-tenanted).

---

## How Little Code It Takes (3-Branch Progression)

This repository starts from shadcn's official `laravel-rust` + Inertia + React starter kit and layers each package on one branch at a time so you can inspect every step:

| Step | Branch | What's Added | Diff |
|---|---|---|---|
| **1. Starter Kit** | [`main`](https://github.com/cole-robertson/litebucket-laravel-demo/tree/main) | Vanilla `laravel-rust 0.2` + Inertia v3 + React + shadcn/ui ([UI SDK](https://github.com/shadcn/laravel-starter-kits/tree/main/rust-react)) with Auth & Sidebar shell | — |
| **2. Database-per-Tenant** | [`tenancy-org-switcher`](https://github.com/cole-robertson/litebucket-laravel-demo/tree/tenancy-org-switcher) | Add **`laravel-tenanted`** → isolated local SQLite DB per organization, automatic `/orgs/{slug}/...` tenant routing, fail-closed queries, sidebar org switcher & super-admin inspection | [`main...tenancy-org-switcher`](https://github.com/cole-robertson/litebucket-laravel-demo/compare/main...tenancy-org-switcher) |
| **3. Durable S3 / R2 SQLite** | [`litebucket-demo`](https://github.com/cole-robertson/litebucket-laravel-demo/tree/litebucket-demo) *(default, live)* | Add **`laravel-litebucket`** + **2 lines** (`.with_litebucket()` & `t.litebucket_from_env()`) → central & tenant SQLite DBs persist directly on S3 / R2 with per-tenant HKDF encryption | [`tenancy-org-switcher...litebucket-demo`](https://github.com/cole-robertson/litebucket-laravel-demo/compare/tenancy-org-switcher...litebucket-demo) |

---

## The Configuration (`src/app.rs`)

Add two crates in `Cargo.toml`:

```toml
laravel-tenanted = "0.2"
laravel-litebucket = "0.2.3"
```

Wire both in [`src/app.rs`](src/app.rs):

```rust
use laravel_litebucket::prelude::*;
use laravel_tenanted::WithTenancy;

Application::configure()
    .with_litebucket() // 1. Register the LiteBucket SQLite VFS + Artisan `sqlite:*` commands
    .with_tenancy_using(|t| {
        t.litebucket_from_env() // 2. Local SQLite in dev/tests; S3/R2 when LITEBUCKET_VFS=1
            .resolve_tenant(|req| {
                let rest = req.uri().path().strip_prefix("/orgs/")?;
                let slug = rest.split('/').next()?;
                (!slug.is_empty()).then(|| slug.to_owned())
            })
            .on_web_middleware()
            .central_connection("central")
            .auto_create(false)
            .create_table("projects", |table| {
                table.id();
                table.string("name");
                table.string("status").default("active");
                table.string("owner_email");
                table.timestamps();
            });
    })
```

### Zero Manual `tenant_id` Scoping

Inside any `/orgs/{slug}/...` handler, your models stay 100% vanilla `laravel-rust`:

```rust
// Automatically queries ONLY the active organization's isolated SQLite database (`tenant_{slug}`).
// Fails closed if called outside a tenant scope!
let projects = Project::query().order_by(Project::id.desc()).get().await?;
```

Shared auth/org registry models simply declare `#[model(connection = "central")]` and continue hitting the central database.

---

## What You Get Out of the Box

- **Structural tenant isolation:** Every organization gets its own SQLite database (`storage/tenants/{slug}/main.sqlite3` locally, `r2://<bucket>/tenants/{slug}/main` in production). Queries outside a tenant scope fail closed by default.
- **Zero-sidecar S3 / R2 durability:** `litebucket-vfs` streams 4 KB LTX frames directly to S3 / Cloudflare R2 / Laravel Cloud Object Storage with conditional CAS fencing (`If-None-Match: *`), inline L1/L2 page warming, and point-in-time recovery (`laravel sqlite:restore`).
- **Per-tenant encryption:** Set `LITEBUCKET_ENCRYPTION_KEY` and every tenant automatically derives its own HKDF-SHA256 AES-256-GCM key (`tenant_key_id={tenant}`).
- **Multi-tab safe org switching:** Tenants resolve from `/orgs/{slug}/...` with Inertia hover prefetch (`prefetch="hover"`, side-effect-free on `Purpose: prefetch`) and super-admin inspection badges.
- **Public sandbox guardrails:** Demo deployment caps workspaces (`DEMO_MAX_ORGS=25`), projects (`50/org`), and per-IP creation rates.

---

## Getting Started

You'll need [Rust](https://rustup.rs) (`1.99+`), [Node.js](https://nodejs.org), and the Laravel CLI:

```shell
curl -fsSL https://laravel.com/install.sh | sh
```

### 1. Run Locally (Local SQLite — zero external services required)

```shell
npm install
cp .env.example .env
laravel key:generate
laravel dev
```

On first boot, `EphemeralDemoBootstrapProvider` creates the central SQLite schema and seeds 3 demo accounts (`admin@example.com`, `alice@acme.test`, `bob@globex.test` — password `password`) plus 3 isolated tenant databases (`acme`, `globex`, `initech`).

### 2. Flip on S3 / Cloudflare R2 (Production / Laravel Cloud)

Set these environment variables and the exact same binary switches from local SQLite files to durable S3/R2 object storage:

```dotenv
LITEBUCKET_VFS=1
AWS_BUCKET=your-bucket-name
AWS_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
# Optional: 64-hex-char 256-bit key for client-side per-tenant AES-256-GCM encryption
LITEBUCKET_ENCRYPTION_KEY=...
```

> On **Laravel Cloud**, attaching an Object Storage bucket automatically injects the `AWS_*` / `FILESYSTEM_*` variables that `laravel-litebucket` discovers automatically — just set `LITEBUCKET_VFS=1`.

### Running Tests

```shell
cargo test
cargo clippy --all-targets -- -D warnings
npm run types:check
npm run build
```

---

## Agent Skills

`AGENTS.md` (and `CLAUDE.md`) wires coding agents to the included skills for Laravel for Rust, `laravel-tenanted`, `laravel-litebucket`, shadcn/ui, UI SDK, and React:

```shell
npx skills@latest add cole-robertson/laravel-tenanted --skill laravel-tenanted
npx skills@latest add cole-robertson/litebucket --skill laravel-litebucket
npx skills@latest add shadcn-ui/ui --skill shadcn
npx skills@latest add vercel-labs/ui --skill ui-sdk
npx skills@latest add vercel-labs/agent-skills --skill vercel-react-best-practices
```

---

## License

MIT. See [LICENSE.md](LICENSE.md); original starter kit copyright belongs to Laravel Holdings Inc. shadcn/ui components and UI SDK are MIT-licensed.
