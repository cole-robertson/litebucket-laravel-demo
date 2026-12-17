use app::models::User;
use laravel::auth::ResetPasswordEmail;
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_redirected_from_the_dashboard_to_login(app: Application) {
    app.get("/dashboard").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn users_can_view_the_dashboard(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .equals("auth.user.email", user.email.as_str());

    Ok(())
}

#[laravel::test]
async fn new_users_can_register(app: Application) {
    app.post("/register")
        .form([
            ("name", "Taylor Otwell"),
            ("email", "taylor@laravel.com"),
            ("password", "password123"),
            ("password_confirmation", "password123"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    app.assert_database_has(
        "users",
        json!({ "name": "Taylor Otwell", "email": "taylor@laravel.com" }),
    )
    .connection("central")
    .await;
}

#[laravel::test]
async fn users_cannot_register_with_an_email_that_is_taken(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/register")
        .form([
            ("name", "Taylor Otwell"),
            ("email", user.email.as_str()),
            ("password", "password123"),
            ("password_confirmation", "password123"),
        ])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn users_can_log_in(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn users_cannot_log_in_with_the_wrong_password(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn login_attempts_are_throttled_after_five_failures(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    for _ in 0..5 {
        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "wrong-password")])
            .await
            .assert_invalid(&["email"]);
    }

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_too_many_requests()
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn users_can_log_out(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/logout")
        .acting_as(&user)
        .await
        .assert_redirect_to("/")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn users_can_reset_their_password(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;

    app.post("/forgot-password")
        .form([("email", user.email.as_str())])
        .await
        .assert_redirect();

    let emails = mail.queued::<ResetPasswordEmail>();
    let token = &emails[0].mailable().token;

    app.get(format!("/reset-password/{token}?email={}", user.email))
        .await
        .assert_ok()
        .assert_inertia()
        .component("auth/ResetPassword")
        .equals("email", user.email.as_str());

    app.post("/reset-password")
        .form([
            ("token", token.as_str()),
            ("email", user.email.as_str()),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect_to("/login");

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "new-password")])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn registration_supports_precognition_live_validation(app: Application) -> laravel::Result<()> {
    let existing = User::factory().create().await?;

    // Valid single field passes Precognition with 204 without touching the DB or signing in.
    app.post("/register")
        .precognitive()
        .header("Precognition-Validate-Only", "email")
        .json(json!({ "name": "", "email": "fresh@example.com", "password": "" }))
        .await
        .assert_successful_precognition();

    // Duplicate email fails with 422 (case-insensitively via #[transform(lowercase)]) and only
    // reports the requested field.
    app.post("/register")
        .precognitive()
        .header("Precognition-Validate-Only", "email")
        .json(json!({
            "name": "",
            "email": existing.email.to_uppercase(),
            "password": ""
        }))
        .await
        .assert_status(422)
        .assert_invalid(&["email"])
        .assert_valid(&["name", "password"]);

    // Even a complete valid payload under Precognition returns 204 without running the handler.
    app.post("/register")
        .precognitive()
        .json(json!({
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "password123",
            "password_confirmation": "password123"
        }))
        .await
        .assert_successful_precognition();

    assert_eq!(User::query().count().await?, 1);
    app.get("/dashboard").await.assert_redirect_to("/login");

    Ok(())
}
