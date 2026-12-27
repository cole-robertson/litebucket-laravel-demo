use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::auth::{password_reset_links, password_resets, registrations, sessions};
use crate::http::handlers::{dashboard, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);

        route.get("/login", sessions::create);
        route.post("/login", sessions::store);

        route.get("/forgot-password", password_reset_links::create);
        route.post("/forgot-password", password_reset_links::store);

        route.get("/reset-password/{token}", password_resets::create);
        route.post("/reset-password", password_resets::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/dashboard", dashboard::show);
        route.post("/logout", sessions::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
