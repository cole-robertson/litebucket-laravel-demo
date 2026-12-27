use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::organizations::accessible_orgs;
use crate::models::User;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        let tenancy = if let Some(ref u) = user {
            let organizations = accessible_orgs(u).await?;
            let active_slug = laravel_tenanted::current()
                .or_else(|| request.session().ok().and_then(|s| s.get::<String>("active_org")));

            let active_org = active_slug
                .as_deref()
                .and_then(|slug| organizations.iter().find(|o| o.slug == slug))
                .or_else(|| organizations.iter().find(|o| o.is_member))
                .or_else(|| organizations.first())
                .cloned();

            let is_super_admin_view =
                u.is_super_admin && active_org.as_ref().map(|org| !org.is_member).unwrap_or(false);

            json!({
                "activeOrg": active_org,
                "organizations": organizations,
                "isSuperAdmin": u.is_super_admin,
                "isSuperAdminView": is_super_admin_view,
            })
        } else {
            serde_json::Value::Null
        };

        Ok(props! {
            name => laravel::config().app.name.clone(),
            auth => json!({ "user": user }),
            tenancy => tenancy,
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
