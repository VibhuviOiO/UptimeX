import expressBasicAuth from "express-basic-auth";
import { R } from "redbean-node";
import type express from "express";
import { log } from "../src/util";
import { loginRateLimiter, apiRateLimiter } from "./rate-limiter";
import { Settings } from "./settings";
import { checkPassword, verifyApiKey as verifyBetterAuthAPIKey, getSessionFromHeaders } from "./better-auth";
import { can, normalizeRole, type Role } from "../src/permissions-model";

/**
 * Callback for basic auth authorizers
 * @param err Any error encountered
 * @param authorized Is the client authorized?
 */
type AuthCallback = (err: Error | null, authorized: boolean) => void;

/**
 * Validate a provided Better Auth API key
 * @param key API key to verify
 * @returns API is ok?
 */
async function verifyAPIKey(key: string) {
    if (typeof key !== "string") {
        return false;
    }

    return await verifyBetterAuthAPIKey(key);
}

/**
 * Resolve the current role behind an API key.
 * @param key API key
 * @returns Owner role or null
 */
async function getAPIKeyRole(key: string): Promise<Role | null> {
    const session = await getSessionFromHeaders(undefined, key);

    if (session) {
        return normalizeRole(session.user.role);
    }

    return null;
}

/**
 * Custom authorizer for express-basic-auth
 * @param username Username to login with
 * @param password Password to login with
 * @param callback Callback to handle login result
 */
function apiAuthorizer(username: string, password: string, callback: AuthCallback) {
    // API Rate Limit
    apiRateLimiter.pass(null, 0).then((pass: boolean) => {
        if (pass) {
            verifyAPIKey(password).then((valid: boolean) => {
                if (!valid) {
                    log.warn("api-auth", "Failed API auth attempt: invalid API Key");
                }
                if (!valid) {
                    callback(null, false);
                    return;
                }
                getAPIKeyRole(password).then((role) => {
                    const allowed = can(role, "settings.manage");
                    if (!allowed) {
                        log.warn("api-auth", "API key owner is not allowed to access the monitored metrics");
                    }
                    callback(null, allowed);
                }).catch((e: Error) => {
                    log.error("api-auth", "Auth error:", e);
                    callback(null, false);
                });
                // Only allow a set number of api requests per minute
                // (currently set to 60)
                apiRateLimiter.removeTokens(1);
            });
        } else {
            log.warn("api-auth", "Failed API auth attempt: rate limit exceeded");
            callback(null, false);
        }
    });
}

/**
 * Custom authorizer for express-basic-auth
 * @param username Username to login with
 * @param password Password to login with
 * @param callback Callback to handle login result
 */
function userAuthorizer(username: string, password: string, callback: AuthCallback) {
    // Login Rate Limit
    loginRateLimiter.pass(null, 0).then((pass: boolean) => {
        if (pass) {
            checkPassword(username, password)
                .then((valid: boolean) => {
                    if (!valid) {
                        log.warn("basic-auth", "Failed basic auth attempt: invalid username/password");
                        loginRateLimiter.removeTokens(1);
                        callback(null, false);
                        return;
                    }

                    R.getRow(
                        "SELECT role FROM better_auth_user WHERE TRIM(username) = ?",
                        [username.trim()]
                    )
                        .then((user) => {
                            const allowed = can(normalizeRole(user?.role), "settings.manage");
                            callback(null, allowed);
                        })
                        .catch((e: Error) => {
                            log.error("basic-auth", "Auth error:", e);
                            callback(null, false);
                        });
                })
                .catch((e: Error) => {
                    log.error("basic-auth", "Auth error:", e);
                    callback(null, false);
                });
        } else {
            log.warn("basic-auth", "Failed basic auth attempt: rate limit exceeded");
            callback(null, false);
        }
    });
}

/**
 * Use basic auth if auth is not disabled
 * @param req Express request object
 * @param res Express response object
 * @param next Next handler in chain
 * @returns Promise resolved when the middleware is done
 */
export async function basicAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
    const middleware = expressBasicAuth({
        authorizer: userAuthorizer,
        authorizeAsync: true,
        challenge: true,
    });

    const disabledAuth = await Settings.get("disableAuth");

    if (!disabledAuth) {
        middleware(req, res, next);
    } else {
        next();
    }
}

/**
 * Use use API Key if API keys enabled, else use basic auth
 * @param req Express request object
 * @param res Express response object
 * @param next Next handler in chain
 * @returns Promise resolved when the middleware is done
 */
export async function apiAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
    if (!(await Settings.get("disableAuth"))) {
        const usingAPIKeys = await Settings.get("apiKeysEnabled");
        let middleware;
        if (usingAPIKeys) {
            middleware = expressBasicAuth({
                authorizer: apiAuthorizer,
                authorizeAsync: true,
                challenge: true,
            });
        } else {
            middleware = expressBasicAuth({
                authorizer: userAuthorizer,
                authorizeAsync: true,
                challenge: true,
            });
        }
        middleware(req, res, next);
    } else {
        next();
    }
}

/**
 * Read an API key from the `Authorization` header, the last word of it
 * @param authorization Value of the `Authorization` header
 * @returns API key, or null when the header is missing
 */
export function readApiKey(authorization?: string | string[]): string | null {
    if (typeof authorization !== "string") {
        return null;
    }

    const parts = authorization.trim().split(" ");

    return parts[parts.length - 1] || null;
}

/**
 * Express middleware that requires a valid API key and applies the API rate limit.
 * Sets `response.locals.apiKey` and `response.locals.session` for the route.
 * @param req Express request
 * @param res Express response
 * @param next Next handler in chain
 * @returns Promise resolved when the middleware is done
 */
export async function requireApiKey(req: express.Request, res: express.Response, next: express.NextFunction) {
    if (!(await Settings.get("apiEnabled"))) {
        res.status(403).json({
            ok: false,
            msg: "The API is disabled",
        });
        return;
    }

    // One token per request, a rejected request still counts
    if (!(await apiRateLimiter.pass(null, 1))) {
        res.status(429).json({
            ok: false,
            msg: "Too frequently, try again later.",
        });
        return;
    }

    const apiKey = readApiKey(req.headers.authorization);

    if (!apiKey) {
        res.status(401).json({
            ok: false,
            msg: "Missing API key",
        });
        return;
    }

    // Authenticate with the API key only, never with a browser cookie
    const session = await getSessionFromHeaders(undefined, apiKey);

    if (!session) {
        log.warn("api-auth", "Failed API auth attempt: invalid API Key");
        res.status(401).json({
            ok: false,
            msg: "Invalid API key",
        });
        return;
    }

    if (!can(session.user.role, "apiKeys.manage")) {
        res.status(403).json({
            ok: false,
            msg: "Only an administrator's API key can use the API.",
        });
        return;
    }

    res.locals.apiKey = apiKey;
    res.locals.session = session;
    next();
}
