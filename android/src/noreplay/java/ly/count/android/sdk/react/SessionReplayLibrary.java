package ly.count.android.sdk.react;

import android.view.View;
import ly.count.android.sdk.CountlyConfig;

/**
 * Session Replay of an app that does not include the native library: nothing is recorded, and calls that expect a
 * recording are logged.
 */
final class SessionReplayLibrary {

    private SessionReplayLibrary() {
    }

    static void enable(CountlyConfig config, boolean textMasking) {
        logMissing("enable");
    }

    static void start() {
        logMissing("start");
    }

    static void stop() {
        logMissing("stop");
    }

    static String sendRecording(String reason) {
        logMissing("sendRecording");
        return null;
    }

    static void maskView(View view) {
        // nothing is recorded, so there is nothing to hide
    }

    static void blockView(View view) {
        // nothing is recorded, so there is nothing to hide
    }

    private static void logMissing(String caller) {
        CountlyReactNativeImpl.log("sessionReplay, " + caller + ", omitting the call, the app does not include Session Replay: add 'countlySessionReplay=true' to android/gradle.properties", CountlyReactNativeImpl.LogLevel.WARNING);
    }
}
