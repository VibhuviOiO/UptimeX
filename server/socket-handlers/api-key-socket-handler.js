const { log } = require("../../src/util");
const dayjs = require("dayjs");
const apicache = require("../utils/response-cache");
const { Settings } = require("../settings");
const { auth, createHeaders, checkLogin } = require("../better-auth");

/**
 * Handlers for API keys
 * @param {Socket} socket Socket.io instance
 * @returns {void}
 */
module.exports.apiKeySocketHandler = (socket) => {
    // Add a new better-auth api key
    socket.on("addAPIKey", async (key, callback) => {
        try {
            checkLogin(socket);

            let expiresIn;

            if (key.expires) {
                expiresIn = dayjs(key.expires).diff(dayjs(), "second");
                if (expiresIn <= 0) {
                    expiresIn = undefined;
                }
            }

            const result = await auth().api.createApiKey({
                body: {
                    name: key.name,
                    expiresIn,
                    userId: socket.userID,
                },
                headers: socket.headers,
            });

            log.debug("apikeys", "Added API Key");
            log.debug("apikeys", key);

            // Enable API auth if the user creates a key, otherwise only basic
            // auth will be used for API.
            await Settings.set("apiKeysEnabled", true);
            apicache.clear();

            callback({
                ok: true,
                msg: "successAdded",
                msgi18n: true,
                key: result.key,
                keyID: result.id,
            });
        } catch (e) {
            callback({
                ok: false,
                msg: e.message,
            });
        }
    });

    socket.on("getAPIKeyList", async (callback) => {
        try {
            checkLogin(socket);

            const result = await auth().api.listApiKeys({
                query: {},
                headers: socket.headers,
            });

            callback({
                ok: true,
                apiKeyList: result.apiKeys,
            });
        } catch (e) {
            log.error("apikeys", e);
            callback({
                ok: false,
                msg: e.message,
            });
        }
    });

    socket.on("deleteAPIKey", async (keyID, callback) => {
        try {
            checkLogin(socket);

            await auth().api.deleteApiKey({
                body: {
                    keyId: keyID,
                },
                headers: createHeaders(socket.request.headers.cookie),
            });

            apicache.clear();

            callback({
                ok: true,
                msg: "successDeleted",
                msgi18n: true,
            });
        } catch (e) {
            callback({
                ok: false,
                msg: e.message,
            });
        }
    });
};
