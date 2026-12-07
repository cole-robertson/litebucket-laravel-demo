use std::path::Path;

use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

fn env_litebucket_enabled(env: &Env) -> bool {
    laravel_litebucket::is_cloud_mode()
        || env
            .get::<String>("DATABASE_URL")
            .is_some_and(|u| u.trim().to_ascii_lowercase().starts_with("litebucket://"))
        || env
            .get::<String>("DB_CONNECTION")
            .is_some_and(|v| v.trim().eq_ignore_ascii_case("litebucket"))
        || env
            .get::<String>("LITEBUCKET_VFS")
            .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
            .unwrap_or(false)
}

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    let central_url = env
        .get::<String>("CENTRAL_DATABASE_URL")
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| {
            if env_litebucket_enabled(env) {
                laravel_litebucket::database_url_strict("central/main")
            } else {
                "sqlite://storage/database/central.sqlite3?mode=rwc".to_owned()
            }
        });

    if !central_url.contains("vfs=litebucket")
        && let Some(path) = central_url
            .strip_prefix("sqlite://")
            .filter(|rest| !rest.starts_with("file:"))
            .and_then(|rest| rest.split('?').next())
        && let Some(parent) = Path::new(path).parent()
        && !parent.as_os_str().is_empty()
    {
        let _ = std::fs::create_dir_all(parent);
    }

    if env
        .get::<String>("DB_CONNECTION")
        .filter(|value| !value.trim().is_empty())
        .is_none()
    {
        database.default = "central".to_owned();
    }

    database
        .add_connection("central", ConnectionConfig::new(central_url))
        .add_connection(
            "postgres",
            ConnectionConfig::new("postgres://postgres@127.0.0.1/laravel"),
        )
        .apply_env(env);

    database
}
