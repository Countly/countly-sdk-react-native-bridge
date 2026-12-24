/**
 *
 * This class holds Session Replay specific configurations to be used with CountlyConfig
 * class and serves as an interface.
 */
class CountlyConfigSessionReplay {
    constructor() {
        this._enabled = false;
        this._textMaskingEnabled = false;
    }

    get enabled() {
        return this._enabled;
    }

    get textMaskingEnabled() {
        return this._textMaskingEnabled;
    }

    /**
     * Turns Session Replay on. The app has to include the native Session Replay library, and the 'session_replay'
     * consent has to be given, also when consent is not required.
     * @returns CountlyConfigSessionReplay
     */
    enable() {
        this._enabled = true;
        return this;
    }

    /**
     * Records placeholders in place of every text on the screen.
     * @returns CountlyConfigSessionReplay
     */
    enableTextMasking() {
        this._textMaskingEnabled = true;
        return this;
    }
}

export default CountlyConfigSessionReplay;
