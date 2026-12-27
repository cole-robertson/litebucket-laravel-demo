use laravel::inertia::{self, Page};

#[laravel::auth::page(home)]
pub async fn show() -> Page {
    inertia::render("Dashboard", ())
}
