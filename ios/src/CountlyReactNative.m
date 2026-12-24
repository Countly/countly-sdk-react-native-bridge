#import <React/RCTBridge.h>
#import <React/RCTEventDispatcher.h>
#import <React/RCTLog.h>
#import <React/RCTUtils.h>

#import "Countly.h"

#import "CountlyCommon.h"
#import "CountlyConsentManager.h"
#import "CountlyDeviceInfo.h"
#import "CountlyPersistency.h"
#import "CountlyPushNotifications.h"
#import "CountlyRNSessionReplay.h"
#import "CountlyReactNative.h"
#import "CountlyServerConfig.h"

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
#import "CountlyRNPushNotifications.h"
#endif

@interface CountlyPersistency ()
@property (nonatomic, strong) NSMutableArray *queuedRequests;
@property (nonatomic, strong) NSMutableArray *recordedEvents;
@end

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
@interface CountlyPushNotifications ()
@property (nonatomic) NSString *token;
@end
#endif

static NSString *const kCountlyRNHandledRequestKey = @"CountlyRNHandledRequestKey";

@interface CountlyRNRequestCaptureProtocol : NSURLProtocol
@end

@interface CountlyRNRequestCaptureProtocol () <NSURLSessionDataDelegate>
@property (nonatomic, strong) NSURLSession *session;
@property (nonatomic, strong) NSURLSessionDataTask *task;
@property (nonatomic, strong) NSMutableData *responseData;
@end

void CountlyRNInternalLog(NSString *format, ...) NS_FORMAT_FUNCTION(1, 2);

#if DEBUG
#define COUNTLY_RN_LOG(fmt, ...) CountlyRNInternalLog(fmt, ##__VA_ARGS__)
#else
#define COUNTLY_RN_LOG(...)
#endif

@interface CountlyFeedbackWidget ()
+ (CountlyFeedbackWidget *)createWithDictionary:(NSDictionary *)dictionary;
@property (nonatomic, readonly) NSString *widgetVersion;
@end

NSString *const kCountlyReactNativeSDKVersion = @"26.8.0";
#ifdef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
NSString *const kCountlyReactNativeSDKName = @"js-rnbnp-ios";
#else
NSString *const kCountlyReactNativeSDKName = @"js-rnb-ios";
#endif

static NSString *const kCountlyRNStarRatingConsent = @"star-rating";
/** YES when the feedback consent was given only for "star-rating", so that removing "star-rating" takes it away again. */
static BOOL feedbackFollowsStarRating = NO;
static const NSTimeInterval kJSFatalEchoWindowSeconds = 5;
static NSTimeInterval jsFatalCrashRecordedAt = 0;

CountlyConfig *config = nil; // alloc here
NSMutableArray<CLYFeature> *countlyFeatures = nil;
NSArray<CountlyFeedbackWidget *> *feedbackWidgetList = nil;
BOOL enablePushNotifications = true;
BOOL countlyRNRequestCaptureEnabled = false;
NSMutableArray<NSString *> *countlyRNCapturedRequests = nil;
NSURLSessionConfiguration *countlyRNForwardSessionConfiguration = nil;
NSString *countlyRNCapturedHost = nil;

NSString *const NAME_KEY = @"name";
NSString *const USERNAME_KEY = @"username";
NSString *const EMAIL_KEY = @"email";
NSString *const ORG_KEY = @"organization";
NSString *const PHONE_KEY = @"phone";
NSString *const PICTURE_KEY = @"picture";
NSString *const PICTURE_PATH_KEY = @"picturePath";
NSString *const GENDER_KEY = @"gender";
NSString *const BYEAR_KEY = @"byear";
NSString *const CUSTOM_KEY = @"custom";

NSString *const widgetShownCallbackName = @"widgetShownCallback";
NSString *const widgetClosedCallbackName = @"widgetClosedCallback";
NSString *const ratingWidgetCallbackName = @"ratingWidgetCallback";
NSString *const pushNotificationCallbackName = @"pushNotificationCallback";
NSString *const pushNotificationOpenedCallbackName = @"pushNotificationOpenedCallback";
NSString *const contentCallbackName = @"globalContentCallback";
NSString *const logListenerCallbackName = @"logListenerCallback";
NSString *const remoteConfigGlobalCallbackName = @"remoteConfigGlobalCallback";

/**
 * The level name the log listener of the JavaScript layer receives for a level of the native SDK.
 */
static NSString *CountlyRNLogLevelName(CLYInternalLogLevel level) {
    switch (level) {
        case CLYInternalLogLevelError:
            return @"error";
        case CLYInternalLogLevelWarning:
            return @"warning";
        case CLYInternalLogLevelInfo:
            return @"info";
        case CLYInternalLogLevelVerbose:
            return @"verbose";
        default:
            return @"debug";
    }
}

static void CountlyRNEnsureCapturedRequests(void) {
    if (countlyRNCapturedRequests == nil) {
        countlyRNCapturedRequests = NSMutableArray.new;
    }
}

static void CountlyRNResetCapturedRequests(void) {
    CountlyRNEnsureCapturedRequests();
    [countlyRNCapturedRequests removeAllObjects];
}

static NSData *CountlyRNBodyDataFromRequest(NSURLRequest *request) {
    if (request.HTTPBody != nil) {
        return request.HTTPBody;
    }

    if (request.HTTPBodyStream == nil) {
        return nil;
    }

    NSInputStream *bodyStream = request.HTTPBodyStream;
    [bodyStream open];

    NSMutableData *bodyData = NSMutableData.data;
    uint8_t buffer[1024];
    NSInteger bytesRead = 0;
    while ((bytesRead = [bodyStream read:buffer maxLength:sizeof(buffer)]) > 0) {
        [bodyData appendBytes:buffer length:(NSUInteger)bytesRead];
    }

    [bodyStream close];
    return bodyData.length > 0 ? bodyData.copy : nil;
}

static NSString *CountlyRNQueryLikePayloadFromRequest(NSURLRequest *request) {
    NSData *bodyData = CountlyRNBodyDataFromRequest(request);
    if (bodyData.length > 0) {
        NSString *bodyString = [[NSString alloc] initWithData:bodyData encoding:NSUTF8StringEncoding];
        if (bodyString.length > 0) {
            return bodyString;
        }
    }

    return request.URL.query ?: @"";
}

static void CountlyRNRecordCapturedRequest(NSURLRequest *request, NSString *kind) {
    CountlyRNEnsureCapturedRequests();

    NSString *payload = CountlyRNQueryLikePayloadFromRequest(request) ?: @"";
    NSMutableDictionary *capturedRequest = [[NSMutableDictionary alloc] init];
    capturedRequest[@"kind"] = kind ?: @"network";
    capturedRequest[@"url"] = request.URL.absoluteString ?: @"";
    capturedRequest[@"path"] = request.URL.path ?: @"";
    capturedRequest[@"httpMethod"] = request.HTTPMethod ?: @"GET";
    capturedRequest[@"requestData"] = payload;

    NSError *error = nil;
    NSData *jsonData = [NSJSONSerialization dataWithJSONObject:capturedRequest options:0 error:&error];
    if (error == nil && jsonData != nil) {
        NSString *jsonString = [[NSString alloc] initWithData:jsonData encoding:NSUTF8StringEncoding];
        if (jsonString.length > 0) {
            [countlyRNCapturedRequests addObject:jsonString];
        }
    }
}

static BOOL CountlyRNShouldCaptureRequest(NSURLRequest *request) {
    if (!countlyRNRequestCaptureEnabled || request.URL == nil) {
        return NO;
    }

    if ([NSURLProtocol propertyForKey:kCountlyRNHandledRequestKey inRequest:request]) {
        return NO;
    }

    if (countlyRNCapturedHost.length == 0) {
        return NO;
    }

    return [request.URL.host isEqualToString:countlyRNCapturedHost];
}

static NSURLSessionConfiguration *CountlyRNRequestCaptureConfiguration(NSURLSessionConfiguration *sourceConfiguration) {
    NSURLSessionConfiguration *sessionConfiguration = [sourceConfiguration copy] ?: NSURLSessionConfiguration.defaultSessionConfiguration;
    NSMutableArray<Class> *protocolClasses = [NSMutableArray arrayWithArray:sessionConfiguration.protocolClasses ?: @[]];
    if (![protocolClasses containsObject:CountlyRNRequestCaptureProtocol.class]) {
        [protocolClasses insertObject:CountlyRNRequestCaptureProtocol.class atIndex:0];
    }
    sessionConfiguration.protocolClasses = protocolClasses;

    countlyRNForwardSessionConfiguration = [sourceConfiguration copy] ?: NSURLSessionConfiguration.defaultSessionConfiguration;
    NSMutableArray<Class> *forwardProtocolClasses = [NSMutableArray arrayWithArray:countlyRNForwardSessionConfiguration.protocolClasses ?: @[]];
    [forwardProtocolClasses removeObject:CountlyRNRequestCaptureProtocol.class];
    countlyRNForwardSessionConfiguration.protocolClasses = forwardProtocolClasses;

    return sessionConfiguration;
}

static NSData *CountlyRNCapturedResponseDataForRequest(NSURLRequest *request) {
    NSString *path = request.URL.path ?: @"";

    if ([path isEqualToString:@"/i"]) {
        return [@"{\"result\":\"Success\"}" dataUsingEncoding:NSUTF8StringEncoding];
    }

    return [@"{}" dataUsingEncoding:NSUTF8StringEncoding];
}

@implementation CountlyRNRequestCaptureProtocol

+ (BOOL)canInitWithRequest:(NSURLRequest *)request {
    return CountlyRNShouldCaptureRequest(request);
}

+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request {
    return request;
}

- (void)startLoading {
    NSMutableURLRequest *mutableRequest = [self.request mutableCopy];
    [NSURLProtocol setProperty:@YES forKey:kCountlyRNHandledRequestKey inRequest:mutableRequest];
    CountlyRNRecordCapturedRequest(mutableRequest, @"direct");

    NSData *responseData = CountlyRNCapturedResponseDataForRequest(mutableRequest);
    NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:mutableRequest.URL statusCode:200 HTTPVersion:nil headerFields:@{ @"Content-Type": @"application/json" }];
    [self.client URLProtocol:self didReceiveResponse:response cacheStoragePolicy:NSURLCacheStorageNotAllowed];
    [self.client URLProtocol:self didLoadData:responseData];
    [self.client URLProtocolDidFinishLoading:self];
}

- (void)stopLoading {
    [self.task cancel];
    [self.session invalidateAndCancel];
    self.task = nil;
    self.session = nil;
    self.responseData = nil;
}

@end

@interface CountlyReactNative () <CountlyLoggerDelegate>
@end

@implementation CountlyReactNative
NSString *const kCountlyNotificationPersistencyKey = @"kCountlyNotificationPersistencyKey";

- (instancetype)init {
    if (self = [super init]) {
    }

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    [CountlyRNPushNotifications.sharedInstance setCountlyReactNative:self];
#endif

    return self;
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (NSArray<NSString *> *)supportedEvents {
    return @[ pushNotificationCallbackName, pushNotificationOpenedCallbackName, ratingWidgetCallbackName, widgetShownCallbackName, widgetClosedCallbackName, contentCallbackName, logListenerCallbackName, remoteConfigGlobalCallbackName ];
}

/**
 * Passes a log line of the native SDK to the log listener of the JavaScript layer.
 */
- (void)internalLog:(NSString *)log withLevel:(CLYInternalLogLevel)level {
    [self sendEventWithName:logListenerCallbackName body:@{@"message" : log ?: @"", @"level" : CountlyRNLogLevelName(level)}];
}

- (NSString *)toJSONString:(id)object {
    if (!object || ![NSJSONSerialization isValidJSONObject:object]) {
        return nil;
    }

    NSError *error = nil;
    NSData *jsonData = [NSJSONSerialization dataWithJSONObject:object options:0 error:&error];
    if (error || !jsonData) {
        return nil;
    }

    return [[NSString alloc] initWithData:jsonData encoding:NSUTF8StringEncoding];
}

- (NSDictionary *)segmentationDictionaryFromArguments:(NSArray *)arguments startIndex:(NSInteger)startIndex {
    if (arguments == nil || arguments.count <= startIndex) {
        return nil;
    }

    NSMutableDictionary *dict = [[NSMutableDictionary alloc] init];
    for (NSInteger index = startIndex; index + 1 < arguments.count; index += 2) {
        id key = [arguments objectAtIndex:index];
        if (![key isKindOfClass:[NSString class]]) {
            continue;
        }

        id value = [arguments objectAtIndex:index + 1];
        if (value != nil && value != (id)kCFNull) {
            dict[(NSString *)key] = value;
        }
    }

    return dict.count > 0 ? dict : nil;
}

RCT_EXPORT_MODULE();

RCT_REMAP_METHOD(init, params : (NSArray *)arguments initWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
        COUNTLY_RN_LOG(@"Initializing...");

        NSString *args = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
        NSData *data = [args isKindOfClass:[NSString class]] ? [args dataUsingEncoding:NSUTF8StringEncoding] : nil;
        id jsonOutput = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
        if (![jsonOutput isKindOfClass:[NSDictionary class]]) {
            CountlyRNInternalLog(@"init, the config could not be read");
            reject(@"COUNTLY_INIT_FAILED", @"the config could not be read", nil);
            return;
        }

        [self populateConfig:jsonOutput];

      CountlyCommon.sharedInstance.SDKName = kCountlyReactNativeSDKName;
      CountlyCommon.sharedInstance.SDKVersion = kCountlyReactNativeSDKVersion;

      if (config.host.length == 0 || config.appKey.length == 0) {
          CountlyRNInternalLog(@"init, the server URL and the app key must be non-empty texts");
          reject(@"COUNTLY_INIT_FAILED", @"the server URL and the app key must be non-empty texts", nil);
          return;
      }

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
      if (enablePushNotifications) {
          [self addCountlyFeature:CLYPushNotifications];
      }
#endif
      dispatch_async(dispatch_get_main_queue(), ^{
        [[Countly sharedInstance] startWithConfig:config];
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
        [CountlyRNPushNotifications.sharedInstance recordPushActions];
#endif
        resolve(@"Success");
      });
    });
}

/**
 * Returns the value when it is a non-empty text, so that missing, null or wrongly typed config values are treated alike.
 *
 * @param value a value from the start-up config
 * @return the text, or nil
 */
- (NSString *)textOrNil:(id)value {
    return [value isKindOfClass:[NSString class]] && [(NSString *)value length] > 0 ? value : nil;
}

/**
 * Translates consent names from JS to the iOS SDK, which has no star rating consent: its star rating dialog and rating
 * widget follow the feedback consent.
 *
 * @param consents feature names from JS
 * @param starRatingAsFeedback YES to use "feedback" for "star-rating", NO to leave "star-rating" out
 * @return the names for the iOS SDK
 */
- (NSArray<CLYConsent> *)iOSConsentsFrom:(NSArray *)consents starRatingAsFeedback:(BOOL)starRatingAsFeedback {
    if (![consents containsObject:kCountlyRNStarRatingConsent]) {
        return consents;
    }
    NSMutableArray<CLYConsent> *translated = [consents mutableCopy];
    [translated removeObject:kCountlyRNStarRatingConsent];
    if (starRatingAsFeedback) {
        [translated addObject:CLYConsentFeedback];
    }
    return translated;
}

/**
 * Converts direct attribution campaign data to the JSON text the iOS SDK expects.
 *
 * @param value campaign data as JSON text or as a dictionary
 * @return the campaign data as JSON text, or nil when it is missing or neither text nor a dictionary
 */
- (NSString *)campaignDataText:(id)value {
    if ([value isKindOfClass:[NSDictionary class]]) {
        return [self toJSONString:value];
    }
    return [self textOrNil:value];
}

/**
 * Keeps the entries of a dictionary that have a text key, converting number and boolean values to text and skipping the others.
 *
 * @param value a dictionary from JS
 * @return a dictionary of texts, or nil when the value is not a dictionary
 */
- (NSDictionary<NSString *, NSString *> *)textDictionary:(id)value {
    if (![value isKindOfClass:[NSDictionary class]]) {
        return nil;
    }
    NSMutableDictionary<NSString *, NSString *> *texts = NSMutableDictionary.new;
    [(NSDictionary *)value enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
        if (![key isKindOfClass:[NSString class]]) {
            return;
        }
        if ([obj isKindOfClass:[NSString class]]) {
            texts[key] = obj;
        } else if ([obj isKindOfClass:[NSNumber class]]) {
            texts[key] = [obj stringValue];
        }
    }];
    return texts;
}

- (void) populateConfig:(id) json {
    if (config == nil) {
      config = CountlyConfig.new;
    }

    NSString *serverurl = [self textOrNil:json[@"serverURL"]];
    NSString *appkey = [self textOrNil:json[@"appKey"]];
    NSString *deviceID = [self textOrNil:json[@"deviceID"]];
    config.appKey = appkey;
    config.host = serverurl;
    config.alwaysUsePOST = YES;

    if (deviceID != nil) {
        if ([deviceID isEqual:@"TemporaryDeviceID"]) {
            config.deviceID = CLYTemporaryDeviceID;
        } else {
            config.deviceID = deviceID;
        }
    }
    if ([json[@"clearStoredDeviceID"] boolValue]) {
        config.resetStoredDeviceID = YES;
    }

    id loggingEnabled = json[@"loggingEnabled"];
    if ([loggingEnabled respondsToSelector:@selector(boolValue)]) {
        config.enableDebug = [loggingEnabled boolValue];
        if (config.enableDebug) {
            config.internalLogLevel = CLYInternalLogLevelVerbose;
        }
    }

    if (json[@"logListener"]) {
        config.loggerDelegate = self;
        // the listener gets every level, also the verbose lines the default level leaves out
        config.internalLogLevel = CLYInternalLogLevelVerbose;
    }

    if (json[@"shouldRequireConsent"]) {
        config.requiresConsent = YES;
    }

    NSString *tamperingProtectionSalt = [self textOrNil:json[@"tamperingProtectionSalt"]];
    if (tamperingProtectionSalt) {
        config.secretSalt = tamperingProtectionSalt;
    }

    BOOL followsStarRating = feedbackFollowsStarRating;
    id consents = json[@"consents"];
    if ([consents isKindOfClass:[NSString class]]) {
        consents = @[ consents ];
    }
    if ([consents isKindOfClass:[NSArray class]]) {
        NSMutableArray<CLYConsent> *consentNames = NSMutableArray.new;
        for (id consent in (NSArray *)consents) {
            if ([consent isKindOfClass:[NSString class]] && [(NSString *)consent length] > 0) {
                [consentNames addObject:consent];
            }
        }
        followsStarRating = [consentNames containsObject:kCountlyRNStarRatingConsent] && ![consentNames containsObject:CLYConsentFeedback];
        if (consentNames.count > 0) {
            config.consents = [self iOSConsentsFrom:consentNames starRatingAsFeedback:YES];
        } else {
            // the iOS SDK sends its consent state at init for no list, but not for an empty one, and the config can hold the list of an init that failed
            config.consents = (NSArray<CLYConsent> *_Nonnull)nil;
        }
    } else if (consents != nil) {
        CountlyRNInternalLog(@"init, consents should be a feature name or a list of feature names, skipping them");
    }
    if ([json[@"enableAllConsents"] boolValue]) {
        followsStarRating = NO;
        config.enableAllConsents = YES;
    }
    // a running SDK refuses the start that follows, after a JavaScript reload for example, and keeps the consents it has
    if (!CountlyCommon.sharedInstance.hasStarted_) {
        feedbackFollowsStarRating = followsStarRating;
    }

    NSString *starRatingTextMessage = [self textOrNil:json[@"starRatingTextMessage"]];
    if (starRatingTextMessage) {
        config.starRatingMessage = starRatingTextMessage;
    }
    // Limits -----------------------------------------------
    // maxKeyLength
    NSNumber *maxKeyLength = json[@"maxKeyLength"];
    if (maxKeyLength != nil) {
        [config.sdkInternalLimits setMaxKeyLength:[maxKeyLength intValue]];
    }
    NSNumber *maxValueSize = json[@"maxValueSize"];
    if (maxValueSize != nil) {
        [config.sdkInternalLimits setMaxValueSize:[maxValueSize intValue]];
    }
    NSNumber *maxSegmentationValues = json[@"maxSegmentationValues"];
    if (maxSegmentationValues != nil) {
        [config.sdkInternalLimits setMaxSegmentationValues:[maxSegmentationValues intValue]];
    }
    NSNumber *maxBreadcrumbCount = json[@"maxBreadcrumbCount"];
    if (maxBreadcrumbCount != nil) {
        [config.sdkInternalLimits setMaxBreadcrumbCount:[maxBreadcrumbCount intValue]];
    }
    NSNumber *maxStackTraceLineLength = json[@"maxStackTraceLineLength"];
    if (maxStackTraceLineLength != nil) {
        [config.sdkInternalLimits setMaxStackTraceLineLength:[maxStackTraceLineLength intValue]];
    }
    NSNumber *maxStackTraceLinesPerThread = json[@"maxStackTraceLinesPerThread"];
    if (maxStackTraceLinesPerThread != nil) {
        [config.sdkInternalLimits setMaxStackTraceLinesPerThread:[maxStackTraceLinesPerThread intValue]];
    }
    NSNumber *maxValueSizePicture = json[@"maxValueSizePicture"];
    if (maxValueSizePicture != nil) {
        [config.sdkInternalLimits setMaxValueSizePicture:[maxValueSizePicture intValue]];
    }
    // Limits End -------------------------------------------
    NSDictionary *sessionReplay = json[@"sessionReplay"];
    if ([sessionReplay isKindOfClass:[NSDictionary class]]) {
        [CountlyRNSessionReplay enableWithTextMasking:[sessionReplay[@"textMasking"] boolValue]];
    }
    NSNumber *timerInt = json[@"setZoneTimerInterval"];
    if (timerInt != nil) {
        [config.content setZoneTimerInterval:[timerInt intValue]];
    }
    if(json[@"setGlobalContentCallback"]) {
        [config.content setGlobalContentCallback:^(ContentStatus contentStatus, NSDictionary<NSString *,id> * _Nonnull contentData) {
            NSMutableDictionary *contentDataDict = [[NSMutableDictionary alloc] init];
            [contentDataDict setObject:(contentStatus == COMPLETED ? @"COMPLETED" : @"CLOSED") forKey:@"status"];
            [contentDataDict setObject:contentData ?: @{} forKey:@"data"];
            NSError *error;
            NSData *contentDataJson = [NSJSONSerialization dataWithJSONObject:contentDataDict options:0 error:&error];
            NSString *contentDataString = [[NSString alloc] initWithData:contentDataJson encoding:NSUTF8StringEncoding];

            [self sendEventWithName:contentCallbackName body:contentDataString];
        }];
    }
    NSString *webViewDisplayOption = json[@"webViewDisplayOption"];
    if ([webViewDisplayOption isKindOfClass:[NSString class]]) {
        if ([webViewDisplayOption isEqualToString:@"SAFE_AREA"]) {
            [config.content setWebviewDisplayOption:SAFE_AREA];
        } else {
            [config.content setWebviewDisplayOption:IMMERSIVE];
        }
    }
    if ([json[@"disableAutoContentTriggers"] boolValue]) {
        [config.content disableAutoContentTriggers];
    }
    // APM ------------------------------------------------
    NSNumber *enableForegroundBackground = json[@"enableForegroundBackground"];
    if (enableForegroundBackground != nil) {
        config.apm.enableForegroundBackgroundTracking = [enableForegroundBackground boolValue];
    }
    NSNumber *enableManualAppLoaded = json[@"enableManualAppLoaded"];
    if (enableManualAppLoaded != nil) {
        config.apm.enableManualAppLoadedTrigger = [enableManualAppLoaded boolValue];
    }
    NSNumber *trackAppStartTime = json[@"trackAppStartTime"];
    if (trackAppStartTime != nil) {
        config.apm.enableAppStartTimeTracking = [trackAppStartTime boolValue];
    }
    NSNumber *startTSOverride = json[@"startTSOverride"];
    if (startTSOverride != nil) {
        [config.apm setAppStartTimestampOverride:[startTSOverride longLongValue]];
    }
    // APM END --------------------------------------------
    if (json[@"enablePreviousNameRecording"]) {
        config.experimental.enablePreviousNameRecording = YES;
    }
    if (json[@"enableVisibilityTracking"]) {
        config.experimental.enableVisibiltyTracking = YES;
    }
    NSNumber *enableAutomaticViewTracking = json[@"enableAutomaticViewTracking"];
    if (enableAutomaticViewTracking != nil) {
        config.enableAutomaticViewTracking = [enableAutomaticViewTracking boolValue];
    }
    NSArray *automaticViewTrackingExclusionList = json[@"automaticViewTrackingExclusionList"];
    if ([automaticViewTrackingExclusionList isKindOfClass:[NSArray class]]) {
        config.automaticViewTrackingExclusionList = automaticViewTrackingExclusionList;
    }
    NSDictionary *globalViewSegmentation = json[@"globalViewSegmentation"];
    if ([globalViewSegmentation isKindOfClass:[NSDictionary class]]) {
        config.globalViewSegmentation = globalViewSegmentation;
    }

    if (json[@"crashReporting"]) {
        [self addCountlyFeature:CLYCrashReporting];
        config.crashes.crashFilterCallback = ^BOOL(CountlyCrashData *crashData) {
            return [CountlyReactNative isEchoOfRecordedJSFatal:crashData];
        };
    }
    NSDictionary *customCrashSegmentation = json[@"customCrashSegmentation"];
    if ([customCrashSegmentation isKindOfClass:[NSDictionary class]] && customCrashSegmentation.count > 0) {
        config.crashSegmentation = customCrashSegmentation;
    }

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    NSDictionary *pushJson = json[@"pushNotification"];
    if ([pushJson isKindOfClass:[NSDictionary class]]) {
        // The token type codes come from Countly.messagingMode; production means no test mode for the SDK.
        NSString *tokenType = [self textOrNil:pushJson[@"tokenType"]];
        if ([tokenType isEqualToString:@"1"]) {
            config.pushTestMode = CLYPushTestModeDevelopment;
        } else if ([tokenType isEqualToString:@"2"]) {
            config.pushTestMode = CLYPushTestModeTestFlightOrAdHoc;
        } else if (tokenType != nil) {
            config.pushTestMode = nil;
        }
    }
#endif

    if (json[@"locationCountryCode"] || json[@"locationCity"] || json[@"locationGpsCoordinates"] || json[@"locationIpAddress"]) {
        NSString *countryCode = [self textOrNil:json[@"locationCountryCode"]];
        NSString *city = [self textOrNil:json[@"locationCity"]];
        NSString *locationString = [self textOrNil:json[@"locationGpsCoordinates"]];
        NSString *ipAddress = [self textOrNil:json[@"locationIpAddress"]];

        if (locationString != nil && ![locationString isEqualToString:@"null"]) {
            CLLocationCoordinate2D locationCoordinate = [self getCoordinate:locationString];
            config.location = locationCoordinate;
        }
        if (city != nil && ![city isEqualToString:@"null"]) {
            config.city = city;
        }
        if (countryCode != nil && ![countryCode isEqualToString:@"null"]) {
            config.ISOCountryCode = countryCode;
        }
        if (ipAddress != nil && ![ipAddress isEqualToString:@"null"]) {
            config.IP = ipAddress;
        }
    }
    if ([json[@"disableLocation"] boolValue]) {
        config.disableLocation = YES;
    }

    if (json[@"campaignType"]) {
        NSString *campaignType = [self textOrNil:json[@"campaignType"]];
        NSString *campaignData = [self campaignDataText:json[@"campaignData"]];
        if (campaignType && campaignData) {
            config.campaignType = campaignType;
            config.campaignData = campaignData;
        } else {
            CountlyRNInternalLog(@"init, direct attribution needs a campaign type and campaign data, skipping it");
        }
    }

    if (json[@"attributionValues"]) {
        NSDictionary *attributionValues = [self textDictionary:json[@"attributionValues"]];
        if (attributionValues.count > 0) {
            config.indirectAttribution = attributionValues;
        } else {
            CountlyRNInternalLog(@"init, indirect attribution values must be an object of text values, skipping them");
        }
    }

    if (json[@"requestTimeoutDuration"]) {
        NSNumber *timeout = json[@"requestTimeoutDuration"];
        if ([timeout intValue] > 0) {
            config.requestTimeoutDuration = [timeout intValue];
        } else {
            COUNTLY_RN_LOG(@"setRequestTimeoutDuration: failure, timeout value must be greater than 0");
        }
    }

    if (json[@"manualSessionHandling"]) {
        config.manualSessionHandling = [json[@"manualSessionHandling"] boolValue];
    }
    if (json[@"enableManualSessionControlHybridMode"]) {
        config.enableManualSessionControlHybridMode = [json[@"enableManualSessionControlHybridMode"] boolValue];
    }
    NSNumber *sessionUpdateTimerDelay = json[@"sessionUpdateTimerDelay"];
    // NSTimer repeats almost continuously for an interval of 0 or less, so the iOS SDK must never get one.
    if ([sessionUpdateTimerDelay isKindOfClass:[NSNumber class]] && [sessionUpdateTimerDelay intValue] >= 1) {
        config.updateSessionPeriod = [sessionUpdateTimerDelay intValue];
    }

    NSNumber *eventQueueSizeThreshold = json[@"eventQueueSizeThreshold"];
    if ([eventQueueSizeThreshold isKindOfClass:[NSNumber class]] && [eventQueueSizeThreshold intValue] >= 1) {
        config.eventSendThreshold = [eventQueueSizeThreshold unsignedIntegerValue];
    }
    NSNumber *maxRequestQueueSize = json[@"maxRequestQueueSize"];
    if ([maxRequestQueueSize isKindOfClass:[NSNumber class]] && [maxRequestQueueSize intValue] >= 1) {
        config.storedRequestsLimit = [maxRequestQueueSize unsignedIntegerValue];
    }
    NSNumber *requestDropAgeHours = json[@"requestDropAgeHours"];
    if ([requestDropAgeHours isKindOfClass:[NSNumber class]] && [requestDropAgeHours intValue] >= 0) {
        config.requestDropAgeHours = [requestDropAgeHours unsignedIntegerValue];
    }

    NSDictionary *metricOverride = [self textDictionary:json[@"metricOverride"]];
    if (metricOverride.count > 0) {
        config.customMetrics = metricOverride;
    }

    NSNumber *trackOrientationChanges = json[@"trackOrientationChanges"];
    if ([trackOrientationChanges isKindOfClass:[NSNumber class]]) {
        config.enableOrientationTracking = [trackOrientationChanges boolValue];
    }

    NSDictionary *userProperties = [self userPropertiesFromUserData:json[@"userProperties"]];
    if (userProperties.count > 0) {
        config.providedUserProperties = userProperties;
    }

    if ([json[@"enableRemoteConfigAutomaticTriggers"] boolValue]) {
        config.enableRemoteConfigAutomaticTriggers = YES;
    }
    if ([json[@"enableRemoteConfigValueCaching"] boolValue]) {
        config.enableRemoteConfigValueCaching = YES;
    }
    if ([json[@"enrollABOnRCDownload"] boolValue]) {
        config.enrollABOnRCDownload = YES;
    }
    if ([json[@"remoteConfigGlobalCallback"] boolValue]) {
        [config remoteConfigRegisterGlobalCallback:^(CLYRequestResult response, NSError *error, BOOL fullValueUpdate, NSDictionary<NSString *, CountlyRCData *> *downloadedValues) {
          [self sendRemoteConfigDownloadResult:response error:error fullValueUpdate:fullValueUpdate downloadedValues:downloadedValues];
        }];
    }

    NSDictionary *customNetworkRequestHeaders = json[@"customNetworkRequestHeaders"];
    if ([customNetworkRequestHeaders isKindOfClass:[NSDictionary class]] && customNetworkRequestHeaders.count > 0) {
        NSURLSessionConfiguration *sessionConfiguration = config.URLSessionConfiguration ?: NSURLSessionConfiguration.defaultSessionConfiguration;
        NSMutableDictionary *headerValues = [[NSMutableDictionary alloc] init];
        if ([sessionConfiguration.HTTPAdditionalHeaders isKindOfClass:[NSDictionary class]]) {
            [headerValues addEntriesFromDictionary:(NSDictionary *)sessionConfiguration.HTTPAdditionalHeaders];
        }

        [customNetworkRequestHeaders enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
            if ([key isKindOfClass:[NSString class]] && [obj isKindOfClass:[NSString class]] && [(NSString *)key length] > 0) {
                headerValues[key] = obj;
            }
        }];

        sessionConfiguration.HTTPAdditionalHeaders = [headerValues copy];
        config.URLSessionConfiguration = sessionConfiguration;
    }

    if (json[@"disableViewRestartForManualRecording"]) {
        config.disableViewRestartForManualRecording = [json[@"disableViewRestartForManualRecording"] boolValue];
    }

    NSURLSessionConfiguration *sessionConfiguration = config.URLSessionConfiguration ?: NSURLSessionConfiguration.defaultSessionConfiguration;
    config.URLSessionConfiguration = CountlyRNRequestCaptureConfiguration(sessionConfiguration);

    NSURLComponents *serverURLComponents = serverurl ? [NSURLComponents componentsWithString:serverurl] : nil;
    countlyRNCapturedHost = serverURLComponents.host;

    if (json[@"disableSDKBehaviorSettingsUpdates"]) {
        config.disableSDKBehaviorSettingsUpdates = [json[@"disableSDKBehaviorSettingsUpdates"] boolValue];
    }
    if (json[@"disableBackoffMechanism"]) {
        config.disableBackoffMechanism = [json[@"disableBackoffMechanism"] boolValue];
    }
    if (json[@"enableRequestCompression"]) {
        config.enableRequestCompression = [json[@"enableRequestCompression"] boolValue];
    }
    if (json[@"disableHealthCheck"]) {
        config.disableHealthCheck = [json[@"disableHealthCheck"] boolValue];
    }
    if (json[@"sdkBehaviorSettings"]) {
        if (![json[@"sdkBehaviorSettings"] isKindOfClass:[NSString class]]) {
            NSError *error;
            NSData *jsonData = [NSJSONSerialization dataWithJSONObject:json[@"sdkBehaviorSettings"] options:0 error:&error];
            if (error) {
                COUNTLY_RN_LOG(@"Error serializing sdkBehaviorSettings: %@", error.localizedDescription);
            } else {
                config.sdkBehaviorSettings = [[NSString alloc] initWithData:jsonData encoding:NSUTF8StringEncoding];
            }
        } else {
            config.sdkBehaviorSettings = json[@"sdkBehaviorSettings"];
        }
    }
}

RCT_EXPORT_METHOD(setID : (NSString *)newDeviceID) { 
    dispatch_async(dispatch_get_main_queue(), ^{ 
        if ([newDeviceID isEqualToString:@"TemporaryDeviceID"]) {
            [Countly.sharedInstance enableTemporaryDeviceIDMode];
        } else {
            [Countly.sharedInstance setID:newDeviceID];
        }
    });
}

RCT_EXPORT_METHOD(recordEvent : (NSDictionary *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *eventName = [arguments objectForKey:@"n"];

        NSNumber *countNumber = [arguments objectForKey:@"c"];
        int countInt = [countNumber intValue];

        NSNumber *sumNumber = [arguments objectForKey:@"s"];
        double sumDouble = [sumNumber doubleValue];

        NSMutableDictionary *dict = nil;
        NSArray *segments = [arguments objectForKey:@"g"];
        if (segments != nil) {
            dict = [[NSMutableDictionary alloc] init];
            for (int i = 0, il = (int)segments.count; i + 1 < il; i += 2) {
                dict[[segments objectAtIndex:i]] = [segments objectAtIndex:i + 1];
            }
        }
        [[Countly sharedInstance] recordEvent:eventName segmentation:dict count:countInt sum:sumDouble];
    });
}

RCT_REMAP_METHOD(startAutoStoppedView, params : (NSArray *)arguments startAutoStoppedViewWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewName = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            NSString *viewID = [[Countly.sharedInstance views] startAutoStoppedView:viewName segmentation:dict];
            resolve(viewID ?: [NSNull null]);
        });
}

RCT_REMAP_METHOD(startView, params : (NSArray *)arguments startViewWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewName = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            NSString *viewID = [[Countly.sharedInstance views] startView:viewName segmentation:dict];
            resolve(viewID ?: [NSNull null]);
        });
}

RCT_EXPORT_METHOD(stopViewWithName : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewName = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            [[Countly.sharedInstance views] stopViewWithName:viewName segmentation:dict];
        });
}

RCT_EXPORT_METHOD(stopViewWithID : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewID = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            [[Countly.sharedInstance views] stopViewWithID:viewID segmentation:dict];
        });
}

RCT_EXPORT_METHOD(stopAllViews : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:0];
            [[Countly.sharedInstance views] stopAllViews:dict];
        });
}

RCT_EXPORT_METHOD(pauseViewWithID : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewID = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            [[Countly.sharedInstance views] pauseViewWithID:viewID];
        });
}

RCT_EXPORT_METHOD(resumeViewWithID : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewID = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            [[Countly.sharedInstance views] resumeViewWithID:viewID];
        });
}

RCT_EXPORT_METHOD(addSegmentationToViewWithID : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewID = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            [[Countly.sharedInstance views] addSegmentationToViewWithID:viewID segmentation:dict];
        });
}

RCT_EXPORT_METHOD(addSegmentationToViewWithName : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *viewName = arguments.count > 0 ? [arguments objectAtIndex:0] : nil;
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:1];
            [[Countly.sharedInstance views] addSegmentationToViewWithName:viewName segmentation:dict];
        });
}

RCT_EXPORT_METHOD(setGlobalViewSegmentation : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:0];
            [[Countly.sharedInstance views] setGlobalViewSegmentation:dict];
        });
}

RCT_EXPORT_METHOD(updateGlobalViewSegmentation : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSDictionary *dict = [self segmentationDictionaryFromArguments:arguments startIndex:0];
            [[Countly.sharedInstance views] updateGlobalViewSegmentation:dict];
        });
}

RCT_EXPORT_METHOD(setLoggingEnabled : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      BOOL boolean = [[arguments objectAtIndex:0] boolValue];
      if (config == nil) {
          config = CountlyConfig.new;
      }
      if (boolean) {
          config.enableDebug = YES;
          config.internalLogLevel = CLYInternalLogLevelVerbose;
      } else {
          config.enableDebug = NO;
      }
    });
}

RCT_REMAP_METHOD(setUserData, params : (NSArray *)arguments setUserDataWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSDictionary *userData = [arguments objectAtIndex:0];
      [self setUserDataInternal:userData];
      resolve(@"Success");
    });
}

RCT_EXPORT_METHOD(disablePushNotifications) {
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    dispatch_async(dispatch_get_main_queue(), ^{
      enablePushNotifications = false;
    });
#endif
}

RCT_EXPORT_METHOD(sendPushToken : (NSArray *)arguments) {
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *token = arguments.count > 0 ? [self textOrNil:[arguments objectAtIndex:0]] : nil;
      if (!token) {
          CountlyRNInternalLog(@"sendPushToken, the push token is empty, skipping it");
          return;
      }
      CountlyPushNotifications *pushNotifications = CountlyPushNotifications.sharedInstance;
      if (!pushNotifications) {
          CountlyRNInternalLog(@"sendPushToken, 'init' must be called before 'sendPushToken'");
          return;
      }
      // The SDK sends the token itself, so consent, the test mode and the notification permission rules apply to it.
      pushNotifications.token = token;
      // Init copies the test mode only when Countly push is on, so it is set here for apps that handle push with another library.
      pushNotifications.pushTestMode = config.pushTestMode;
      [pushNotifications sendToken];
    });
#endif
}

RCT_EXPORT_METHOD(askForNotificationPermission : (NSArray *)arguments) {
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    [CountlyRNPushNotifications.sharedInstance askForNotificationPermission];
#endif
}
RCT_EXPORT_METHOD(registerForNotification : (NSArray *)arguments) {
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    [CountlyRNPushNotifications.sharedInstance registerForNotification];
#endif
};

/**
 * Starts delivering push notification taps to JS.
 */
RCT_EXPORT_METHOD(registerForNotificationOpened : (NSArray *)arguments) {
#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
    [CountlyRNPushNotifications.sharedInstance registerForNotificationOpened];
#endif
};

#ifndef COUNTLY_EXCLUDE_PUSHNOTIFICATIONS
- (void)notificationCallback:(NSString *_Nullable)notificationJson {
    [self sendEventWithName:pushNotificationCallbackName body:notificationJson];
}

/**
 * Sends a push notification tap to the JS listener registered with registerForNotificationOpened.
 *
 * @param notificationJson JSON text with the notification's data and the action index
 */
- (void)notificationOpenedCallback:(NSString *_Nullable)notificationJson {
    [self sendEventWithName:pushNotificationOpenedCallbackName body:notificationJson];
}

+ (void)startObservingNotifications {
    [CountlyRNPushNotifications.sharedInstance startObservingNotifications];
}

+ (void)onNotification:(NSDictionary *_Nullable)notification {
    [CountlyRNPushNotifications.sharedInstance onNotification:notification];
}
+ (void)onNotificationResponse:(UNNotificationResponse *_Nullable)response {
    [CountlyRNPushNotifications.sharedInstance onNotificationResponse:response];
}
#else
/**
 * No-push package: does nothing, because there are no push notifications to deliver.
 */
- (void)notificationCallback:(NSString *_Nullable)notificationJson {
}

/**
 * No-push package: does nothing, because there are no push notification taps to deliver.
 */
- (void)notificationOpenedCallback:(NSString *_Nullable)notificationJson {
}

/**
 * No-push package: logs that push notifications are not part of this package.
 */
+ (void)startObservingNotifications {
    CountlyRNInternalLog(@"startObservingNotifications, push notifications are not part of the no-push package, ignoring the call");
}

/**
 * No-push package: logs that push notifications are not part of this package.
 */
+ (void)onNotification:(NSDictionary *_Nullable)notification {
    CountlyRNInternalLog(@"onNotification, push notifications are not part of the no-push package, ignoring the call");
}

/**
 * No-push package: logs that push notifications are not part of this package.
 */
+ (void)onNotificationResponse:(UNNotificationResponse *_Nullable)response {
    CountlyRNInternalLog(@"onNotificationResponse, push notifications are not part of the no-push package, ignoring the call");
}
#endif

+ (void)log:(NSString *)theMessage {
    if (config.enableDebug == YES) {
        COUNTLY_RN_LOG(@"%@", theMessage);
    }
}

RCT_REMAP_METHOD(getCurrentDeviceId, getCurrentDeviceIdWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      id value = [Countly.sharedInstance deviceID];
      if (value) {
          resolve(value);
      } else {
          NSString *value = @"deviceIdNotFound";
          resolve(value);
      }
    });
}

RCT_REMAP_METHOD(getDeviceIDType, getDeviceIDTypeWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
        CLYDeviceIDType deviceIDType = [Countly.sharedInstance deviceIDType];
        NSNumber *deviceIDTypeInt = NULL;
        if ([deviceIDType isEqualToString:CLYDeviceIDTypeCustom]) {
            deviceIDTypeInt = @20202;
        } else if ([deviceIDType isEqualToString:CLYDeviceIDTypeTemporary]) {
            deviceIDTypeInt = @30303;
        } else {
            deviceIDTypeInt = @10101;
        }
        resolve(deviceIDTypeInt);
    });
}

RCT_EXPORT_METHOD(changeDeviceId : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *newDeviceID = [arguments objectAtIndex:0];
        if ([newDeviceID isEqual:@"TemporaryDeviceID"]) {
            newDeviceID = CLYTemporaryDeviceID;
        }

        NSString *onServerString = [arguments objectAtIndex:1];
        if ([onServerString isEqual:@"1"]) {
            [Countly.sharedInstance changeDeviceIDWithMerge:newDeviceID];
        } else {
            [Countly.sharedInstance changeDeviceIDWithoutMerge:newDeviceID];
        }
    });
}

RCT_EXPORT_METHOD(pinnedCertificates : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *certificateName = [arguments objectAtIndex:0];
      if (config == nil) {
          config = CountlyConfig.new;
      }
      config.pinnedCertificates = @[ certificateName ];
    });
}

RCT_EXPORT_METHOD(startEvent : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *startEvent = [arguments objectAtIndex:0];
      [Countly.sharedInstance startEvent:startEvent];
    });
}

RCT_EXPORT_METHOD(cancelEvent : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *cancelEvent = [arguments objectAtIndex:0];
      [Countly.sharedInstance cancelEvent:cancelEvent];
    });
}

RCT_EXPORT_METHOD(endEvent : (NSDictionary *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *eventName = [arguments objectForKey:@"n"];

        NSNumber *countNumber = [arguments objectForKey:@"c"];
        int countInt = [countNumber intValue];

        NSNumber *sumNumber = [arguments objectForKey:@"s"];
        double sumDouble = [sumNumber doubleValue];

        NSMutableDictionary *dict = nil;
        NSArray *segments = [arguments objectForKey:@"g"];
        if (segments != nil) {
            dict = [[NSMutableDictionary alloc] init];
            for (int i = 0, il = (int)segments.count; i + 1 < il; i += 2) {
                dict[[segments objectAtIndex:i]] = [segments objectAtIndex:i + 1];
            }
        }
        [[Countly sharedInstance] endEvent:eventName segmentation:dict count:countInt sum:sumDouble];
    });
}

RCT_EXPORT_METHOD(setLocation : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *countryCode = [arguments objectAtIndex:0];
      NSString *city = [arguments objectAtIndex:1];
      NSString *gpsCoordinate = [arguments objectAtIndex:2];
      NSString *ipAddress = [arguments objectAtIndex:3];

      if ([@"null" isEqualToString:city]) {
          city = nil;
      }
      if ([@"null" isEqualToString:countryCode]) {
          countryCode = nil;
      }
      if ([@"null" isEqualToString:gpsCoordinate]) {
          gpsCoordinate = nil;
      }
      if ([@"null" isEqualToString:ipAddress]) {
          ipAddress = nil;
      }

      CLLocationCoordinate2D locationCoordinate = [self getCoordinate:gpsCoordinate];
      [Countly.sharedInstance recordLocation:locationCoordinate city:city ISOCountryCode:countryCode IP:ipAddress];
    });
}

RCT_EXPORT_METHOD(disableLocation) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance disableLocationInfo];
    });
}

- (CLLocationCoordinate2D)getCoordinate:(NSString *)gpsCoordinate {
    CLLocationCoordinate2D locationCoordinate = kCLLocationCoordinate2DInvalid;
    if (gpsCoordinate) {
        if ([gpsCoordinate containsString:@","]) {
            @try {
                NSArray *locationArray = [gpsCoordinate componentsSeparatedByString:@","];
                if (locationArray.count > 2) {
                    COUNTLY_RN_LOG(@"Invalid location Coordinates:[%@], it should contains only two comma seperated values", gpsCoordinate);
                }
                NSString *latitudeString = [locationArray objectAtIndex:0];
                NSString *longitudeString = [locationArray objectAtIndex:1];

                double latitudeDouble = [latitudeString doubleValue];
                double longitudeDouble = [longitudeString doubleValue];
                if (latitudeDouble == 0 || longitudeDouble == 0) {
                    COUNTLY_RN_LOG(@"Invalid location Coordinates, One of the values parsed to a 0, double check that given coordinates are correct:[%@]", gpsCoordinate);
                }
                locationCoordinate = (CLLocationCoordinate2D){latitudeDouble, longitudeDouble};
            } @catch (NSException *exception) {
                COUNTLY_RN_LOG(@"Invalid location Coordinates:[%@], Exception occurred while parsing Coordinates:[%@]", gpsCoordinate, exception);
            }
        } else {
            COUNTLY_RN_LOG(@"Invalid location Coordinates:[%@], lat and long values should be comma separated", gpsCoordinate);
        }
    }
    return locationCoordinate;
}

RCT_EXPORT_METHOD(addCrashLog : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *logs = [arguments objectAtIndex:0];
      [Countly.sharedInstance recordCrashLog:logs];
    });
}

RCT_EXPORT_METHOD(setCustomCrashSegments : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSMutableDictionary *dict = [[NSMutableDictionary alloc] init];
      for (int i = 0, il = (int)arguments.count; i + 1 < il; i += 2) {
          dict[[arguments objectAtIndex:i]] = [arguments objectAtIndex:i + 1];
      }
      if (config == nil) {
          config = CountlyConfig.new;
      }
      config.crashSegmentation = dict;
    });
}

RCT_EXPORT_METHOD(logException : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *execption = [arguments objectAtIndex:0];
      id nonfatal = [arguments objectAtIndex:1];
      BOOL isFatal = [nonfatal respondsToSelector:@selector(boolValue)] && ![nonfatal boolValue];
      NSArray *nsException = [execption componentsSeparatedByString:@"\n"];

      NSMutableDictionary *dict = [[NSMutableDictionary alloc] init];

      for (int i = 2, il = (int)arguments.count; i < il; i += 2) {
          dict[[arguments objectAtIndex:i]] = [arguments objectAtIndex:i + 1];
      }
      [dict setObject:nonfatal forKey:@"nonfatal"];

      NSException *myException = [NSException exceptionWithName:@"Exception" reason:execption userInfo:dict];

      [Countly.sharedInstance recordException:myException isFatal:isFatal stackTrace:nsException segmentation:nil];
    });
}

RCT_EXPORT_METHOD(recordMetrics : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSMutableDictionary *dict = [[NSMutableDictionary alloc] init];

        for (int i = 0, il = (int)arguments.count; i < il; i += 2) {
            dict[[arguments objectAtIndex:i]] = [arguments objectAtIndex:i + 1];
        }

        [Countly.sharedInstance recordMetrics:dict];
    });
}

RCT_EXPORT_METHOD(startSession) {
        dispatch_async(dispatch_get_main_queue(), ^{
            [Countly.sharedInstance beginSession];
        });
}

RCT_EXPORT_METHOD(updateSession) {
        dispatch_async(dispatch_get_main_queue(), ^{
            [Countly.sharedInstance updateSession];
        });
}

RCT_EXPORT_METHOD(endSession) {
        dispatch_async(dispatch_get_main_queue(), ^{
            [Countly.sharedInstance endSession];
        });
}

RCT_EXPORT_METHOD(addCustomNetworkRequestHeaders : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSMutableDictionary<NSString *, NSString *> *customHeaderValues = [[NSMutableDictionary alloc] init];
            for (int i = 0, il = (int)arguments.count; i < il; i += 2) {
                    if (i + 1 < il) {
                            NSString *key = [arguments objectAtIndex:i];
                            NSString *value = [arguments objectAtIndex:i + 1];
                            if (key.length > 0 && value != nil) {
                                    customHeaderValues[key] = value;
                            }
                    }
            }
            [Countly.sharedInstance addCustomNetworkRequestHeaders:customHeaderValues];
        });
}

RCT_EXPORT_METHOD(logJSException : (NSString *)errTitle withMessage : (NSString *)message withStack : (NSString *)stackTrace isFatal : (BOOL)isFatal) {
    NSException *myException = [NSException exceptionWithName:errTitle reason:message userInfo:@{@"nonfatal" : isFatal ? @"0" : @"1"}];
    NSArray *stack = [stackTrace componentsSeparatedByString:@"\n"];
    if (isFatal) {
        // Recorded and written to disk on this queue, without waiting for the main queue, because RN aborts the app right after.
        [Countly.sharedInstance recordException:myException isFatal:YES stackTrace:stack segmentation:nil];
        [CountlyPersistency.sharedInstance saveToFileSync];
        jsFatalCrashRecordedAt = NSDate.date.timeIntervalSince1970;
        return;
    }

    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance recordException:myException isFatal:NO stackTrace:stack segmentation:nil];
    });
}

/**
 * Tells whether a native crash is the one RN raises for a fatal JS error that the JS error handler has just recorded.
 *
 * @param crashData crash the Countly SDK is about to record
 * @return YES when the crash is that duplicate and should be dropped
 */
+ (BOOL)isEchoOfRecordedJSFatal:(CountlyCrashData *)crashData {
    NSTimeInterval recordedAt = jsFatalCrashRecordedAt;
    if (recordedAt == 0 || NSDate.date.timeIntervalSince1970 - recordedAt > kJSFatalEchoWindowSeconds) {
        return NO;
    }

    BOOL isRCTFatalException = [crashData.name hasPrefix:@"RCTFatalException"];
    BOOL isAbortSignal = [crashData.name isEqualToString:@"Fatal Signal"] && [crashData.crashDescription containsString:@"SIGABRT"];
    if (!crashData.fatal || !(isRCTFatalException || isAbortSignal)) {
        return NO;
    }

    jsFatalCrashRecordedAt = 0;
    return YES;
}

RCT_REMAP_METHOD(userData_setProperty, params : (NSArray *)arguments userDataSetPropertyWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
            id keyValue = [arguments objectAtIndex:1];

            [self setUserProperty:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_increment, params : (NSArray *)arguments userDataIncrementWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];

      [Countly.sharedInstance.userProfile increment:keyName];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_incrementBy, params : (NSArray *)arguments userDataIncrementByWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile incrementBy:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_multiply, params : (NSArray *)arguments userDataMultiplyWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile multiply:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_saveMax, params : (NSArray *)arguments userDataSaveMaxWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile max:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_saveMin, params : (NSArray *)arguments userDataSaveMinWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile min:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_setOnce, params : (NSArray *)arguments userDataSetOnce : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile setOnce:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_pushUniqueValue, params : (NSArray *)arguments userDataPushUniqueValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile pushUnique:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_pushValue, params : (NSArray *)arguments userDataPushValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile push:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userData_pullValue, params : (NSArray *)arguments userDataPullValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile pull:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_setUserProperties, params : (NSDictionary *)userProperties userDataBulkSetUserPropertiesWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [self setUserDataInternal:userProperties];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_save, params : (NSArray *)arguments userDataBulkSaveWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance.userProfile save];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_setProperty, params : (NSArray *)arguments userDataBulkSetPropertyWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
            id keyValue = [arguments objectAtIndex:1];

            [self setUserProperty:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_increment, params : (NSArray *)arguments userDataBulkIncrementWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];

      [Countly.sharedInstance.userProfile increment:keyName];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_incrementBy, params : (NSArray *)arguments userDataBulkIncrementByWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile incrementBy:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_multiply, params : (NSArray *)arguments userDataBulkMultiplyWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile multiply:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_saveMax, params : (NSArray *)arguments userDataBulkSaveMaxWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile max:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_saveMin, params : (NSArray *)arguments userDataBulkSaveMinWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];
      int keyValueInteger = [keyValue intValue];

      [Countly.sharedInstance.userProfile min:keyName value:[NSNumber numberWithInt:keyValueInteger]];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_setOnce, params : (NSArray *)arguments userDataBulkSetOnceWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile setOnce:keyName value:keyValue];
      resolve(@"Success");
    });
}
RCT_REMAP_METHOD(userDataBulk_pushUniqueValue, params : (NSArray *)arguments userDataBulkPushUniqueValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile pushUnique:keyName value:keyValue];
      resolve(@"Success");
    });
}
RCT_REMAP_METHOD(userDataBulk_pushValue, params : (NSArray *)arguments userDataBulkPushValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile push:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_REMAP_METHOD(userDataBulk_pullValue, params : (NSArray *)arguments userDataBulkPullValueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *keyName = [arguments objectAtIndex:0];
      NSString *keyValue = [arguments objectAtIndex:1];

      [Countly.sharedInstance.userProfile pull:keyName value:keyValue];
      resolve(@"Success");
    });
}

RCT_EXPORT_METHOD(recordDirectAttribution : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *campaignType = arguments.count > 0 ? [self textOrNil:[arguments objectAtIndex:0]] : nil;
        NSString *campaignData = arguments.count > 1 ? [self campaignDataText:[arguments objectAtIndex:1]] : nil;
        if (!campaignType || !campaignData) {
            CountlyRNInternalLog(@"recordDirectAttribution, the campaign type and campaign data must be texts, skipping them");
            return;
        }
        if (CountlyCommon.sharedInstance.hasStarted_) {
            [Countly.sharedInstance recordDirectAttributionWithCampaignType:campaignType andCampaignData:campaignData];
        } else {
            config.campaignType = campaignType;
            config.campaignData = campaignData;
        }
    });
}

RCT_EXPORT_METHOD(recordIndirectAttribution : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSDictionary *attributionValues = arguments.count > 0 ? [self textDictionary:[arguments objectAtIndex:0]] : nil;
        if (attributionValues.count == 0) {
            CountlyRNInternalLog(@"recordIndirectAttribution, the attribution values must be an object of text values, skipping them");
            return;
        }
        if (CountlyCommon.sharedInstance.hasStarted_) {
            [Countly.sharedInstance recordIndirectAttribution:attributionValues];
        } else {
            config.indirectAttribution = attributionValues;
        }
    });
}

RCT_EXPORT_METHOD(giveConsent : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      if (![arguments isKindOfClass:[NSArray class]]) {
          CountlyRNInternalLog(@"giveConsent, no feature names were provided");
          return;
      }
      if ([arguments containsObject:CLYConsentFeedback]) {
          feedbackFollowsStarRating = NO;
      } else if ([arguments containsObject:kCountlyRNStarRatingConsent] && !CountlyConsentManager.sharedInstance.consentForFeedback) {
          feedbackFollowsStarRating = YES;
      }
      [Countly.sharedInstance giveConsentForFeatures:[self iOSConsentsFrom:arguments starRatingAsFeedback:YES]];
    });
}

RCT_EXPORT_METHOD(removeConsent : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      if (![arguments isKindOfClass:[NSArray class]]) {
          CountlyRNInternalLog(@"removeConsent, no feature names were provided");
          return;
      }
      NSArray<CLYConsent> *consents = [self iOSConsentsFrom:arguments starRatingAsFeedback:feedbackFollowsStarRating];
      if (consents.count == 0 && arguments.count > 0) {
          CountlyRNInternalLog(@"removeConsent, iOS has no star rating consent, and the feedback consent was not given through it, so nothing changes");
          return;
      }
      [Countly.sharedInstance cancelConsentForFeatures:consents];
    });
}

RCT_EXPORT_METHOD(giveAllConsent) {
    dispatch_async(dispatch_get_main_queue(), ^{
      feedbackFollowsStarRating = NO;
      [Countly.sharedInstance giveAllConsents];
    });
}

RCT_EXPORT_METHOD(removeAllConsent) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance cancelConsentForAllFeatures];
    });
}

/**
 * Builds a remote config download completion that reports the outcome to a JS callback.
 *
 * @param successMessage message reported when the download succeeds
 * @param callback JS callback that receives the success or error message
 * @return completion handler for the remote config download calls
 */
- (RCDownloadCallback)remoteConfigDownloadCallback:(NSString *)successMessage callback:(RCTResponseSenderBlock)callback {
    return ^(CLYRequestResult response, NSError *error, BOOL fullValueUpdate, NSDictionary<NSString *, CountlyRCData *> *downloadedValues) {
      if (!error) {
          callback(@[ successMessage ]);
          return;
      }

      callback(@[ [NSString stringWithFormat:@"There was an error while updating Remote Config: %@", [self remoteConfigErrorReason:error]] ]);
    };
}

/**
 * Describes why a remote config download failed, with the server's answer when the error carries one.
 *
 * @param error error of the download
 * @return the reason as text, or nil when there is no error
 */
- (NSString *)remoteConfigErrorReason:(NSError *)error {
    if (!error) {
        return nil;
    }

    NSString *reason = error.localizedDescription;
    id serverResult = error.userInfo[@"result"];
    if ([serverResult isKindOfClass:[NSString class]] && [serverResult length] > 0) {
        reason = [NSString stringWithFormat:@"%@: %@", reason, serverResult];
    }
    return reason;
}

/**
 * Passes a remote config download result to the global callbacks of the JavaScript layer, as JSON text.
 *
 * @param response outcome of the download
 * @param error error of the download, nil when there is none
 * @param fullValueUpdate YES when all values were downloaded, NO for a download of some keys
 * @param downloadedValues values the download returned
 */
- (void)sendRemoteConfigDownloadResult:(CLYRequestResult)response error:(NSError *)error fullValueUpdate:(BOOL)fullValueUpdate downloadedValues:(NSDictionary<NSString *, CountlyRCData *> *)downloadedValues {
    NSMutableDictionary *values = NSMutableDictionary.new;
    [downloadedValues enumerateKeysAndObjectsUsingBlock:^(NSString *key, CountlyRCData *data, BOOL *stop) {
      values[key] = @{@"value" : data.value ?: [NSNull null], @"isCurrentUsersData" : @(data.isCurrentUsersData)};
    }];

    NSString *requestResult = @"ERROR";
    if ([response isEqualToString:CLYResponseSuccess]) {
        requestResult = @"SUCCESS";
    } else if ([response isEqualToString:CLYResponseNetworkIssue]) {
        requestResult = @"NETWORK_ISSUE";
    }

    NSDictionary *result = @{
        @"requestResult" : requestResult,
        @"error" : [self remoteConfigErrorReason:error] ?: [NSNull null],
        @"fullValueUpdate" : @(fullValueUpdate),
        @"downloadedValues" : values
    };
    NSString *resultJson = [self toJSONString:result];
    if (!resultJson) {
        CountlyRNInternalLog(@"remoteConfigGlobalCallback, could not pass the download result to JS");
        return;
    }
    [self sendEventWithName:remoteConfigGlobalCallbackName body:resultJson];
}

/**
 * Answers a remote config download with an error when the iOS SDK would skip it without calling back.
 *
 * @param completion completion handler of the download
 * @return YES when the download was answered here and must not be started
 */
- (BOOL)rejectRemoteConfigDownloadIfUnavailable:(RCDownloadCallback)completion {
    NSString *reason = nil;
    if (!CountlyConsentManager.sharedInstance.consentForRemoteConfig) {
        reason = @"remote config consent is not given";
    } else if (CountlyDeviceInfo.sharedInstance.isDeviceIDTemporary) {
        reason = @"remote config is not available in temporary device ID mode";
    } else if (!CountlyServerConfig.sharedInstance.networkingEnabled) {
        reason = @"SDK networking is disabled by SDK behavior settings";
    }

    if (!reason) {
        return NO;
    }
    NSError *error = [NSError errorWithDomain:@"CountlyReactNative" code:0 userInfo:@{NSLocalizedDescriptionKey : reason}];
    completion(CLYResponseError, error, NO, @{});
    return YES;
}

RCT_EXPORT_METHOD(remoteConfigUpdate : (NSArray *)arguments callback : (RCTResponseSenderBlock)callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      RCDownloadCallback completion = [self remoteConfigDownloadCallback:@"Remote Config is updated and ready to use!" callback:callback];
      if (![self rejectRemoteConfigDownloadIfUnavailable:completion]) {
          [Countly.sharedInstance.remoteConfig downloadKeys:completion];
      }
    });
}

RCT_EXPORT_METHOD(updateRemoteConfigForKeysOnly : (NSArray *)arguments callback : (RCTResponseSenderBlock)callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      RCDownloadCallback completion = [self remoteConfigDownloadCallback:@"Remote Config is updated only for given keys and ready to use!" callback:callback];
      if (![self rejectRemoteConfigDownloadIfUnavailable:completion]) {
          [Countly.sharedInstance.remoteConfig downloadSpecificKeys:arguments completionHandler:completion];
      }
    });
}

RCT_EXPORT_METHOD(updateRemoteConfigExceptKeys : (NSArray *)arguments callback : (RCTResponseSenderBlock)callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      RCDownloadCallback completion = [self remoteConfigDownloadCallback:@"Remote Config is updated except for given keys and ready to use !" callback:callback];
      if (![self rejectRemoteConfigDownloadIfUnavailable:completion]) {
          [Countly.sharedInstance.remoteConfig downloadOmittingKeys:arguments completionHandler:completion];
      }
    });
}

RCT_EXPORT_METHOD(getRemoteConfigValueForKey : (NSArray *)arguments callback : (RCTResponseSenderBlock)callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      id value = [Countly.sharedInstance.remoteConfig getValue:[arguments objectAtIndex:0]].value;
      callback(@[ value ?: [NSNull null] ]);
    });
}

RCT_EXPORT_METHOD(showStarRating : (NSArray *)arguments callback : (RCTResponseSenderBlock)callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance askForStarRating:^(NSInteger rating) {
        callback(@[ [@(rating) stringValue] ]);
      }];
    });
}

RCT_EXPORT_METHOD(presentRatingWidgetWithID : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *FEEDBACK_WIDGET_ID = [arguments objectAtIndex:0];
      [Countly.sharedInstance presentRatingWidgetWithID:FEEDBACK_WIDGET_ID
                                      completionHandler:^(NSError *error) {
                                        NSString *errorStr = nil;
                                        if (error) {
                                            errorStr = error.localizedDescription;
                                        }
                                        [self sendEventWithName:ratingWidgetCallbackName body:errorStr];
                                      }];
    });
}

RCT_EXPORT_METHOD(presentNPS : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *nameIDorTag = nil;
      if (arguments.count > 0 && ![[arguments objectAtIndex:0] isKindOfClass:[NSNull class]]) {
          nameIDorTag = [arguments objectAtIndex:0];
      }

      [[Countly.sharedInstance feedback] presentNPS:nameIDorTag
                                      widgetCallback:^(WidgetState widgetState) {
                                        if (widgetState == WIDGET_APPEARED) {
                                            [self sendEventWithName:widgetShownCallbackName body:nil];
                                        } else if (widgetState == WIDGET_CLOSED) {
                                            [self sendEventWithName:widgetClosedCallbackName body:nil];
                                        }
                                      }];
    });
}

RCT_EXPORT_METHOD(presentSurvey : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *nameIDorTag = nil;
      if (arguments.count > 0 && ![[arguments objectAtIndex:0] isKindOfClass:[NSNull class]]) {
          nameIDorTag = [arguments objectAtIndex:0];
      }

      [[Countly.sharedInstance feedback] presentSurvey:nameIDorTag
                                         widgetCallback:^(WidgetState widgetState) {
                                           if (widgetState == WIDGET_APPEARED) {
                                               [self sendEventWithName:widgetShownCallbackName body:nil];
                                           } else if (widgetState == WIDGET_CLOSED) {
                                               [self sendEventWithName:widgetClosedCallbackName body:nil];
                                           }
                                         }];
    });
}

RCT_EXPORT_METHOD(presentRating : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *nameIDorTag = nil;
      if (arguments.count > 0 && ![[arguments objectAtIndex:0] isKindOfClass:[NSNull class]]) {
          nameIDorTag = [arguments objectAtIndex:0];
      }

      [[Countly.sharedInstance feedback] presentRating:nameIDorTag
                                         widgetCallback:^(WidgetState widgetState) {
                                           if (widgetState == WIDGET_APPEARED) {
                                               [self sendEventWithName:widgetShownCallbackName body:nil];
                                           } else if (widgetState == WIDGET_CLOSED) {
                                               [self sendEventWithName:widgetClosedCallbackName body:nil];
                                           }
                                         }];
    });
}

RCT_REMAP_METHOD(getFeedbackWidgets, getFeedbackWidgetsWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [[Countly.sharedInstance feedback] getAvailableFeedbackWidgets:^(NSArray<CountlyFeedbackWidget *> *_Nonnull feedbackWidgets, NSError *_Nonnull error) {
        if (error) {
            NSString *errorStr = error.localizedDescription;
            reject(@"getFeedbackWidgets_failure", errorStr, nil);
        } else {
            feedbackWidgetList = [NSArray arrayWithArray:feedbackWidgets];
            NSMutableArray *feedbackWidgetsArray = [NSMutableArray arrayWithCapacity:feedbackWidgets.count];
            for (CountlyFeedbackWidget *retrievedWidget in feedbackWidgets) {
                NSMutableDictionary *feedbackWidget = [NSMutableDictionary dictionaryWithCapacity:5];
                feedbackWidget[@"id"] = retrievedWidget.ID;
                feedbackWidget[@"type"] = retrievedWidget.type;
                feedbackWidget[@"name"] = retrievedWidget.name;
                feedbackWidget[@"tags"] = retrievedWidget.tags;
                feedbackWidget[@"widgetVersion"] = retrievedWidget.widgetVersion ?: [NSNull null];
                [feedbackWidgetsArray addObject:feedbackWidget];
            }
            resolve(feedbackWidgetsArray);
        }
      }];
    });
}

RCT_REMAP_METHOD(getAvailableFeedbackWidgets, getAvailableFeedbackWidgetsWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
            [[Countly.sharedInstance feedback] getAvailableFeedbackWidgets:^(NSArray<CountlyFeedbackWidget *> *_Nonnull feedbackWidgets, NSError *_Nonnull error) {
                if (error) {
                        NSString *errorStr = error.localizedDescription;
                        reject(@"getAvailableFeedbackWidgets_failure", errorStr, nil);
                        return;
                }

        NSMutableDictionary *feedbackWidgetsDict = [NSMutableDictionary dictionaryWithCapacity:feedbackWidgets.count];
        for (CountlyFeedbackWidget *feedbackWidget in feedbackWidgets) {
            feedbackWidgetsDict[feedbackWidget.type] = feedbackWidget.ID;
        }
        resolve(feedbackWidgetsDict);
      }];
    });
}

- (CountlyFeedbackWidget *)getFeedbackWidget:(NSString *)widgetId {
    if (feedbackWidgetList == nil) {
        return nil;
    }
    for (CountlyFeedbackWidget *feedbackWidget in feedbackWidgetList) {
        if ([feedbackWidget.ID isEqual:widgetId]) {
            return feedbackWidget;
        }
    }
    return nil;
}

RCT_REMAP_METHOD(getFeedbackWidgetData, params : (NSArray *)arguments getFeedbackWidgetDataWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *widgetId = [arguments objectAtIndex:0];
        CountlyFeedbackWidget *feedbackWidget = [self getFeedbackWidget:widgetId];
        if (feedbackWidget == nil) {
            NSString *errorMessage = [NSString stringWithFormat:@"No feedbackWidget is found against widget Id : '%@', always call 'getAvailableFeedbackWidgets' to get an updated list of feedback widgets.", widgetId];
            CountlyRNInternalLog(@"%@", errorMessage);
            reject(@"getFeedbackWidgetData_failure", errorMessage, nil);
        } else {
            [feedbackWidget getWidgetData:^(NSDictionary *_Nullable widgetData, NSError *_Nullable error) {
                if (error) {
                    NSString *theError = [@"getFeedbackWidgetData failed: " stringByAppendingString:error.localizedDescription];
                    reject(@"getFeedbackWidgetData_failure", theError, nil);
                } else {
                    resolve(widgetData);
                }
            }];
        }
    });
}

RCT_REMAP_METHOD(reportFeedbackWidgetManually, params : (NSArray *)arguments reportFeedbackWidgetManuallyWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSArray *widgetInfo = [arguments objectAtIndex:0];
        id widgetResultValue = arguments.count > 2 ? [arguments objectAtIndex:2] : nil;
        // A nil result is how the SDK records that the user closed the widget; JS null arrives as NSNull.
        NSDictionary *widgetResult = [widgetResultValue isKindOfClass:[NSDictionary class]] ? widgetResultValue : nil;
        NSString *widgetId = [widgetInfo objectAtIndex:0];

        CountlyFeedbackWidget *feedbackWidget = [self getFeedbackWidget:widgetId];
        if (feedbackWidget == nil) {
            NSString *errorMessage = [NSString stringWithFormat:@"No feedbackWidget is found against widget Id : '%@', always call 'getAvailableFeedbackWidgets' to get an updated list of feedback widgets.", widgetId];
            CountlyRNInternalLog(@"%@", errorMessage);
            reject(@"reportFeedbackWidgetManually_failure", errorMessage, nil);
        } else {
            [feedbackWidget recordResult:widgetResult];
            resolve(@"reportFeedbackWidgetManually success");
        }
    });
}

RCT_EXPORT_METHOD(presentFeedbackWidget : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *widgetId = [arguments objectAtIndex:0];
      NSString *widgetType = [arguments objectAtIndex:1];
      NSString *widgetName = [arguments objectAtIndex:2];
      NSString *widgetVersion = nil;
      if (arguments.count > 4 && ![[arguments objectAtIndex:4] isKindOfClass:[NSNull class]]) {
          widgetVersion = [arguments objectAtIndex:4];
      }

      CountlyFeedbackWidget *feedback = [self getFeedbackWidget:widgetId];
      if (feedback == nil || (widgetVersion.length > 0 && feedback.widgetVersion.length == 0)) {
          NSMutableDictionary *feedbackWidget = [NSMutableDictionary dictionaryWithCapacity:4];
          feedbackWidget[@"_id"] = widgetId;
          feedbackWidget[@"type"] = widgetType;
          feedbackWidget[@"name"] = widgetName;
          if (widgetVersion.length > 0) {
              feedbackWidget[@"wv"] = widgetVersion;
          }
          feedback = [CountlyFeedbackWidget createWithDictionary:feedbackWidget];
      }

      if (feedback == nil) {
          return;
      }

      [feedback
          presentWithAppearBlock:^{
            [self sendEventWithName:widgetShownCallbackName body:nil];
          }
          andDismissBlock:^{
            [self sendEventWithName:widgetClosedCallbackName body:nil];
          }];
    });
}

RCT_EXPORT_METHOD(replaceAllAppKeysInQueueWithCurrentAppKey) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance replaceAllAppKeysInQueueWithCurrentAppKey];
    });
}

RCT_EXPORT_METHOD(removeDifferentAppKeysFromQueue) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance removeDifferentAppKeysFromQueue];
    });
}

/**
 * Sends the requests to another server from now on, and points the request capture at the host the iOS SDK uses then.
 */
RCT_EXPORT_METHOD(changeServerUrl : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *serverUrl = [arguments objectAtIndex:0];
      [Countly.sharedInstance setNewHost:serverUrl];
      countlyRNCapturedHost = [NSURLComponents componentsWithString:CountlyConnectionManager.sharedInstance.host].host;
    });
}

/**
 * Reports to another app from now on.
 */
RCT_EXPORT_METHOD(changeAppKey : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *appKey = [arguments objectAtIndex:0];
      [Countly.sharedInstance setNewAppKey:appKey];
    });
}

/**
 * Deletes the stored requests and the recorded events that are not in a request yet.
 */
RCT_EXPORT_METHOD(flushQueues) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance flushQueues];
    });
}

/**
 * Packs the recorded events into a request and starts sending the stored requests now.
 */
RCT_EXPORT_METHOD(attemptToSendStoredRequests) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance attemptToSendStoredRequests];
    });
}

RCT_EXPORT_METHOD(setEventSendThreshold : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *size = [arguments objectAtIndex:0];
      int sizeInt = [size intValue];
      if (config == nil) {
          config = CountlyConfig.new;
      }
      config.eventSendThreshold = sizeInt;
    });
}

RCT_REMAP_METHOD(isLoggingEnabled, isLoggingEnabledWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      id result = [NSNumber numberWithBool:config.enableDebug];
      resolve(result);
    });
}

RCT_REMAP_METHOD(isInitialized, isInitializedWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      id result = [NSNumber numberWithBool:CountlyCommon.sharedInstance.hasStarted_];
      resolve(result);
    });
}

RCT_EXPORT_METHOD(remoteConfigClearValues : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance.remoteConfig clearAll];
      resolve(@"Remote Config Cleared.");
    });
}

RCT_EXPORT_METHOD(startTrace : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *traceKey = [arguments objectAtIndex:0];
      [Countly.sharedInstance startCustomTrace:traceKey];
    });
}
RCT_EXPORT_METHOD(cancelTrace : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *traceKey = [arguments objectAtIndex:0];
      [Countly.sharedInstance cancelCustomTrace:traceKey];
    });
}
RCT_EXPORT_METHOD(clearAllTraces : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance clearAllCustomTraces];
    });
}
RCT_EXPORT_METHOD(endTrace : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *traceKey = [arguments objectAtIndex:0];
      NSMutableDictionary *metrics = [[NSMutableDictionary alloc] init];
      for (int i = 1, il = (int)arguments.count; i < il; i += 2) {
          metrics[[arguments objectAtIndex:i]] = [arguments objectAtIndex:i + 1];
      }
      [Countly.sharedInstance endCustomTrace:traceKey metrics:metrics];
    });
}
RCT_EXPORT_METHOD(recordNetworkTrace : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *networkTraceKey = [arguments objectAtIndex:0];
      int responseCode = [[arguments objectAtIndex:1] intValue];
      int requestPayloadSize = [[arguments objectAtIndex:2] intValue];
      int responsePayloadSize = [[arguments objectAtIndex:3] intValue];
      long long startTime = [[arguments objectAtIndex:4] longLongValue];
      long long endTime = [[arguments objectAtIndex:5] longLongValue];
      [Countly.sharedInstance recordNetworkTrace:networkTraceKey requestPayloadSize:requestPayloadSize responsePayloadSize:responsePayloadSize responseStatusCode:responseCode startTime:startTime endTime:endTime];
    });
}

RCT_EXPORT_METHOD(appLoadingFinished) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance appLoadingFinished];
    });
}

RCT_REMAP_METHOD(enableRequestCapture, enableRequestCaptureWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            countlyRNRequestCaptureEnabled = YES;
            CountlyRNResetCapturedRequests();
            resolve(nil);
        });
}

RCT_REMAP_METHOD(getCapturedRequests, getCapturedRequestsWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            CountlyRNEnsureCapturedRequests();
            resolve([countlyRNCapturedRequests copy]);
        });
}

RCT_REMAP_METHOD(getRequestQueue, getRequestQueueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSArray *queuedRequests = [[CountlyPersistency.sharedInstance queuedRequests] copy] ?: @[];
            resolve(queuedRequests);
        });
}

RCT_REMAP_METHOD(getEventQueue, getEventQueueWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSArray *recordedEvents = [[CountlyPersistency.sharedInstance recordedEvents] copy] ?: @[];
            NSMutableArray *recordedEventsJSON = NSMutableArray.new;

            for (id event in recordedEvents) {
                if (![event isKindOfClass:[CountlyEvent class]]) {
                    COUNTLY_RN_LOG(@"Skipping unexpected recorded event object of class %@", NSStringFromClass([event class]));
                    continue;
                }

                NSDictionary *eventDictionary = [(CountlyEvent *)event dictionaryRepresentation];
                NSString *eventJson = [self toJSONString:eventDictionary];
                if (eventJson) {
                    [recordedEventsJSON addObject:eventJson];
                }
            }

            resolve(recordedEventsJSON);
        });
}

RCT_REMAP_METHOD(halt, haltWithResolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
        dispatch_async(dispatch_get_main_queue(), ^{
            [Countly.sharedInstance halt:YES];
            config = nil;
            countlyFeatures = nil;
            feedbackWidgetList = nil;
            enablePushNotifications = true;
            countlyRNRequestCaptureEnabled = NO;
            CountlyRNResetCapturedRequests();
            countlyRNForwardSessionConfiguration = nil;
            countlyRNCapturedHost = nil;
            resolve(nil);
        });
}

RCT_EXPORT_METHOD(setCustomMetrics : (NSArray *)arguments) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSMutableDictionary *metrics = [[NSMutableDictionary alloc] init];
      for (int i = 0, il = (int)arguments.count; i < il; i += 2) {
          if (i + 1 < il) {
              metrics[[arguments objectAtIndex:i]] = [arguments objectAtIndex:i + 1];
          }
      }
      config.customMetrics = metrics;
    });
}

RCT_EXPORT_METHOD(enterContentZone) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance.content enterContentZone];
    });
}

RCT_EXPORT_METHOD(refreshContentZone) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance.content refreshContentZone];
    });
}

RCT_EXPORT_METHOD(previewContent : (NSArray *)arguments) {
        dispatch_async(dispatch_get_main_queue(), ^{
            NSString *contentId = [arguments objectAtIndex:0];
            [Countly.sharedInstance.content previewContent:contentId];
        });
}

RCT_EXPORT_METHOD(exitContentZone) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [Countly.sharedInstance.content exitContentZone];
    });
}

RCT_EXPORT_METHOD(startSessionReplay) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [CountlyRNSessionReplay start];
    });
}

RCT_EXPORT_METHOD(stopSessionReplay) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [CountlyRNSessionReplay stop];
    });
}

RCT_EXPORT_METHOD(sendSessionReplayRecording : (NSString *)reason resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    dispatch_async(dispatch_get_main_queue(), ^{
      resolve([CountlyRNSessionReplay sendRecordingWithReason:reason.length > 0 ? reason : nil]);
    });
}

- (void)addCountlyFeature:(CLYFeature)feature {
    if (countlyFeatures == nil) {
        countlyFeatures = [[NSMutableArray alloc] init];
    }
    if (![countlyFeatures containsObject:feature]) {
        [countlyFeatures addObject:feature];
        config.features = countlyFeatures;
    }
}

- (void)removeCountlyFeature:(CLYFeature)feature {
    if (countlyFeatures == nil) {
        return;
    }
    if (![countlyFeatures containsObject:feature]) {
        [countlyFeatures removeObject:feature];
        config.features = countlyFeatures;
    }
}

void CountlyRNInternalLog(NSString *format, ...) {
    if (!config.enableDebug)
        return;

    va_list args;
    va_start(args, format);

    NSString *logString = [NSString.alloc initWithFormat:format arguments:args];
    NSLog(@"[CountlyReactNativePlugin] %@", logString);

    va_end(args);
}

// Flattens the JS user data for the iOS SDK's user property API. The legacy nested "custom" dictionary is merged in,
// and the SDK then routes the predefined keys (name, username, email, organization, phone, gender, picture,
// picturePath, byear) to the top-level fields and keeps every other key as a custom property. Null values and
// unsupported types are skipped by the SDK with a log line, as the Android bridge does.
- (NSDictionary *)userPropertiesFromUserData:(NSDictionary *__nullable)userData {
    if (![userData isKindOfClass:[NSDictionary class]]) {
        return nil;
    }

    NSMutableDictionary *userProperties = [userData mutableCopy];
    id explicitCustomProperties = userProperties[CUSTOM_KEY];
    [userProperties removeObjectForKey:CUSTOM_KEY];

    if ([explicitCustomProperties isKindOfClass:[NSDictionary class]]) {
        [userProperties addEntriesFromDictionary:(NSDictionary *)explicitCustomProperties];
    }

    if (userProperties.count == 0) {
        return nil;
    }

    return [userProperties copy];
}

- (void)setUserProperty:(NSString *)keyName value:(id)value {
    if (![keyName isKindOfClass:[NSString class]] || keyName.length == 0) {
        CountlyRNInternalLog(@"setUserProperty, the key is empty, skipping it");
        return;
    }

    // The SDK validates the value (a string, a number, a bool or an array of those), truncates it and routes the key.
    [Countly.sharedInstance.userProfile setProperty:keyName value:value];
}

- (void)setUserDataInternal:(NSDictionary *__nullable)userData {
    NSDictionary *userProperties = [self userPropertiesFromUserData:userData];
    if (userProperties == nil) {
        CountlyRNInternalLog(@"setUserData, no user properties were given, skipping it");
        return;
    }

    [Countly.sharedInstance.userProfile setProperties:userProperties];
}

@end
