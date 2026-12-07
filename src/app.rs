use laravel::container::Container;
use laravel::foundation::{Application, ApplicationBuilder, ServiceProvider};
use laravel::http::{IntoResponse, Redirect, Request};
use laravel::{inertia, model};
use laravel_tenanted::{TenantAuthDecision, WithTenancy};

use crate::central_migrations;
use crate::http::middleware::{HandleInertiaRequests, example_middleware};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

/// Automatically runs central schema migrations and seeds demo orgs/tenants on ephemeral container
/// boot (e.g. Laravel Cloud cold starts / scale-to-zero wakes) whenever the central database is
/// empty. Skipped in `APP_ENV=testing` or when `DEMO_AUTO_SEED=false`.
struct EphemeralDemoBootstrapProvider;

impl ServiceProvider for EphemeralDemoBootstrapProvider {
    async fn boot(&self, _app: &Container) -> laravel::Result<()> {
        if laravel::config().app.env.as_str() == "testing" {
            return Ok(());
        }
        if std::env::var("DEMO_AUTO_SEED")
            .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "0" | "false" | "no"))
            .unwrap_or(false)
        {
            return Ok(());
        }

        let connection = laravel::db::connection("central")?;
        if !connection.schema().has_table("users").await? {
            tracing::info!("fresh ephemeral central SQLite DB — applying central schema on startup");
            let mut tx = connection.begin().await?;
            central_migrations::users::migrate(&mut tx).await?;
            central_migrations::cache::migrate(&mut tx).await?;
            central_migrations::jobs::migrate(&mut tx).await?;
            central_migrations::organizations::migrate(&mut tx).await?;
            tx.commit().await?;
        }

        if User::query().count().await? == 0 {
            tracing::info!("empty central database detected — seeding demo personas & tenant DBs");
            crate::seeders::database().await?;
        }

        Ok(())
    }
}

pub fn configure() -> ApplicationBuilder {
    configure_with_tenant_url(None)
}

pub fn configure_with_tenant_url(tenant_url: Option<String>) -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_tenancy_using(|t| {
            if let Some(url) = tenant_url {
                t.database(url);
            }
            t.resolve_tenant(|req| {
                // Path-based tenant resolution: `/orgs/{slug}/...` (multi-tab safe!).
                let rest = req.uri().path().strip_prefix("/orgs/")?;
                let slug = rest.split('/').next()?;
                (!slug.is_empty()).then(|| slug.to_owned())
            })
            .authorize_tenant(async |req: &Request, slug: &str| {
                // Fail-closed middleware authorization runs on the central DB BEFORE opening
                // the target tenant's database.
                let Some(user) = req.user::<User>().await? else {
                    return Ok(TenantAuthDecision::Respond(
                        Redirect::to("/login").into_response(),
                    ));
                };
                crate::http::handlers::organizations::authorize_org(&user, slug).await?;
                Ok::<_, laravel::Error>(TenantAuthDecision::Allow)
            })
            .on_web_middleware()
            .central_connection("central")
                .auto_create(false)
                .allow_untenanted_cache()
                .cleanup_storage_disk("local")
                .create_table("projects", |table| {
                    table.id();
                    table.string("name");
                    table.string("status").default("active");
                    table.string("owner_email");
                    table.timestamps();
                });
        })
        .with_providers(|providers| {
            providers.add(EphemeralDemoBootstrapProvider);
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            // Trust local loopback reverse proxies (Tailscale Serve, Caddy, Nginx) so
            // `X-Forwarded-Proto: https` preserves HTTPS redirects; plus any `TRUSTED_PROXIES`.
            // Laravel Cloud's proxy headers are trusted automatically by `laravel-rust`.
            let mut proxies: Vec<String> = vec!["127.0.0.1/32".into(), "::1/128".into()];
            if let Ok(extra) = std::env::var("TRUSTED_PROXIES") {
                proxies.extend(
                    extra
                        .split(',')
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_owned),
                );
            }
            let _ = middleware.try_trust_proxies(proxies);
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
