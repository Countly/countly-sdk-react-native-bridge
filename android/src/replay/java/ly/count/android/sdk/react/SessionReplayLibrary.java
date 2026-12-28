package ly.count.android.sdk.react;

import android.view.View;
import ly.count.android.sdk.CountlyConfig;
import ly.count.android.sdk.sessionreplay.CountlySessionReplay;
import ly.count.android.sdk.sessionreplay.SessionReplayConfig;

/**
 * Session Replay of an app that includes the native library, see 'countlySessionReplay' in build.gradle.
 */
final class SessionReplayLibrary {

    private SessionReplayLibrary() {
    }

    static void enable(CountlyConfig config, boolean textMasking) {
        SessionReplayConfig replayConfig = new SessionReplayConfig();
        if (textMasking) {
            replayConfig.enableTextMasking();
        }
        CountlySessionReplay.sharedInstance().enable(config, replayConfig);
    }

    static void start() {
        CountlySessionReplay.sharedInstance().start();
    }

    static void stop() {
        CountlySessionReplay.sharedInstance().stop();
    }

    static String sendRecording(String reason) {
        return CountlySessionReplay.sharedInstance().sendRecording(reason);
    }

    static void maskView(View view) {
        CountlySessionReplay.sharedInstance().maskView(view);
    }

    static void blockView(View view) {
        CountlySessionReplay.sharedInstance().blockView(view);
    }
}
