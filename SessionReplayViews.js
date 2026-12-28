import { Platform, UIManager, View, requireNativeComponent } from "react-native";

/**
 * Returns a view of the native Session Replay library. An iOS app without the library has no such view, and records
 * nothing, so it gets a plain View.
 * @param {String} name : name of the native view
 * @returns {Object} the component
 */
function sessionReplayView(name) {
    if (Platform.OS === "ios" && !UIManager.hasViewManagerConfig(name)) {
        return View;
    }
    return requireNativeComponent(name);
}

/**
 * Wraps content whose texts are recorded as placeholders.
 */
export const SessionReplayMask = sessionReplayView("CountlySessionReplayMask");

/**
 * Wraps content that is recorded as one empty box.
 */
export const SessionReplayBlock = sessionReplayView("CountlySessionReplayBlock");
