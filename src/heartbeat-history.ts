/** Monitors whose 100-beat history was already requested */
export type RequestedHistory = Set<number>;

/**
 * Whether a list holds only the login's single beat, so the history is still missing.
 * @param beats Heartbeats of one monitor
 * @returns True when the 100-beat history should be requested
 */
export function shouldRequestHistory(beats: unknown[] | null | undefined): boolean {
    return Array.isArray(beats) && beats.length === 1;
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
 * request is sent once. The caller is responsible for checking that there is
 * no explicit heartbeatList prop that should take precedence.
 * @param root Root Vue state.
 * @param monitorId Monitor id.
 */
export function requestHeartbeatHistory(root: HeartbeatHistoryRoot, monitorId: number): void {
    const beats = root.heartbeatList[monitorId];
    if (Array.isArray(beats) && beats.length > 1) {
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
        if (res?.ok) {
            const current = root.heartbeatList[monitorId] ?? [];
            if (current.length <= 1) {
                root.heartbeatList[monitorId] = res.data;
            }
        } else {
            releaseHeartbeatHistory(root.heartbeatHistoryRequested, monitorId);
        }
    });
}
