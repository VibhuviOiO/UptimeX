exports.up = function (knex) {
    return knex.schema.alterTable("heartbeat", function (table) {
        table.double("ping").nullable().alter();
    });
};

exports.down = function (knex) {
    return knex.schema.alterTable("heartbeat", function (table) {
        table.bigInteger("ping").alter();
    });
};
