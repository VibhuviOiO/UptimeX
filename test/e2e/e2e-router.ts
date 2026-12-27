import express from "express";
import fs from "node:fs";
import { R } from "redbean-node";
import * as Database from "../../server/database.js";
import { auth } from "../../server/better-auth";
import { MonitorStats } from "../../server/monitor-stats";
import { Settings } from "../../server/settings";
import { UptimeCalculator } from "../../server/uptime-calculator";
import { UptimeXServer } from "../../server/uptimex-server";

export const e2eRouter = express.Router();

e2eRouter.get("/_e2e/take-sqlite-snapshot", async (request, response) => {
    // Checkpoint WAL to flush all data to the main .db file, then copy.
    // No close/reopen needed — the file is consistent after checkpoint.
    await R.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    fs.cpSync(Database.sqlitePath, `${Database.sqlitePath}.e2e-snapshot`);
    response.send("Snapshot taken.");
});

e2eRouter.get("/_e2e/restore-sqlite-snapshot", async (request, response) => {
    if (!fs.existsSync(`${Database.sqlitePath}.e2e-snapshot`)) {
        throw new Error("Snapshot doesn't exist.");
    }

    // Monitors from the previous test still have timers and in-flight checks.
    // Stop them before swapping the database, otherwise they keep writing to
    // rows that the restored snapshot no longer contains (SQLite FK failures).
    const server = UptimeXServer.getInstance();
    for (const monitor of Object.values(server.monitorList)) {
        await monitor.stop();
    }
    server.monitorList = {};

    await Database.close();
    try {
        fs.cpSync(`${Database.sqlitePath}.e2e-snapshot`, Database.sqlitePath);
    } catch {
        throw new Error("Unable to copy snapshot file.");
    }
    await Database.connect();
    // Rebuild better-auth for the reopened database connection
    auth(true);

    // Settings read before the restore must not survive the database swap
    Settings.deleteCache(Object.keys(Settings.cacheList));

    // Cached stats belong to the database that was just replaced
    MonitorStats.cache.clear();
    MonitorStats.windows.clear();
    MonitorStats.lastRefresh = 0;
    await UptimeCalculator.removeAll();

    response.send("Snapshot restored.");
});
