import * as L from "./Logger.js";

class SessionReplay {
    #state;

    constructor(state) {
        this.#state = state;
    }

    /**
     * Lets Session Replay record again after 'stop'.
     * It records by itself after init, so this is only needed after a 'stop' call.
     *
     * @returns {void}
     */
    start() {
        if (!this.#state.isInitialized) {
            const message = "'init' must be called before 'Countly.sessionReplay.start'";
            L.e(`start, ${message}`);
            return;
        }

        L.d("start, Starting session replay");
        this.#state.CountlyReactNative.startSessionReplay();
    }

    /**
     * Stops recording until 'start' is called. Recordings in progress are closed and sent.
     *
     * @returns {void}
     */
    stop() {
        if (!this.#state.isInitialized) {
            const message = "'init' must be called before 'Countly.sessionReplay.stop'";
            L.e(`stop, ${message}`);
            return;
        }

        L.d("stop, Stopping session replay");
        this.#state.CountlyReactNative.stopSessionReplay();
    }

    /**
     * Sends the last seconds of the screen as a recording.
     *
     * @param {string} [reason] a short name for why the recording is sent, shown with it on the dashboard
     * @returns {Promise<string | null>} ID of the recording, or null when nothing is recorded now
     * or the daily limit is reached
     */
    async sendRecording(reason) {
        if (!this.#state.isInitialized) {
            const message = "'init' must be called before 'Countly.sessionReplay.sendRecording'";
            L.e(`sendRecording, ${message}`);
            return null;
        }

        let reasonText = "";
        if (typeof reason === "string") {
            reasonText = reason;
        } else if (reason !== undefined && reason !== null) {
            L.w(`sendRecording, the reason should be a text, received a value of type '${typeof reason}', sending the recording without it`);
        }

        L.d(`sendRecording, reason: [${reasonText}]`);
        const recordingID = await this.#state.CountlyReactNative.sendSessionReplayRecording(reasonText);
        return recordingID || null;
    }
}

export default SessionReplay;
