use laravel::model::model;
use laravel::time::Timestamp;

#[model(connection = "central")]
pub struct Organization {
    pub id: i64,
    pub slug: String,
    pub name: String,
    pub plan: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model(connection = "central")]
pub struct OrganizationMembership {
    pub id: i64,
    pub user_id: i64,
    pub organization_id: i64,
    pub role: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
