use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::validation::ValidRequest;

use crate::http::handlers::dashboard;
use crate::http::handlers::organizations::default_org_for;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("auth/Login", ())
}

pub async fn store(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    auth.attempt(&login.email, &login.password)
        .remember(login.remember)
        .await?;

    if let Ok(session) = login.request().session() {
        if let Some(user) = auth.user().await?
            && let Some(org) = default_org_for(&user).await?
        {
            session.put("active_org", &org.slug);
        } else {
            session.forget("active_org");
        }
    }

    Ok(Redirect::intended(dashboard::show, ()))
}

pub async fn destroy(auth: Auth<User>, session: laravel::session::Session) -> laravel::Result<Redirect> {
    session.forget("active_org");
    auth.logout().await?;

    Ok(Redirect::to("/"))
}
