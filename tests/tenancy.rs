use app::models::{Organization, OrganizationMembership, Project, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn org_switcher_isolates_tenant_databases_and_enforces_super_admin(
    app: Application,
) -> laravel::Result<()> {
    let admin = create!(User::factory().super_admin() {
        name: "Admin",
        email: "admin@example.com",
        password: "password",
    })
    .await?;

    let alice = create!(User::factory() {
        name: "Alice",
        email: "alice@acme.test",
        password: "password",
    })
    .await?;

    laravel_tenanted::create("acme").await?;
    laravel_tenanted::create("globex").await?;

    let acme = create!(Organization {
        slug: "acme",
        name: "Acme Corp",
        plan: "enterprise",
    })
    .await?;
    let _globex = create!(Organization {
        slug: "globex",
        name: "Globex Labs",
        plan: "pro",
    })
    .await?;

    create!(OrganizationMembership {
        user_id: admin.id,
        organization_id: acme.id,
        role: "owner",
    })
    .await?;
    create!(OrganizationMembership {
        user_id: alice.id,
        organization_id: acme.id,
        role: "owner",
    })
    .await?;

    laravel_tenanted::using_tenant("acme", async {
        create!(Project {
            name: "Acme Secret Project",
            status: "active",
            owner_email: "alice@acme.test",
        })
        .await?;
        Ok::<_, laravel::Error>(())
    })
    .await?;

    laravel_tenanted::using_tenant("globex", async {
        create!(Project {
            name: "Globex Confidential",
            status: "active",
            owner_email: "bob@globex.test",
        })
        .await?;
        Ok::<_, laravel::Error>(())
    })
    .await?;

    // Unauthenticated guests are redirected to `/login` by `.authorize_tenant(...)`
    // before the tenant database is ever opened.
    app.get("/orgs/acme/dashboard")
        .await
        .assert_redirect_to("/login");

    // Visiting `/dashboard` redirects Alice straight to her default org URL `/orgs/acme/dashboard`.
    app.get("/dashboard")
        .acting_as(&alice)
        .await
        .assert_redirect_to("/orgs/acme/dashboard");

    // Regular member Alice sees Acme's project on `/orgs/acme/dashboard` and CANNOT access Globex (403).
    app.get("/orgs/acme/dashboard")
        .acting_as(&alice)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .equals("tenancyInfo.orgSlug", "acme")
        .equals("projects.0.name", "Acme Secret Project");

    app.get("/orgs/globex/dashboard")
        .acting_as(&alice)
        .await
        .assert_forbidden();

    app.post("/organizations/switch")
        .acting_as(&alice)
        .form([("slug", "globex")])
        .await
        .assert_forbidden();

    // Super Admin CAN switch into Globex AND access both `/orgs/acme/dashboard` and
    // `/orgs/globex/dashboard` independently (multi-tab isolation!).
    app.post("/organizations/switch")
        .acting_as(&admin)
        .form([("slug", "globex")])
        .await
        .assert_redirect_to("/orgs/globex/dashboard");

    app.get("/orgs/globex/dashboard")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .equals("tenancyInfo.orgSlug", "globex")
        .equals("tenancyInfo.isSuperAdminView", true)
        .equals("projects.0.name", "Globex Confidential");

    app.get("/orgs/acme/dashboard")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .equals("tenancyInfo.orgSlug", "acme")
        .equals("tenancyInfo.isSuperAdminView", false)
        .equals("projects.0.name", "Acme Secret Project");

    // Nonexistent project IDs return 404 via Project::find_or_fail.
    app.post("/orgs/acme/projects/999999/toggle")
        .acting_as(&alice)
        .await
        .assert_not_found();

    app.delete("/orgs/acme/projects/999999")
        .acting_as(&alice)
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn organizations_and_projects_support_precognition_live_validation(
    app: Application,
) -> laravel::Result<()> {
    let alice = create!(User::factory() {
        name: "Alice",
        email: "alice@acme.test",
        password: "password",
    })
    .await?;

    laravel_tenanted::create("acme").await?;
    let acme = create!(Organization {
        slug: "acme",
        name: "Acme Corp",
        plan: "enterprise",
    })
    .await?;
    create!(OrganizationMembership {
        user_id: alice.id,
        organization_id: acme.id,
        role: "owner",
    })
    .await?;

    // Available org slug passes single-field Precognition without creating the org.
    app.post("/organizations")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "slug")
        .json(json!({ "name": "", "slug": "stark", "plan": "pro" }))
        .await
        .assert_successful_precognition();

    // Duplicate org slug (including uppercase input) fails with 422 on slug only.
    app.post("/organizations")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "slug")
        .json(json!({ "name": "", "slug": "ACME", "plan": "pro" }))
        .await
        .assert_status(422)
        .assert_invalid(&["slug"])
        .assert_valid(&["name", "plan"]);

    // Reserved/invalid tenant slug fails custom TenantSlug validation with 422.
    app.post("/organizations")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "slug")
        .json(json!({ "name": "Central", "slug": "central", "plan": "pro" }))
        .await
        .assert_status(422)
        .assert_invalid(&["slug"])
        .assert_valid(&["name", "plan"]);

    // Invalid plan fails one_of validation with 422.
    app.post("/organizations")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "plan")
        .json(json!({ "name": "", "slug": "", "plan": "mega" }))
        .await
        .assert_status(422)
        .assert_invalid(&["plan"])
        .assert_valid(&["name", "slug"]);

    // Complete valid org payload passes Precognition without running the handler or inserting rows.
    app.post("/organizations")
        .acting_as(&alice)
        .precognitive()
        .json(json!({ "name": "Stark Industries", "slug": "stark", "plan": "enterprise" }))
        .await
        .assert_successful_precognition();

    assert_eq!(Organization::query().count().await?, 1);

    // Tenant-scoped project Precognition: valid name returns 204 and writes nothing.
    app.post("/orgs/acme/projects")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "name")
        .json(json!({ "name": "Apollo", "status": "active" }))
        .await
        .assert_successful_precognition();

    // Blank project name returns 422 on name only.
    app.post("/orgs/acme/projects")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "name")
        .json(json!({ "name": "", "status": "invalid" }))
        .await
        .assert_status(422)
        .assert_invalid(&["name"])
        .assert_valid(&["status"]);

    // Invalid project status returns 422 on status only.
    app.post("/orgs/acme/projects")
        .acting_as(&alice)
        .precognitive()
        .header("Precognition-Validate-Only", "status")
        .json(json!({ "name": "", "status": "archived" }))
        .await
        .assert_status(422)
        .assert_invalid(&["status"])
        .assert_valid(&["name"]);

    // Complete valid project payload under Precognition returns 204 without inserting a project.
    app.post("/orgs/acme/projects")
        .acting_as(&alice)
        .precognitive()
        .json(json!({ "name": "Apollo", "status": "active" }))
        .await
        .assert_successful_precognition();

    let project_count = laravel_tenanted::using_tenant("acme", async {
        Project::query().count().await
    })
    .await?;
    assert_eq!(project_count, 0);

    Ok(())
}
