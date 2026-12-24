#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// Session Replay of the app. Without the SessionReplay subspec nothing is recorded, and calls are logged.
@interface CountlyRNSessionReplay : NSObject
+ (void)enableWithTextMasking:(BOOL)textMasking;
+ (void)start;
+ (void)stop;
+ (nullable NSString *)sendRecordingWithReason:(nullable NSString *)reason;
@end

NS_ASSUME_NONNULL_END
