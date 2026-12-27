use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::session::Session;
use laravel_tenanted::Tenant;
use serde_json::json;

use crate::http::handlers::organizations::{authorize_org, default_org_for};
use crate::models::{Project, User};

/// Entry route (`/dashboard`): redirects to the user's active or default organization URL
/// (`/orgs/{slug}/dashboard`), or renders the empty onboarding dashboard if the user has no orgs.
#[laravel::auth::page(home)]
pub async fn show(auth: Auth<User>, session: Session) -> laravel::Result<Response> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;

    if let Some(saved) = session.get::<String>("active_org")
        && let Ok((org, _)) = authorize_org(&user, &saved).await
    {
        return Ok(Redirect::to(format!("/orgs/{}/dashboard", org.slug)).into_response());
    }

    if let Some(default_org) = default_org_for(&user).await? {
        session.put("active_org", &default_org.slug);
        return Ok(Redirect::to(format!("/orgs/{}/dashboard", default_org.slug)).into_response());
    }

    Ok(inertia::render(
        "Dashboard",
        props! {
            projects => Vec::<Project>::new(),
            tenancyInfo => serde_json::Value::Null,
        },
    )
    .into_response())
}

/// Organization-scoped dashboard (`/orgs/{org}/dashboard`): tenant database is resolved directly
/// from the URL path by `ResolveTenantMiddleware` so multiple tabs stay independently isolated!
pub async fn show_org(
    auth: Auth<User>,
    session: Session,
    tenant: Tenant,
    headers: laravel::axum::http::HeaderMap,
) -> laravel::Result<Page> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    let (org, is_member) = authorize_org(&user, tenant.as_str()).await?;

    let is_prefetch = headers
        .get("purpose")
        .or_else(|| headers.get("sec-purpose"))
        .and_then(|v| v.to_str().ok())
        .map(|v| v.to_ascii_lowercase().contains("prefetch"))
        .unwrap_or(false);

    // Remember as default for future `/dashboard` visits (never overrides another tab's URL,
    // and never mutates session state during speculative Inertia hover prefetches!).
    if !is_prefetch && session.get::<String>("active_org").as_deref() != Some(org.slug.as_str()) {
        session.put("active_org", &org.slug);
    }

    let projects = Project::query().order_by(Project::id.desc()).get().await?;
    let connection_name = laravel_tenanted::connection_name().unwrap_or_else(|| format!("tenant_{}", org.slug));
    let stats = laravel_tenanted::manager().await?.stats();
    let durable = crate::app::litebucket_active();
    let bucket = crate::app::bucket_label();
    let expected_prefix = format!("tenants/{}/main", org.slug);
    let lb_stats = laravel_litebucket::all_open_dbs_stats()
        .into_iter()
        .find(|s| s.prefix == expected_prefix);

    let db_path = if durable {
        format!("r2://{bucket}/{expected_prefix}")
    } else {
        format!("storage/tenants/{}/main.sqlite3", org.slug)
    };

    Ok(inertia::render(
        "Dashboard",
        props! {
            projects => projects,
            tenancyInfo => json!({
                "orgSlug": org.slug,
                "orgName": org.name,
                "orgPlan": org.plan,
                "connection": connection_name,
                "dbPath": db_path,
                "cacheNamespace": format!("tenant:{}:*", org.slug),
                "storagePrefix": format!("tenants/{}/", org.slug),
                "poolOpen": stats.open_tenants,
                "poolMax": stats.max_open_tenants,
                "evictions": stats.total_evictions,
                "isSuperAdminView": user.is_super_admin && !is_member,
                "litebucket": if durable {
                    json!({
                        "durable": true,
                        "bucket": bucket,
                        "bootId": crate::app::boot_id(),
                        "txid": lb_stats.as_ref().map(|s| s.current_txid).unwrap_or(0),
                        "commitPages": lb_stats.as_ref().map(|s| s.commit_pages).unwrap_or(0),
                        "encrypted": std::env::var("LITEBUCKET_ENCRYPTION_KEY")
                            .map(|v| !v.trim().is_empty())
                            .unwrap_or(false),
                        "s3Gets": lb_stats.as_ref().map(|s| s.s3.get_requests).unwrap_or(0),
                        "s3Puts": lb_stats.as_ref().map(|s| s.s3.put_requests).unwrap_or(0),
                    })
                } else {
                    serde_json::Value::Null
                },
            }),
        },
    ))
}

/// Live 1-PUT Virtual CoW Branch demonstration (`POST /orgs/{org}/branch-preview`):
/// forks the active organization's encrypted R2 SQLite database with 0 chunk copies, writes a
/// preview project strictly inside the branch, verifies primary isolation, and shreds the branch
/// (releasing its parent GC pin marker) so zero sandbox R2 objects leak.
pub async fn branch_preview(
    auth: Auth<User>,
    tenant: Tenant,
    req: laravel::http::Request,
) -> laravel::Result<Response> {
    let user: User = auth.user().await?.ok_or_else(|| laravel::abort(401))?;
    authorize_org(&user, tenant.as_str()).await?;

    let rate_key = format!("branch-preview:{}", req.ip());
    laravel::rate_limit::attempt(&rate_key, laravel::rate_limit::Limit::per_minute(12)).await??;

    if !crate::app::litebucket_active() {
        return Ok(Json(json!({
            "ok": false,
            "error": "Live 1-PUT CoW branching requires LiteBucket R2/S3 cloud mode."
        }))
        .into_response());
    }

    let slug = tenant.as_str().to_owned();
    let src_prefix = format!("tenants/{slug}/main");
    let primary_projects = Project::query().count().await?;
    let user_email = user.email.clone();

    let result = tokio::task::spawn_blocking(move || -> Result<serde_json::Value, String> {
        use std::sync::Arc;
        use std::time::{Instant, SystemTime, UNIX_EPOCH};

        let total_t0 = Instant::now();
        let _ = laravel_litebucket::flush_prefix(&src_prefix);

        let cfg = litebucket_cas::S3Config::from_env().map_err(|e| e.to_string())?;
        let client = litebucket_cas::BlockingS3Client::new(cfg).map_err(|e| e.to_string())?;
        let store: Arc<dyn litebucket_cas::BlockingObjectStore> = Arc::new(client);

        let key = litebucket_vfs::EncryptionKey::from_env()?
            .map(|master| master.derive_for_tenant(&slug))
            .transpose()?;

        // Ensure the source tenant has a compacted manifest so the 1-PUT virtual CoW path fires
        // even on a freshly created organization with only a few initial LTX frames.
        if store.get_object(&format!("{src_prefix}/manifest.json")).is_err() {
            let mut src_opts = litebucket_vfs::S3VfsOptions::new(&src_prefix);
            src_opts.encryption_key = key.clone();
            if let Ok(src_db) = litebucket_vfs::S3SqliteDb::open_with_store(Arc::clone(&store), src_opts) {
                let _ = src_db.compact();
            }
        }

        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let branch_prefix = format!("branches/{slug}/pr-{nonce}");

        let branch_t0 = Instant::now();
        let report = litebucket_vfs::branch_sqlite_prefix_with_store_keys(
            Arc::clone(&store),
            &src_prefix,
            &branch_prefix,
            None,
            true,
            key.clone(),
            key.clone(),
            true,
        )
        .map_err(|e| e.to_string())?;
        let branch_ms = branch_t0.elapsed().as_millis() as u64;

        // Open the freshly forked branch, insert an isolated preview project, and count rows.
        let mut branch_opts = litebucket_vfs::S3VfsOptions::new(&branch_prefix);
        branch_opts.encryption_key = key;
        branch_opts.sync_mode = litebucket_vfs::SyncMode::Strict;
        branch_opts.write_lease = false;
        let branch_db =
            litebucket_vfs::S3SqliteDb::open_with_store(Arc::clone(&store), branch_opts).map_err(|e| e.to_string())?;
        branch_db
            .conn()
            .execute(
                "INSERT INTO projects (name, status, owner_email, created_at, updated_at)
                 VALUES (?1, 'active', ?2, datetime('now'), datetime('now'))",
                (
                    &format!("[Branch Preview] Forked at txid #{}", report.source_txid),
                    &user_email,
                ),
            )
            .map_err(|e| e.to_string())?;
        let branch_projects_after_write: i64 = branch_db
            .conn()
            .query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        drop(branch_db);

        // Shred the preview branch cleanly (also deleting its parent GC pin marker).
        let shred = litebucket_vfs::shred_prefix_with_store(store, &branch_prefix).map_err(|e| e.to_string())?;

        Ok(json!({
            "ok": true,
            "sourcePrefix": src_prefix,
            "branchPrefix": branch_prefix,
            "branchMs": branch_ms,
            "virtualBranch": report.virtual_branch,
            "zeroCopy": report.zero_copy,
            "bytesUploaded": report.bytes_uploaded,
            "sourceTxid": report.source_txid,
            "commitPages": report.commit_pages,
            "primaryProjects": primary_projects,
            "branchProjectsAfterWrite": branch_projects_after_write,
            "shreddedObjects": shred.deleted_objects,
            "totalMs": total_t0.elapsed().as_millis() as u64,
        }))
    })
    .await
    .map_err(|e| laravel::Error::msg(format!("branch task panicked: {e}")))?;

    // Re-read primary count after branch mutation + shred to prove primary was untouched.
    let primary_after = Project::query().count().await?;
    match result {
        Ok(mut payload) => {
            if let Some(obj) = payload.as_object_mut() {
                obj.insert("primaryProjectsAfter".to_string(), json!(primary_after));
            }
            Ok(Json(payload).into_response())
        }
        Err(err) => Ok(Json(json!({ "ok": false, "error": err })).into_response()),
    }
}
