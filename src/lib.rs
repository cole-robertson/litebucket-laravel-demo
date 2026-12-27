mod app;
pub mod config;
mod console;
pub mod events;
pub mod http;
pub mod listeners;
pub mod models;
pub mod routes;
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
#[allow(clippy::duplicate_mod)]
#[path = "../database/migrations"]
pub(crate) mod central_migrations {
    #[path = "0001_01_01_000001_create_cache_table.rs"]
    pub mod cache;
    #[path = "0001_01_01_000002_create_jobs_table.rs"]
    pub mod jobs;
    #[path = "0001_01_01_000003_create_organizations_table.rs"]
    pub mod organizations;
    #[path = "0001_01_01_000000_create_users_table.rs"]
    pub mod users;
}
pub mod testing;

pub use app::{configure, create};
