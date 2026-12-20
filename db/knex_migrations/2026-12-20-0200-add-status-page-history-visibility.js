exports.up = async function (knex) {
    await knex.schema.alterTable("status_page", function (table) {
        table.boolean("show_history").notNullable().defaultTo(true);
    });

    // Earlier status pages used 0 for the legacy recent-heartbeats view.
    // History now always defaults to one week.
    await knex("status_page").where("heartbeat_bar_days", 0).update({
        heartbeat_bar_days: 7,
    });
};

exports.down = async function (knex) {
    await knex.schema.alterTable("status_page", function (table) {
        table.dropColumn("show_history");
    });
};
