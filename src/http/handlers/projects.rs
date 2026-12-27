use laravel::auth::Auth;
use laravel::model::create;
use laravel::prelude::*;
use laravel_tenanted::Tenant;

use crate::http::handlers::organizations::authorize_org;
use crate::models::{Project, User};

#[laravel::input]
#[validate(anyone)]
pub struct CreateProject {
    #[validate(required, max_length(120))]
    pub name: String,
    #[serde(default = "default_status")]
    pub status: String,
}

fn default_status() -> String {
    "active".to_owned()
}

pub async fn store(
    auth: Auth<User>,
    tenant: Tenant,
    input: laravel::validation::ValidRequest<CreateProject>,
) -> laravel::Result<Redirect> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    authorize_org(&user, tenant.as_str()).await?;

    let rate_key = format!("project-create:{}", input.request().ip());
    laravel::rate_limit::attempt(&rate_key, laravel::rate_limit::Limit::per_minute(30)).await??;

    let org_dashboard = format!("/orgs/{}/dashboard", tenant.as_str());

    if Project::query().count().await? >= 50 {
        return Ok(Redirect::to(org_dashboard).with(
            "status",
            "Demo limit reached (50 projects max per organization in this ephemeral sandbox).",
        ));
    }

    let status = match input.status.as_str() {
        "active" | "paused" | "shipped" => input.status.as_str(),
        _ => "active",
    };

    // Completely vanilla laravel-rust create! — automatically writes to `tenant_{slug}`!
    create!(Project {
        name: input.name.trim(),
        status,
        owner_email: user.email.as_str(),
    })
    .await?;

    // Tenant-scoped cache automatically clears `tenant:{slug}:project_count` only.
    let _ = laravel::cache::forget("project_count").await;

    Ok(Redirect::to(org_dashboard).with("status", format!("Created project \"{}\"", input.name.trim())))
}

/// Authorize active tenant membership BEFORE loading the project from the active tenant's DB
/// (eliminating any 404/403 project-existence oracle for revoked members).
pub async fn toggle(
    auth: Auth<User>,
    tenant: Tenant,
    laravel::axum::extract::Path((_org, project_id)): laravel::axum::extract::Path<(String, i64)>,
) -> laravel::Result<Redirect> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    authorize_org(&user, tenant.as_str()).await?;

    let project = Project::query()
        .filter(Project::id.eq(project_id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let next_status = match project.status.as_str() {
        "active" => "shipped",
        "shipped" => "paused",
        _ => "active",
    };

    Project::query()
        .filter(Project::id.eq(project.id))
        .update()
        .status(next_status)
        .await?;

    Ok(Redirect::to(format!("/orgs/{}/dashboard", tenant.as_str())))
}

pub async fn destroy(
    auth: Auth<User>,
    tenant: Tenant,
    laravel::axum::extract::Path((_org, project_id)): laravel::axum::extract::Path<(String, i64)>,
) -> laravel::Result<Redirect> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    authorize_org(&user, tenant.as_str()).await?;

    let project = Project::query()
        .filter(Project::id.eq(project_id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    Project::query().filter(Project::id.eq(project.id)).delete().await?;

    let _ = laravel::cache::forget("project_count").await;

    Ok(Redirect::to(format!("/orgs/{}/dashboard", tenant.as_str()))
        .with("status", format!("Deleted project \"{}\"", project.name)))
}
