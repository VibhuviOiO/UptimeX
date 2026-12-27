exports.up = async function (knex) {
    await knex.schema.dropTableIfExists("api_key");
    await knex.schema.dropTableIfExists("user");
};

exports.down = async function () {};
