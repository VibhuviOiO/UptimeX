import { describe, test } from "node:test";
import assert from "node:assert";
import {
    claimHeartbeatHistory,
    HEARTBEAT_HISTORY_LIMIT,
    mergeHeartbeatHistory,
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
    test("requests when the loaded list is shorter than the full history", () => {
        assert.strictEqual(shouldRequestHistory([{ id: 1 }]), true);
        assert.strictEqual(shouldRequestHistory([{ id: 1 }, { id: 2 }]), true);
    });

    test("does not request when the list is empty, missing or already full", () => {
        assert.strictEqual(shouldRequestHistory(undefined), false);
        assert.strictEqual(shouldRequestHistory(null), false);
        assert.strictEqual(shouldRequestHistory([]), false);
        assert.strictEqual(
            shouldRequestHistory(Array.from({ length: HEARTBEAT_HISTORY_LIMIT }, (_, id) => ({ id }))),
            false
        );
    });
});

describe("mergeHeartbeatHistory()", () => {
    test("keeps live beats and older history sorted together", () => {
        const merged = mergeHeartbeatHistory(
            [
                { id: 8, time: "2026-01-01 00:08:00.000", status: 1 },
                { id: 9, time: "2026-01-01 00:09:00.000", status: 0 },
            ],
            [
                { id: 1, time: "2026-01-01 00:01:00.000", status: 1 },
                { id: 2, time: "2026-01-01 00:02:00.000", status: 1 },
            ]
        );

        assert.deepStrictEqual(
            merged.map((beat: any) => beat.id),
            [1, 2, 8, 9]
        );
    });

    test("deduplicates the same beat in live data and history", () => {
        const merged = mergeHeartbeatHistory(
            [{ id: 3, time: "2026-01-01 00:03:00.000", status: 1 }],
            [
                { id: 2, time: "2026-01-01 00:02:00.000", status: 1 },
                { id: 3, time: "2026-01-01 00:03:00.000", status: 1 },
            ]
        );

        assert.deepStrictEqual(
            merged.map((beat: any) => beat.id),
            [2, 3]
        );
    });

    test("does not keep more than the local heartbeat cap", () => {
        const beats = Array.from({ length: 200 }, (_, id) => ({ id }));
        const merged = mergeHeartbeatHistory(beats, []);

        assert.strictEqual(merged.length, 150);
        assert.strictEqual((merged[0] as any).id, 50);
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
        assert.deepStrictEqual(root.heartbeatList[5], [{ id: 1 }, { id: 2 }, { id: 3 }]);
    });

    test("does not request a history that is already loaded", () => {
        const { root, requests } = createRoot(() => {
            throw new Error("should not be called");
        }, Array.from({ length: HEARTBEAT_HISTORY_LIMIT }, (_, id) => ({ id })));

        requestHeartbeatHistory(root, 5);

        assert.deepStrictEqual(requests, []);
    });

    test("merges older history into beats that arrived before the row mounted", () => {
        const liveBeats = Array.from({ length: 7 }, (_, id) => ({
            id: id + 101,
            time: `2026-01-01 00:0${id}:00.000`,
        }));
        const { root } = createRoot(
            (callback) =>
                callback({
                    ok: true,
                    data: Array.from({ length: 100 }, (_, id) => ({
                        id: id + 1,
                        time: `2025-12-31 23:${String(id).padStart(2, "0")}:00.000`,
                    })),
                }),
            liveBeats
        );

        requestHeartbeatHistory(root, 5);

        assert.strictEqual(root.heartbeatList[5].length, 107);
        assert.deepStrictEqual(root.heartbeatList[5].slice(-7).map((beat: any) => beat.id), [
            101, 102, 103, 104, 105, 106, 107,
        ]);
    });

    test("releases the claim so a failed request can be retried", () => {
        const { root } = createRoot((callback) => callback({ ok: false, msg: "failed" }));

        requestHeartbeatHistory(root, 5);

        assert.strictEqual(root.heartbeatHistoryRequested.has(5), false);
        assert.deepStrictEqual(root.heartbeatList[5], [{ id: 1 }]);
    });
});
