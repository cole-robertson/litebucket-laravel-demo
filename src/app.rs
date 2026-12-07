use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use laravel::container::Container;
use laravel::http::{IntoResponse, Redirect, Request};
use laravel::foundation::{Application, ApplicationBuilder, ServiceProvider};
use laravel::{inertia, model};
use laravel_litebucket::prelude::*;
use laravel_tenanted::{TenantAuthDecision, WithTenancy};

use crate::central_migrations;
use crate::http::middleware::{HandleInertiaRequests, example_middleware};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

static BOOT_ID: OnceLock<String> = OnceLock::new();

pub fn boot_id() -> &'static str {
    BOOT_ID.get_or_init(|| {
        let host = std::env::var("HOSTNAME")
            .or_else(|_| std::fs::read_to_string("/etc/hostname").map(|s| s.trim().to_string()))
            .unwrap_or_else(|_| "pod".to_string());
        let short_host: String = host
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
            .take(16)
            .collect();
        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        format!("{short_host}-{secs}")
    })
}

pub fn litebucket_active() -> bool {
    laravel_litebucket::is_cloud_mode()
        || std::env::var("LITEBUCKET_VFS")
            .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
            .unwrap_or(false)
}

pub fn bucket_label() -> String {
    for key in [
        "LITEBUCKET_BUCKET",
        "FILESYSTEM_BUCKET",
        "AWS_BUCKET",
        "S3_BUCKET",
    ] {
        if let Ok(v) = std::env::var(key) {
            let trimmed = v.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    "litebucket".to_string()
}

/// Automatically runs central schema migrations and seeds demo orgs/tenants on first boot
/// whenever the central database is empty. With LiteBucket enabled, existing data in R2/S3
/// is preserved across container stops, hibernations, and redeploys!
struct EphemeralDemoBootstrapProvider;

impl ServiceProvider for EphemeralDemoBootstrapProvider {
    async fn boot(&self, _app: &Container) -> laravel::Result<()> {
        // Initialize boot_id eagerly at startup.
        let _ = boot_id();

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
            tracing::info!("fresh central SQLite DB — applying central schema on startup");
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
            if litebucket_active() {
                let _ = tokio::task::spawn_blocking(laravel_litebucket::flush_staged_dbs).await;
            }
        } else if litebucket_active() {
            tracing::info!(
                boot_id = boot_id(),
                "hydrated existing central + tenant SQLite state directly from LiteBucket R2!"
            );
        }

        Ok(())
    }
}

pub fn configure() -> ApplicationBuilder {
    configure_with_tenant_url(None)
}

pub fn configure_with_tenant_url(tenant_url: Option<String>) -> ApplicationBuilder {
    Application::configure()
        .with_litebucket()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_tenancy_using(move |t| {
            if let Some(url) = tenant_url {
                t.database(url);
            } else if litebucket_active() {
                t.litebucket();
            }
            t.resolve_tenant(|req| {
                // Path-based tenant resolution: `/orgs/{slug}/...` (multi-tab safe!).
                let rest = req.uri().path().strip_prefix("/orgs/")?;
                let slug = rest.split('/').next()?;
                (!slug.is_empty()).then(|| slug.to_owned())
            })
            .authorize_tenant(async |req: &Request, slug: &str| {
                // Fail-closed middleware authorization runs on the central DB BEFORE opening
                // or hydrating the target tenant's SQLite/LiteBucket database.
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
