/**
 * PostgreSQL compatibility adapter for redbean-node.
 *
 * redbean-node was written for the SQLite/MySQL result and insert-id shapes.
 * These shims keep the rest of the application on the same model API while
 * using the pg driver correctly.
 */

/**
 * Install PostgreSQL result, auto-limit and insert-id shims on a redbean
 * instance. Safe to call more than once per process.
 * @param {object} R redbean singleton
 * @returns {void}
 */
function patchRedbeanForPostgres(R) {
    if (R.knex.client.dialect !== "postgresql" || R.__uptimexPostgresPatched) {
        return;
    }

    const originalNormalizeRaw = R.normalizeRaw.bind(R);
    /**
     * PostgreSQL returns a pg Result object from knex.raw(); redbean
     * expects an array of rows everywhere else. Unwrap it here.
     * @param {string} sql Raw SQL
     * @param {Array} data Bindings
     * @returns {Promise<Array|object>} Rows, or the original result outside PostgreSQL
     */
    R.normalizeRaw = async (sql, data) => {
        const result = await originalNormalizeRaw(sql, data);
        if (R.knex.client.dialect === "postgresql" && result && Array.isArray(result.rows)) {
            return result.rows;
        }
        return result;
    };

    const originalGetRow = R.getRow.bind(R);
    /**
     * PostgreSQL-safe wrapper for redbean's getRow().
     *
     * redbean builds its own LIMIT with a Knex "toNative()" fragment, which
     * produces $1 placeholders that cannot be mixed with the raw SQL's ?
     * placeholders on PostgreSQL. Append a plain LIMIT 1 instead.
     * @param {string} sql Raw SQL using ? placeholders
     * @param {Array} data Bindings
     * @param {boolean} autoLimit Append LIMIT 1 when the SQL has no LIMIT
     * @returns {Promise<object|null>} First row or null
     */
    const getRow = async (sql, data = [], autoLimit = false) => {
        if (R.knex.client.dialect !== "postgresql") {
            return originalGetRow(sql, data, autoLimit);
        }
        if (!autoLimit) {
            return originalGetRow(sql, data, false);
        }
        const limitedSql = /\blimit\b/i.test(sql) ? sql : `${sql}\nLIMIT 1`;
        const result = await R.knex.raw(limitedSql, data);
        return result.rows.length > 0 ? result.rows[0] : null;
    };
    R.getRow = getRow;

    const originalStoreCore = R.storeCore.bind(R);
    /**
     * PostgreSQL only returns an inserted id when the insert asks for it
     * with RETURNING. redbean-node expects result[0] to be the id (the
     * SQLite/MySQL shape), so new beans would be stored with an undefined
     * id. Use RETURNING for new PostgreSQL beans and reuse the original
     * implementation for updates and other dialects.
     * @param {import("redbean-node").Bean} bean Bean to store
     * @param {boolean} changedFieldsOnly Update only changed fields
     * @returns {Promise<number|string>} Stored bean id
     */
    const storeCore = async (bean, changedFieldsOnly = true) => {
        if (R.knex.client.dialect !== "postgresql" || bean.id) {
            return originalStoreCore(bean, changedFieldsOnly);
        }

        await bean.storeTypeBeanList();
        if (typeof bean.onUpdate === "function") {
            bean.onUpdate();
        }
        if (!R._freeze) {
            await R.updateTableSchema(bean);
        }

        const obj = bean.export(false);
        delete obj.id;
        const result = await R.knex(bean.getType()).insert(obj).returning("id");
        bean.id = result[0]?.id ?? result[0];
        await bean.storeSharedList();
        await bean.storeOwnList();
        bean.beanMeta.old = {};
        if (typeof bean.onAfterUpdate === "function") {
            bean.onAfterUpdate();
        }
        return bean.id;
    };
    R.storeCore = storeCore;
    R.__uptimexPostgresPatched = true;
}

module.exports = {
    patchRedbeanForPostgres,
};
