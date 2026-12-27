# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend built with shadcn/ui components on the UI SDK base (`@ui-sdk/react` primitives, not Radix). It ships registration, login, logout, and password reset.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource (`auth/` holds sessions, registrations, and password resets).
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components (`auth/` holds the login, registration, and password reset pages).
- `resources/js/layouts/` — `AppLayout` (shadcn sidebar with inset main) and `AuthLayout`.
- `resources/js/components/` — `ui/` holds the shadcn/ui components (add more with `npx shadcn@latest add <name>`); `form-field.tsx` holds the Inertia form fields.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, models, validation, queues, and Rust idioms.
- `testing-laravel-rust-apps` — Writing feature tests, faking subsystems, and testing jobs, listeners, and scheduled tasks directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `laravel-tenanted` — Structural database-per-tenant multi-tenancy, org switchers, central vs. tenant models, fail-closed safety, and `TempTenants` testing (`npx skills@latest add cole-robertson/laravel-tenanted --skill laravel-tenanted`).
- `laravel-litebucket` — Durable SQLite on S3, Cloudflare R2, and Laravel Cloud Object Storage, `t.litebucket()` / `t.litebucket_from_env()`, per-tenant HKDF encryption, PITR, and `sqlite:*` Artisan commands (`npx skills@latest add cole-robertson/litebucket --skill laravel-litebucket`).

For the frontend, also follow these official skills if they're installed:

- `shadcn` (`npx skills@latest add shadcn-ui/ui --skill shadcn`) — adding, composing and theming shadcn/ui components.
- `ui-sdk` (`npx skills@latest add vercel-labs/ui --skill ui-sdk`) — the UI SDK primitives under them. Without it, read `node_modules/@ui-sdk/react/docs/llms.txt`, which matches the installed version.
- `vercel-react-best-practices` (`npx skills@latest add vercel-labs/agent-skills --skill vercel-react-best-practices`) — React performance patterns.
