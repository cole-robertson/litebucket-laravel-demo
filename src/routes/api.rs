use laravel::prelude::*;
use serde_json::json;

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));
    route.get("/litebucket-stats", async || {
        let dbs = laravel_litebucket::all_open_dbs_stats();
        (
            [("cache-control", "no-store")],
            Json(json!({
                "bootId": crate::app::boot_id(),
                "durable": crate::app::litebucket_active(),
                "bucket": crate::app::bucket_label(),
                "dbs": dbs,
            })),
        )
    });
    route.get("/metrics", async || {
        (
            [
                ("content-type", "text/plain; version=0.0.4"),
                ("cache-control", "no-store"),
            ],
            laravel_litebucket::metrics_prometheus(),
        )
    });
}
