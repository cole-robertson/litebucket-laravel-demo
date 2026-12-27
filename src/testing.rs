use std::sync::atomic::{AtomicU64, Ordering};

use laravel::Application;
use laravel::foundation::ApplicationBuilder;

static TEST_SEQ: AtomicU64 = AtomicU64::new(0);

/// Create a fresh application for tests, reading `.env.testing` or `.env` with the overrides below.
pub fn create() -> Application {
    configure().create()
}

pub fn configure() -> ApplicationBuilder {
    let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let root = std::env::temp_dir().join(format!(
        "laravel-rust-shadcn-test-{}-{}-{seq}",
        std::process::id(),
        nanos
    ));
    let _ = std::fs::create_dir_all(&root);

    let central_url = format!("sqlite://{}/central.sqlite3?mode=rwc", root.display());
    let tenant_template = format!("sqlite://{}/tenants/{{tenant}}/main.sqlite3?mode=rwc", root.display());

    crate::app::configure_with_tenant_url(Some(tenant_template))
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([
            ("APP_ENV", "testing"),
            ("APP_DEBUG", "true"),
            ("BCRYPT_ROUNDS", "4"),
            ("BROADCAST_CONNECTION", "discard"),
            ("DB_CONNECTION", "central"),
            ("CENTRAL_DATABASE_URL", central_url.as_str()),
            ("CACHE_STORE", "memory"),
            ("FEATURE_STORE", "memory"),
            ("INERTIA_SSR", "false"),
            ("MAIL_MAILER", "log"),
            ("OTEL_SDK_DISABLED", "true"),
            ("QUEUE_CONNECTION", "sync"),
            ("SEARCH_ENGINE", "database"),
            ("SESSION_DRIVER", "memory"),
            ("SMS_SENDER", "log"),
            ("WORKFLOW_STORE", "memory"),
        ])
        .refresh_database()
}
