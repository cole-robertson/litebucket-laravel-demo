use laravel::model::model;
use laravel::time::Timestamp;

/// Completely ordinary `laravel-rust` model — zero `organization_id` column, zero tenancy wrappers.
/// Automatically stored inside the active organization's physical SQLite database.
#[model]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub status: String,
    pub owner_email: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
