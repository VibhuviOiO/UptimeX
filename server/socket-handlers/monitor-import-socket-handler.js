const { R } = require("redbean-node");
const { checkLogin } = require("../util");
const {
    buildMonitorImportTemplates,
    normalizeImportedMonitor,
    parseMonitorImport,
} = require("../monitor-import");

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 5000;

/**
 * Find an existing group by id or name.
 * @param {unknown} parent Parent id or group name
 * @returns {Promise<object|null>} Group monitor
 */
async function findGroup(parent) {
    if (parent == null || parent === "") {
        return null;
    }
    if (typeof parent === "number" || /^\d+$/.test(String(parent))) {
        return R.findOne("monitor", " id = ? AND type = 'group' ", [Number(parent)]);
    }
    return R.findOne("monitor", " type = 'group' AND name = ? ", [String(parent).trim()]);
}

/**
 * Resolve a parent id or group name for an imported monitor.
 * @param {object} monitor Normalized monitor
 * @param {object} options Import options
 * @param {(monitor: object) => Promise<object>} addMonitor Add callback
 * @returns {Promise<void>} Mutates monitor.parent
 */
async function resolveParent(monitor, options, addMonitor) {
    if (monitor.parent == null || monitor.parent === "") {
        monitor.parent = null;
        return;
    }

    const numericParent =
        typeof monitor.parent === "number" || /^\d+$/.test(String(monitor.parent));
    let group = await findGroup(monitor.parent);
    if (!group && options.createMissingGroups && !numericParent) {
        const groupPayload = normalizeImportedMonitor({
            type: "group",
            name: monitor.parent,
            active: options.startMonitors !== false,
        });
        group = await addMonitor(groupPayload);
    }
    if (!group) {
        throw new Error(`Group "${monitor.parent}" was not found.`);
    }
    monitor.parent = group.id;
}

/**
 * Register the monitor bulk-import socket API.
 * @param {object} socket Socket connection
 * @param {{addMonitor: (monitor: object) => Promise<object>}} context Add callback
 * @returns {void}
 */
function monitorImportSocketHandler(socket, { addMonitor }) {
    socket.on("getMonitorImportTemplates", async (callback) => {
        try {
            checkLogin(socket);
            callback({
                ok: true,
                ...buildMonitorImportTemplates(),
            });
        } catch (e) {
            callback({
                ok: false,
                msg: e.message,
            });
        }
    });

    socket.on("importMonitors", async (payload, callback) => {
        try {
            checkLogin(socket);

            const jobId = String(payload?.jobId || Date.now());
            const content = payload?.content;
            let format = String(payload?.format || "").toLowerCase();
            if (!format && payload?.fileName) {
                const extension = String(payload.fileName).split(".").pop().toLowerCase();
                format = extension === "yaml" || extension === "yml" ? "yaml" : extension === "csv" ? "csv" : "";
            }
            const options = {
                skipInvalid: payload?.options?.skipInvalid !== false,
                createMissingGroups: payload?.options?.createMissingGroups !== false,
                startMonitors: payload?.options?.startMonitors !== false,
            };

            if (typeof content !== "string") {
                throw new Error("No import file content was provided.");
            }
            if (Buffer.byteLength(content, "utf8") > MAX_IMPORT_BYTES) {
                throw new Error("The import file is larger than 5 MB.");
            }

            const rows = parseMonitorImport(content, format);
            if (rows.length > MAX_IMPORT_ROWS) {
                throw new Error(`The import file contains more than ${MAX_IMPORT_ROWS} monitors.`);
            }
            if (rows.length === 0) {
                throw new Error("No monitors were found in the import file.");
            }

            const total = rows.length;
            const errors = [];
            let imported = 0;
            let stopped = false;
            const rowBase = format === "csv" ? 2 : 1;

            socket.emit("monitorImportProgress", {
                jobId,
                total,
                processed: 0,
                imported: 0,
                failed: 0,
                status: "running",
            });

            for (let index = 0; index < rows.length; index++) {
                const raw = rows[index];
                let monitor = null;
                try {
                    monitor = normalizeImportedMonitor(raw);
                    if (!options.startMonitors) {
                        monitor.active = false;
                    }
                    await resolveParent(monitor, options, addMonitor);
                    await addMonitor(monitor);
                    imported++;
                } catch (e) {
                    errors.push({
                        row: index + rowBase,
                        name: raw && typeof raw === "object" ? raw.name : undefined,
                        type: raw && typeof raw === "object" ? raw.type : undefined,
                        message: e.message,
                    });
                    if (!options.skipInvalid) {
                        stopped = true;
                    }
                }

                socket.emit("monitorImportProgress", {
                    jobId,
                    total,
                    processed: index + 1,
                    imported,
                    failed: errors.length,
                    name: monitor?.name,
                    type: monitor?.type,
                    status: stopped ? "stopped" : "running",
                });

                if (stopped) {
                    break;
                }
            }

            callback({
                ok: true,
                total,
                imported,
                failed: errors.length,
                errors,
                stopped,
            });
        } catch (e) {
            callback({
                ok: false,
                msg: e.message,
            });
        }
    });
}

module.exports = {
    monitorImportSocketHandler,
};
