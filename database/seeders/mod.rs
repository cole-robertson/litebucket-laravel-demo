use laravel::db::seeder;
use laravel::model::create;

use crate::models::{Organization, OrganizationMembership, Project, User};

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    // 1. Seed 3 demo accounts in the central database:
    //    - Super Admin (can inspect & switch into EVERY organization)
    //    - Alice (Owner of Acme Corp, Member of Initech Cloud)
    //    - Bob (Owner of Globex Labs only)
    let admin = ensure_user("Cole Admin", "admin@example.com", "password", true).await?;
    let alice = ensure_user("Alice Mercer", "alice@acme.test", "password", false).await?;
    let bob = ensure_user("Bob Vance", "bob@globex.test", "password", false).await?;

    // 2. Seed 3 organizations in the central database + provision a dedicated physical SQLite DB
    //    for each organization via `laravel_tenanted::create(...)`:
    let acme = ensure_org("acme", "Acme Corp", "enterprise").await?;
    let globex = ensure_org("globex", "Globex Labs", "pro").await?;
    let initech = ensure_org("initech", "Initech Cloud", "starter").await?;

    // 3. Seed memberships (note: admin is ONLY a direct member of Acme, so switching into Globex
    //    or Initech demonstrates Super-Admin cross-org inspection!).
    ensure_membership(admin.id, acme.id, "owner").await?;
    ensure_membership(alice.id, acme.id, "owner").await?;
    ensure_membership(alice.id, initech.id, "member").await?;
    ensure_membership(bob.id, globex.id, "owner").await?;

    // 4. Seed completely separate Projects inside each organization's physical SQLite database:
    seed_org_projects(
        &acme.slug,
        &[
            ("Billing Engine v3", "active", "alice@acme.test"),
            ("EU Multi-Region Cutover", "active", "admin@example.com"),
            ("SOC2 Audit Evidence Vault", "shipped", "alice@acme.test"),
        ],
    )
    .await?;

    seed_org_projects(
        &globex.slug,
        &[
            ("Telemetry Ingestion Pipeline", "active", "bob@globex.test"),
            ("Edge SQLite Replica Pool", "paused", "bob@globex.test"),
            ("Customer Export Worker", "shipped", "bob@globex.test"),
        ],
    )
    .await?;

    seed_org_projects(
        &initech.slug,
        &[
            ("TPS Report Generator", "active", "alice@acme.test"),
            ("Legacy Mainframe Bridge", "paused", "alice@acme.test"),
        ],
    )
    .await?;

    Ok(())
}

async fn ensure_user(name: &str, email: &str, password: &str, is_super_admin: bool) -> laravel::Result<User> {
    if let Some(existing) = User::query().filter(User::email.eq(email)).first().await? {
        return Ok(existing);
    }

    create!(User {
        name,
        email,
        email_verified_at: laravel::now(),
        password,
        is_super_admin,
    })
    .await
}

async fn ensure_org(slug: &str, name: &str, plan: &str) -> laravel::Result<Organization> {
    if !laravel_tenanted::exists(slug).await? {
        laravel_tenanted::create(slug).await?;
    }

    if let Some(existing) = Organization::query()
        .filter(Organization::slug.eq(slug))
        .first()
        .await?
    {
        return Ok(existing);
    }

    create!(Organization { slug, name, plan }).await
}

async fn ensure_membership(user_id: i64, organization_id: i64, role: &str) -> laravel::Result<()> {
    let exists = OrganizationMembership::query()
        .filter(OrganizationMembership::user_id.eq(user_id))
        .filter(OrganizationMembership::organization_id.eq(organization_id))
        .exists()
        .await?;

    if !exists {
        create!(OrganizationMembership {
            user_id,
            organization_id,
            role,
        })
        .await?;
    }

    Ok(())
}

async fn seed_org_projects(slug: &str, items: &[(&str, &str, &str)]) -> laravel::Result<()> {
    laravel_tenanted::using_tenant(slug, async {
        let count = Project::query().count().await?;
        if count == 0 {
            for &(name, status, owner_email) in items {
                create!(Project {
                    name,
                    status,
                    owner_email,
                })
                .await?;
            }
        }
        Ok::<_, laravel::Error>(())
    })
    .await
}
