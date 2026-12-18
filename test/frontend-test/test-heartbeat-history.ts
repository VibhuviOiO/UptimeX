import { describe, test } from "node:test";
import assert from "node:assert";
import {
    claimHeartbeatHistory,
    releaseHeartbeatHistory,
    requestHeartbeatHistory,
    shouldRequestHistory,
} from "../../src/heartbeat-history";

describe("heartbeat history requests", () => {
    test("claims a monitor once", () => {
        const requested = new Set<number>();

        assert.strictEqual(claimHeartbeatHistory(requested, 42), true);
        assert.strictEqual(claimHeartbeatHistory(requested, 42), false);
    });

    test("tracks each monitor separately", () => {
        const requested = new Set<number>();

        assert.strictEqual(claimHeartbeatHistory(requested, 1), true);
        assert.strictEqual(claimHeartbeatHistory(requested, 2), true);
        assert.deepStrictEqual([...requested], [1, 2]);
    });

    test("allows a retry after the request is released", () => {
        const requested = new Set<number>();

        claimHeartbeatHistory(requested, 7);
        releaseHeartbeatHistory(requested, 7);

        assert.strictEqual(claimHeartbeatHistory(requested, 7), true);
    });

    test("releasing an unknown monitor is a no-op", () => {
        const requested = new Set<number>();

        releaseHeartbeatHistory(requested, 9);

        assert.strictEqual(requested.size, 0);
    });
});

describe("shouldRequestHistory()", () => {
    test("requests when only the login beat is present", () => {
        assert.strictEqual(shouldRequestHistory([{ id: 1 }]), true);
    });

    test("does not request when the list is empty, missing or already loaded", () => {
        assert.strictEqual(shouldRequestHistory(undefined), false);
        assert.strictEqual(shouldRequestHistory(null), false);
        assert.strictEqual(shouldRequestHistory([]), false);
        assert.strictEqual(shouldRequestHistory([{ id: 1 }, { id: 2 }]), false);
    });
});

describe("requestHeartbeatHistory()", () => {
    /**
     * Build a minimal root state for the history request.
     * @param emit Callback used by the fake socket.
     * @param beats Initial heartbeat list.
     * @returns Fake root state and the emitted requests.
     */
    function createRoot(emit, beats = [{ id: 1 }]) {
        const requests = [];
        const root = {
            heartbeatList: { 5: beats },
            heartbeatHistoryRequested: new Set(),
            getSocket: () => ({
                emit(event, monitorId, callback) {
                    requests.push({ event, monitorId });
                    emit(callback);
                },
            }),
        };
        return { root, requests };
    }

    test("fills the history once even when two tiles ask", () => {
        const { root, requests } = createRoot((callback) =>
            callback({ ok: true, data: [{ id: 2 }, { id: 3 }] })
        );

        requestHeartbeatHistory(root, 5);
        requestHeartbeatHistory(root, 5);

        assert.deepStrictEqual(requests, [{ event: "getHeartbeatHistory", monitorId: 5 }]);
        assert.deepStrictEqual(root.heartbeatList[5], [{ id: 2 }, { id: 3 }]);
    });

    test("does not request a history that is already loaded", () => {
        const { root, requests } = createRoot(() => {
            throw new Error("should not be called");
        }, [{ id: 1 }, { id: 2 }]);

        requestHeartbeatHistory(root, 5);

        assert.deepStrictEqual(requests, []);
    });

    test("releases the claim so a failed request can be retried", () => {
        const { root } = createRoot((callback) => callback({ ok: false, msg: "failed" }));

        requestHeartbeatHistory(root, 5);

        assert.strictEqual(root.heartbeatHistoryRequested.has(5), false);
        assert.deepStrictEqual(root.heartbeatList[5], [{ id: 1 }]);
    });
});
