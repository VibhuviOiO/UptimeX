const { describe, test } = require("node:test");
const assert = require("node:assert");
const {
    MONITOR_TYPE_EXAMPLES,
    buildMonitorImportTemplates,
    normalizeImportedMonitor,
    parseMonitorImport,
} = require("../../server/monitor-import");

describe("monitor bulk-import files", () => {
    test("templates cover every example monitor type in CSV and YAML", () => {
        const templates = buildMonitorImportTemplates();
        const csvRows = parseMonitorImport(templates.csv, "csv");
        const yamlRows = parseMonitorImport(templates.yaml, "yaml");

        assert.strictEqual(csvRows.length, MONITOR_TYPE_EXAMPLES.length);
        assert.strictEqual(yamlRows.length, MONITOR_TYPE_EXAMPLES.length);
        assert.deepStrictEqual(
            new Set(csvRows.map((row) => row.type)),
            new Set(MONITOR_TYPE_EXAMPLES.map((example) => example.type))
        );
    });

    test("normalizes defaults, types, and push tokens", () => {
        const monitor = normalizeImportedMonitor({
            type: "http",
            name: "  Example  ",
            interval: "30",
            active: "false",
            accepted_statuscodes: "200-299,301",
        });
        assert.strictEqual(monitor.name, "Example");
        assert.strictEqual(monitor.interval, 30);
        assert.strictEqual(monitor.active, false);
        assert.deepStrictEqual(monitor.accepted_statuscodes, ["200-299", "301"]);

        const push = normalizeImportedMonitor({ type: "push", name: "Push me" });
        assert.match(push.pushToken, /^[A-Za-z0-9_-]{32}$/);
    });

    test("merges CSV options_json and rejects unsupported types", () => {
        const rows = parseMonitorImport(
            [
                "name,type,url,options_json",
                'Example,keyword,https://example.com,"{""keyword"":""Example"",""interval"":30}"',
            ].join("\n"),
            "csv"
        );
        const monitor = normalizeImportedMonitor(rows[0]);
        assert.strictEqual(monitor.keyword, "Example");
        assert.strictEqual(monitor.interval, 30);
        assert.throws(() => normalizeImportedMonitor({ type: "not-a-type", name: "Bad" }), /Unsupported/);
        assert.throws(() => normalizeImportedMonitor({ type: "http", name: " " }), /required/);
    });
});
