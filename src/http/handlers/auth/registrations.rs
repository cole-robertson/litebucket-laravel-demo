use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::model::create;
use laravel::prelude::*;
use laravel::session::Session;

use crate::http::handlers::dashboard;
use crate::models::{Organization, OrganizationMembership, User};

#[laravel::input]
#[validate(anyone)]
pub struct Registration {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255), unique(User::email))]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn create() -> Page {
    inertia::render("auth/Register", ())
}

pub async fn store(
    auth: Auth<User>,
    session: Session,
    form: laravel::validation::ValidRequest<Registration>,
) -> laravel::Result<Redirect> {
    let rate_key = format!("register:{}", form.request().ip());
    laravel::rate_limit::attempt(&rate_key, laravel::rate_limit::Limit::per_minute(5)).await??;

    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
        is_super_admin: false,
    })
    .await?;

    auth.login(&user).await?;

    // Respect demo workspace cap so public signups cannot exhaust disk/object storage.
    let max_orgs: u64 = std::env::var("DEMO_MAX_ORGS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(25);
    if Organization::query().count().await? < max_orgs {
        // Collision-safe personal workspace slug (in case someone manually claimed `workspace-{id}`).
        let mut slug = format!("workspace-{}", user.id);
        let mut suffix = 2u32;
        while Organization::query()
            .filter(Organization::slug.eq(slug.as_str()))
            .exists()
            .await?
        {
            slug = format!("workspace-{}-{suffix}", user.id);
            suffix += 1;
        }
        laravel_tenanted::create(&slug).await?;

        let workspace_name = format!("{}'s Workspace", user.name);
        let workspace_slug = slug.clone();
        let user_id = user.id;
        let org = laravel::db::connection("central")?
            .transaction(async |_tx| {
                let org = create!(Organization {
                    slug: workspace_slug.as_str(),
                    name: workspace_name.as_str(),
                    plan: "starter",
                })
                .await?;

                create!(OrganizationMembership {
                    user_id,
                    organization_id: org.id,
                    role: "owner",
                })
                .await?;

                Ok(org)
            })
            .await?;

        if crate::app::litebucket_active() {
            let _ = tokio::task::spawn_blocking(laravel_litebucket::flush_staged_dbs).await;
        }

        session.put("active_org", &org.slug);
    } else {
        session.forget("active_org");
    }

    Ok(redirect!(dashboard::show))
}
