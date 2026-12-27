use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("organizations", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("plan").default("pro");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("organization_memberships", |table| {
            table.id();
            table.big_integer("user_id").index();
            table.big_integer("organization_id").index();
            table.string("role").default("member");
            table.timestamps();
        })
        .await
}
