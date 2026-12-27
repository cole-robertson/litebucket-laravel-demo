# Laravel Rust + React + shadcn/ui starter kit

Based on shadcn's official [laravel-starter-kits (`rust-react`)](https://github.com/shadcn/laravel-starter-kits/tree/main/rust-react) UI SDK baseline and Laravel's [laravel-rust-flux-react](https://github.com/laravel/laravel-rust-flux-react) auth/dashboard flows, running on **`laravel-rust 0.2`**.

A full Laravel for Rust starter kit with registration, login, logout, password reset, flash toasts, and a responsive sidebar dashboard, built on Inertia, React, and shadcn's official UI SDK component layer (`npx shadcn add shadcn/laravel-starter-kits/rust-react`).

## What's in this kit

- **Official shadcn UI SDK baseline:** `components.json`, `resources/css/app.css` (`@import '@ui-sdk/core/layer.css'`), `hooks/use-flash-toast.ts`, `hooks/use-mobile.tsx`, and all 26 UI SDK components in `resources/js/components/ui/` come directly from [`shadcn/laravel-starter-kits/rust-react`](https://github.com/shadcn/laravel-starter-kits/tree/main/rust-react) (plus `field`, `input-group`, and `textarea` for Inertia auth forms).
- **UI SDK base:** components wrap `@ui-sdk/react` primitives (`0.1.0-beta.24`) instead of Radix. Compose with the `render` prop (`<Button render={<Link href="/dashboard" />}>`), not `asChild`.
- **Auth & Sidebar Shell:** full `Login`, `Register`, `ForgotPassword`, `ResetPassword`, `AuthLayout`, `AppLayout`, and `Dashboard` wired to `laravel-rust 0.2` session auth + `<Toaster />` flash toasts.
- **Forms:** `resources/js/components/form-field.tsx` has `TextField`, `PasswordField` and `SubmitButton` for Inertia `<Form>`s. Fields show the server's validation error for their `name` and set `aria-invalid`; the submit button shows a spinner while the form processes.
- **Branches:**
  - `main`: clean `laravel-rust 0.2` + `shadcn/laravel-starter-kits/rust-react` + Auth + Dashboard baseline.
  - `tenancy-org-switcher`: adds database-per-tenant org switcher & super-admin inspection via [`laravel-tenanted 0.2`](https://tenanted.dev).
  - `litebucket-demo`: adds durable S3/R2 SQLite with per-tenant HKDF encryption via [`laravel-rust-litebucket 0.2`](https://litebucket.dev).

## Agent skills

The kit is set up for coding agents. `AGENTS.md` (and `CLAUDE.md`, which includes it) points them at these skills:

- **Laravel for Rust**, shipped in `.agents/skills/` from [the official kit](https://github.com/laravel/laravel-rust-flux-react/tree/main/.agents/skills):
  - [`writing-laravel-rust-apps`](.agents/skills/writing-laravel-rust-apps/SKILL.md): finds the installed framework's Markdown docs, handlers, models, validation and queues.
  - [`testing-laravel-rust-apps`](.agents/skills/testing-laravel-rust-apps/SKILL.md): feature tests, fakes and direct tests.
  - [`inertia-frontend`](.agents/skills/inertia-frontend/SKILL.md): Inertia v3, React and TypeScript pages. Adapted here for shadcn/ui.
- **shadcn/ui**: the official [`shadcn` skill](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) teaches agents the CLI, composition rules, forms and theming.
- **UI SDK**: the official [`ui-sdk` skill](https://github.com/vercel-labs/ui/tree/main/packages/core/skills/ui-sdk) covers the primitives under the components: parts, the `render` prop, state attributes, menus, popups and forms. UI SDK also ships its docs as Markdown in the package (`node_modules/@ui-sdk/react/docs/llms.txt`), matched to the installed version.
- **React**: Vercel's [`vercel-react-best-practices`](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) skill.

Install all three with:

```shell
npx skills@latest add shadcn-ui/ui --skill shadcn
npx skills@latest add vercel-labs/ui --skill ui-sdk
npx skills@latest add vercel-labs/agent-skills --skill vercel-react-best-practices
```

**Verified** with Rust 1.99.1 and Postgres 18:
- `cargo test`, `cargo fmt --check` and `cargo clippy -D warnings` pass.
- `tsc`, `vp check` and `vp build` pass.
- A Playwright run (register, log out, log in with a wrong then right password, reset a password, the phone sidebar and user menu, axe) passes. The Playwright specs aren't included in this repo.

## Getting Started

You'll need [Rust](https://rustup.rs), [Node.js](https://nodejs.org), and the new Laravel CLI. Install the CLI on macOS or Linux:

```shell
curl -fsSL https://laravel.com/install.sh | sh
```

On Windows, run the PowerShell installer instead:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

Open a new terminal, and check that `laravel --version` prints `Laravel CLI`. If you use [Laravel Herd](https://herd.laravel.com), which ships its own `laravel` command, make sure `~/.laravel/bin` comes first on your `PATH`.

Then, from the project's directory, install the frontend dependencies, create your `.env` file and application key, set up the database, and start the server, queue worker, and Vite together:

```shell
npm install
cp .env.example .env
laravel key:generate
laravel migrate:fresh
laravel dev
```

The application uses PostgreSQL by default. Before migrating, point `DATABASE_URL` in your `.env` file at an existing database.

## Learning Laravel for Rust

Laravel for Rust has extensive and thorough [documentation](https://laravel.com/rust/docs), making it a breeze to get started with the framework. If you're new to Laravel for Rust, start with the [installation guide](https://laravel.com/rust/docs/installation).

## License

MIT. See `LICENSE.md`; the original copyright is Laravel Holdings Inc. shadcn/ui components and UI SDK are MIT-licensed.
