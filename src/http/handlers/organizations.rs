use std::collections::HashMap;

use laravel::auth::Auth;
use laravel::model::create;
use laravel::prelude::*;
use laravel::session::Session;
use serde::Serialize;

use crate::http::handlers::dashboard;
use crate::models::{Organization, OrganizationMembership, User};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrgSummary {
    pub id: i64,
    pub slug: String,
    pub name: String,
    pub plan: String,
    pub role: Option<String>,
    pub is_member: bool,
}

#[laravel::input]
#[validate(anyone)]
pub struct SwitchOrganization {
    #[validate(required)]
    pub slug: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct CreateOrganization {
    #[validate(required, max_length(80))]
    pub name: String,
    #[validate(required, max_length(40))]
    pub slug: String,
    #[serde(default = "default_plan")]
    pub plan: String,
}

fn default_plan() -> String {
    "pro".to_owned()
}

pub async fn accessible_orgs(user: &User) -> laravel::Result<Vec<OrgSummary>> {
    let memberships: Vec<OrganizationMembership> = OrganizationMembership::query()
        .filter(OrganizationMembership::user_id.eq(user.id))
        .get()
        .await?;

    let role_by_org: HashMap<i64, String> = memberships.into_iter().map(|m| (m.organization_id, m.role)).collect();

    let orgs: Vec<Organization> = if user.is_super_admin {
        Organization::query().order_by(Organization::name).get().await?
    } else if role_by_org.is_empty() {
        Vec::new()
    } else {
        let ids: Vec<i64> = role_by_org.keys().copied().collect();
        Organization::query()
            .filter(Organization::id.is_in(ids))
            .order_by(Organization::name)
            .get()
            .await?
    };

    Ok(orgs
        .into_iter()
        .map(|org| {
            let role = role_by_org.get(&org.id).cloned();
            let is_member = role.is_some();
            OrgSummary {
                id: org.id,
                slug: org.slug,
                name: org.name,
                plan: org.plan,
                role,
                is_member,
            }
        })
        .collect())
}

pub async fn authorize_org(user: &User, slug: &str) -> laravel::Result<(Organization, bool)> {
    let clean = laravel_tenanted::sanitize_tenant_id(slug)?;
    let Some(org) = Organization::query()
        .filter(Organization::slug.eq(clean.as_str()))
        .first()
        .await?
    else {
        return Err(laravel::abort(404));
    };

    let is_member = OrganizationMembership::query()
        .filter(OrganizationMembership::user_id.eq(user.id))
        .filter(OrganizationMembership::organization_id.eq(org.id))
        .exists()
        .await?;

    if !is_member && !user.is_super_admin {
        return Err(laravel::abort(403));
    }

    Ok((org, is_member))
}

pub async fn default_org_for(user: &User) -> laravel::Result<Option<OrgSummary>> {
    let orgs = accessible_orgs(user).await?;
    // Prefer an org the user is a direct member of, otherwise first org (for super-admins).
    if let Some(member_org) = orgs.iter().find(|o| o.is_member) {
        return Ok(Some(member_org.clone()));
    }
    Ok(orgs.into_iter().next())
}

pub async fn switch(
    auth: Auth<User>,
    session: Session,
    Valid(input): Valid<SwitchOrganization>,
) -> laravel::Result<Redirect> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    let (org, is_member) = authorize_org(&user, &input.slug).await?;

    session.put("active_org", &org.slug);

    let message = if is_member {
        format!("Switched workspace to {}", org.name)
    } else {
        format!("Inspecting {} as Super Admin", org.name)
    };

    Ok(Redirect::to(format!("/orgs/{}/dashboard", org.slug)).with("status", message))
}

pub async fn store(
    auth: Auth<User>,
    session: Session,
    input: laravel::validation::ValidRequest<CreateOrganization>,
) -> laravel::Result<Redirect> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;

    let rate_key = format!("org-create:{}", input.request().ip());
    laravel::rate_limit::attempt(&rate_key, laravel::rate_limit::Limit::per_minute(10)).await??;

    let max_orgs: u64 = std::env::var("DEMO_MAX_ORGS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(25);
    if Organization::query().count().await? >= max_orgs {
        return Ok(redirect!(dashboard::show).with(
            "status",
            format!("Demo limit reached ({max_orgs} organizations max in this ephemeral sandbox)."),
        ));
    }

    let slug = laravel_tenanted::sanitize_tenant_id(&input.slug)?;

    if Organization::query()
        .filter(Organization::slug.eq(slug.as_str()))
        .exists()
        .await?
    {
        return Err(laravel::abort(422));
    }

    let plan = match input.plan.as_str() {
        "starter" | "pro" | "enterprise" => input.plan.as_str(),
        _ => "pro",
    };

    // Provision & migrate the new organization's isolated SQLite database first.
    laravel_tenanted::create(&slug).await?;

    let org = create!(Organization {
        slug: slug.as_str(),
        name: input.name.trim(),
        plan,
    })
    .await?;

    create!(OrganizationMembership {
        user_id: user.id,
        organization_id: org.id,
        role: "owner",
    })
    .await?;

    session.put("active_org", &org.slug);

    Ok(Redirect::to(format!("/orgs/{}/dashboard", org.slug)).with(
        "status",
        format!(
            "Created {} (provisioned storage/tenants/{}/main.sqlite3)",
            org.name, org.slug
        ),
    ))
}
