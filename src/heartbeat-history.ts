/** Monitors whose 100-beat history was already requested */
export type RequestedHistory = Set<number>;

/** Number of beats returned by the history endpoint. */
export const HEARTBEAT_HISTORY_LIMIT = 100;

/** Keep the local history at the same cap as live heartbeat ingestion. */
const MAX_HEARTBEATS = 150;

/**
 * Whether a list may still be missing its older heartbeat history.
 * @param beats Heartbeats of one monitor
 * @returns True when the 100-beat history should be requested
 */
export function shouldRequestHistory(beats: unknown[] | null | undefined): boolean {
    return (
        Array.isArray(beats) &&
        beats.length > 0 &&
        beats.length < HEARTBEAT_HISTORY_LIMIT
    );
}

/**
 * Stable key for deduplicating live beats and fetched history.
 * @param beat Heartbeat object
 * @returns Key identifying the beat
 */
function beatKey(beat: any): string {
    if (beat?.id != null) {
        return `id:${beat.id}`;
    }
    return `time:${beat?.time ?? ""}:${beat?.status ?? ""}:${beat?.msg ?? ""}`;
}

/**
 * Merge live heartbeats with fetched history without losing either.
 * @param current Current live beats
 * @param history Older beats returned by the server
 * @returns Beats sorted oldest first and deduplicated
 */
export function mergeHeartbeatHistory(current: unknown[], history: unknown[]): unknown[] {
    const byKey = new Map<string, any>();
    for (const beat of history ?? []) {
        if (beat) {
            byKey.set(beatKey(beat), beat);
        }
    }
    for (const beat of current ?? []) {
        if (beat) {
            byKey.set(beatKey(beat), beat);
        }
    }

    const merged = [...byKey.values()];
    merged.sort((a, b) => {
        const aTime = typeof a?.time === "string" ? a.time : "";
        const bTime = typeof b?.time === "string" ? b.time : "";
        if (aTime && bTime && aTime !== bTime) {
            return aTime.localeCompare(bTime);
        }
        const aID = Number(a?.id);
        const bID = Number(b?.id);
        if (Number.isFinite(aID) && Number.isFinite(bID)) {
            return aID - bID;
        }
        return 0;
    });
    return merged.slice(-MAX_HEARTBEATS);
}

/**
 * Claim the history request of a monitor, so concurrent rows emit it only once.
 * @param requested Monitors whose history was already requested
 * @param monitorId Monitor id
 * @returns True when the caller should emit the request
 */
export function claimHeartbeatHistory(requested: RequestedHistory, monitorId: number): boolean {
    if (requested.has(monitorId)) {
        return false;
    }
    requested.add(monitorId);
    return true;
}

/**
 * Release the claim, so a later render can retry (socket not ready, request failed).
 * @param requested Monitors whose history was already requested
 * @param monitorId Monitor id
 */
export function releaseHeartbeatHistory(requested: RequestedHistory, monitorId: number): void {
    requested.delete(monitorId);
}

/** The root Vue state needed to request a heartbeat history. */
export interface HeartbeatHistoryRoot {
    heartbeatList: Record<number, unknown[]>;
    heartbeatHistoryRequested: RequestedHistory;
    getSocket: () => { emit: (event: string, monitorId: number, callback: (res: any) => void) => void } | null;
}

/**
 * Fetch the 100-beat history for one monitor on demand.
 *
 * The login payload only contains the latest beat per monitor. Every visible
 * tile or row asks for its own history; the shared claim set makes sure the
 * request is sent once. Live beats received before a lazy row mounts are merged
 * with the fetched history rather than causing the history request to be
 * skipped. The caller is responsible for checking that there is no explicit
 * heartbeatList prop that should take precedence.
 * @param root Root Vue state.
 * @param monitorId Monitor id.
 */
export function requestHeartbeatHistory(root: HeartbeatHistoryRoot, monitorId: number): void {
    const beats = root.heartbeatList[monitorId];
    if (Array.isArray(beats) && beats.length >= HEARTBEAT_HISTORY_LIMIT) {
        return;
    }
    if (!claimHeartbeatHistory(root.heartbeatHistoryRequested, monitorId)) {
        return;
    }

    const socket = root.getSocket();
    if (!socket) {
        // The socket may not be initialised yet when a deep link mounts.
        releaseHeartbeatHistory(root.heartbeatHistoryRequested, monitorId);
        setTimeout(() => requestHeartbeatHistory(root, monitorId), 250);
        return;
    }

    socket.emit("getHeartbeatHistory", monitorId, (res) => {
        if (res?.ok && Array.isArray(res.data)) {
            const current = root.heartbeatList[monitorId] ?? [];
            root.heartbeatList[monitorId] = mergeHeartbeatHistory(current, res.data);
        } else {
            releaseHeartbeatHistory(root.heartbeatHistoryRequested, monitorId);
        }
    });
}
