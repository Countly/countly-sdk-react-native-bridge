#import "CountlyRNSessionReplay.h"

// The SessionReplay subspec adds the library to the same target.
#if TARGET_OS_IOS && __has_include("CountlySessionReplay.h")
#import "CountlySessionReplay.h"
#define COUNTLY_RN_SESSION_REPLAY 1
#else
#define COUNTLY_RN_SESSION_REPLAY 0
#endif

void CountlyRNInternalLog(NSString *format, ...) NS_FORMAT_FUNCTION(1, 2);

#if !COUNTLY_RN_SESSION_REPLAY
static void CountlyRNLogSessionReplayMissing(NSString *caller) {
    CountlyRNInternalLog(@"sessionReplay, %@, omitting the call, the app does not include Session Replay: add the 'SessionReplay' subspec of the CountlyReactNative pod to ios/Podfile", caller);
}
#endif

@implementation CountlyRNSessionReplay

+ (void)enableWithTextMasking:(BOOL)textMasking {
#if COUNTLY_RN_SESSION_REPLAY
    CountlySessionReplayConfig *replayConfig = [[CountlySessionReplayConfig alloc] init];
    if (textMasking) {
        [replayConfig enableTextMasking];
    }
    [CountlySessionReplay.sharedInstance enableWithConfig:replayConfig];
#else
    CountlyRNLogSessionReplayMissing(@"enable");
#endif
}

+ (void)start {
#if COUNTLY_RN_SESSION_REPLAY
    [CountlySessionReplay.sharedInstance start];
#else
    CountlyRNLogSessionReplayMissing(@"start");
#endif
}

+ (void)stop {
#if COUNTLY_RN_SESSION_REPLAY
    [CountlySessionReplay.sharedInstance stop];
#else
    CountlyRNLogSessionReplayMissing(@"stop");
#endif
}

+ (NSString *)sendRecordingWithReason:(NSString *)reason {
#if COUNTLY_RN_SESSION_REPLAY
    return [CountlySessionReplay.sharedInstance sendRecordingWithReason:reason];
#else
    CountlyRNLogSessionReplayMissing(@"sendRecording");
    return nil;
#endif
}

@end
