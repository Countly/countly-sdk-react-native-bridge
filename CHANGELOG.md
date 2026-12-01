## 26.8.0-np
* ! Major breaking change ! Removed these deprecated functions. The remote config replacements return a promise, and `getValue` returns `null` for a missing key:
  * `Countly.recordView`, use `Countly.views.startAutoStoppedView`
  * `Countly.remoteConfigUpdate`, use `Countly.remoteConfig.update`
  * `Countly.updateRemoteConfigForKeysOnly`, use `Countly.remoteConfig.updateForKeysOnly`
  * `Countly.updateRemoteConfigExceptKeys`, use `Countly.remoteConfig.updateExceptKeys`
  * `Countly.getRemoteConfigValueForKey` and `Countly.getRemoteConfigValueForKeyP`, use `Countly.remoteConfig.getValue`
  * `Countly.remoteConfigClearValues`, use `Countly.remoteConfig.clearValues`
* ! Minor breaking change ! A remote config download no longer enrolls the user in A/B tests by default:
  * Add `CountlyConfig.enrollABOnRCDownload()` to enroll the user with every download, as before.
  * With it, `Countly.remoteConfig.updateForKeysOnly` and `updateExceptKeys` enroll the user only in the A/B tests of the downloaded keys in iOS, not in all running A/B tests.
* ! Minor breaking change ! Every request is now sent as an HTTP POST. `Countly.setHttpPostForced` is deprecated and has no effect.
* ! Minor breaking change ! `Countly.d.ts` now matches the API and compiles in strict mode. TypeScript code written against the old, looser types can get type errors, for example because `Countly.deviceId.getID()` now resolves to `string | null`.
* ! Minor breaking change ! The package now needs React Native 0.65 or newer. It no longer contains the example app, the tests and the Xcode project for manual linking.
* ! Minor breaking change ! The pod now needs iOS 15 instead of iOS 10. An app whose Podfile platform is lower, for example with React Native 0.75 or older, has to raise it; an app that has to support older iOS versions can stay on 26.1.0.
* ! Minor breaking change ! The pod now makes only the bridge headers and the iOS SDK's public headers public; other headers can no longer be imported from it.
* ! Minor breaking change ! Android now uses Firebase BoM 32.8.1 (firebase-messaging 23.4.1) instead of 28.4.2. Apps on an older Firebase BoM get its versions for their Firebase libraries.
* ! Minor breaking change ! The Android SDK no longer depends on `androidx.multidex:multidex`; an app that uses it has to declare it itself.
* ! Minor breaking change ! The Android SDK is now published at `https://maven.countly.com`. The bridge adds this repository to the app's projects; an app that declares its repositories in `settings.gradle` has to add it there:

  ```groovy
  maven {
    url = 'https://maven.countly.com'
    content { includeGroupByRegex 'ly\\.count\\..*' }
  }
  ```

* Added a `{ success, error }` result to `Countly.remoteConfig.update`, `updateForKeysOnly` and `updateExceptKeys`.
* Added `Countly.registerForNotificationOpened(listener)`, called when the user taps a push in Android and iOS, also when the tap started the app. In Android, call `setIntent(intent)` in your MainActivity's `onNewIntent` so a tap that brings back a stopped app is delivered too.
* Added support for objects as campaign data in `recordDirectAttribution`, in `Countly` and in `CountlyConfig`.
* Added the names "DEVELOPMENT", "PRODUCTION" and "ADHOC" as accepted values of `CountlyConfig.setPushTokenType`.
* Added `CountlyConfig.setUpdateSessionTimerDelay(delay)` to set how often, in seconds, the SDK sends automatic session updates and the queued events.
* Added `Countly.changeServerUrl(serverUrl)` and `Countly.changeAppKey(appKey)` to change the server URL and the app key after init.
* Added `Countly.flushQueues()` to delete the stored requests and events, and `Countly.attemptToSendStoredRequests()` to send the stored requests now.
* Added `CountlyConfig.setLogListener(listener)` for receiving every log message of the SDK and its level, also while logging is disabled.
* Added content triggers. While the content zone is entered, an action that starts a journey or campaign with content now requests that content immediately. Turn them off with `CountlyConfig.content.disableAutoContentTriggers()`.
* Added `CountlyConfig.enableRequestCompression()` for sending requests gzip-compressed to servers that support it.
* Added `CountlyConfig.disableHealthCheck()` for turning off the SDK health check.
* Added init config options of the underlying Android and iOS SDKs to `CountlyConfig`:
  * `enableTemporaryDeviceIDMode()` and `enableClearStoredDeviceID()` for the device ID the SDK starts with.
  * `setEventQueueSizeToSend(threshold)`, `setMaxRequestQueueSize(maxSize)` and `setRequestDropAgeHours(dropAgeHours)` for the event and request queues.
  * `giveAllConsents()` and `disableLocation()`.
  * `setMetricOverride(metricOverride)`, `setTrackOrientationChanges(shouldTrackOrientation)`, `setUserProperties(userProperties)` and `setCustomCrashSegmentation(crashSegmentation)`.
  * `enableRemoteConfigAutomaticTriggers()`, `enableRemoteConfigValueCaching()` and `remoteConfigRegisterGlobalCallback(callback)`, whose callback gets the result of every remote config download.
  * `sdkInternalLimits.setMaxValueSizePicture(pictureValueSizeLimit)`.
* Added support for server requested SDK log gathering and connection tests, and for SDK behavior settings that control automatic session tracking, automatic view tracking, automatic crash reporting and Journey Trigger Views.
* Added the app's light or dark theme to feedback widgets, rating widgets and content, so they are shown to match the app.
* Improved journey triggers set in SDK behavior settings. Their events and views now request content immediately, the same way as content triggers.
* The `NotificationService` pod subspec no longer depends on React.

* Mitigated an issue where `Countly.logException` recorded every exception as non-fatal, also with `nonfatal` set to `false`.
* Mitigated an issue where an uncaught JS error that crashed a release build was recorded twice. It is now recorded once, as a fatal crash with its JS stack.
* Mitigated an issue where `Countly.remoteConfig.getValue` returned string values that look like numbers as numbers in Android, for example "2.10" as 2.1.
* Mitigated remote config update issues:
  * Updates without remote config consent, in temporary device ID mode or with SDK networking disabled now complete with an error in iOS, instead of never completing.
  * An update without remote config consent is now reported as failed in Android.
* Mitigated crash reporting issues:
  * The JS crash handler no longer fails, or skips the app's previous error handler, when the app throws a value that is not an Error.
  * `Countly.logException` now accepts Error objects, and skips `null` and `undefined` segment values instead of failing.
  * JS crash titles now name the function and the bundle file the error came from, by file name only, without device or build paths.
* Mitigated SDK behavior settings issues:
  * The settings were ignored with servers from 26.01.8 to 26.10.0.
  * A setting removed in SDK Manager did not go back to its `CountlyConfig` value or the SDK default.
  * `CountlyConfig.disableBackoffMechanism` did not always take effect.
  * Changed settings did not reach an app that stayed in the foreground in Android.
  * In iOS, refreshing the settings after the app came back from the background could reset the init config, such as the consent requirement, until the next start.
  * In iOS, settings sent as false or 0 did not override the init config, and the default settings overrode the SDK limits set in it.
  * In iOS, with location tracking turned off in the settings, the requests queued at start, the session begin included, were held back.
* Mitigated view issues:
  * A view ID returned by `Countly.views.startView` stopped working after the app went to the background and came back.
  * An auto-stopped view could stop being tracked when the app came back from the background.
* Mitigated an issue where links that carry their own query parameters, such as deep links, were not parsed correctly in content and feedback widgets.
* Mitigated an issue where some requests in temporary device ID mode created a `CLYTemporaryDeviceID` user on the server.
* Mitigated an issue where session, view, timed event and custom trace durations changed when the device clock was adjusted, and events recorded with a negative duration kept it.
* Mitigated an issue where the health check sent data without the metrics consent.
* Mitigated an issue where the release build of an app on React Native 0.72 or older failed with "Class private methods are not enabled" in `Feedback.js`.
* Mitigated an issue where the "enter content zone" SDK behavior setting could exit a content zone the app entered. The setting now applies only when the SDK starts.
* Mitigated an issue where `CountlyConfig.setLocation` was ignored without a country code in iOS.
* Mitigated start-up issues:
  * An empty or `null` device ID at init no longer becomes the device ID "null" in Android; the SDK generates one instead, and installs that already have "null" get a new ID on their next start.
  * A partly set push config, a single consent name instead of a list, or attribution data of the wrong type no longer skips the rest of the init config in Android, or crashes the app.
  * `Countly.initWithConfig` now refuses a missing server URL or app key with an error log, and its promise settles when the native init fails.
* Mitigated push notification issues:
  * A token handed over with `Countly.sendPushToken` is now registered without calling `Countly.askForNotificationPermission` first in Android, and a token renewed by Firebase while the SDK runs is sent.
  * `Countly.sendPushToken` now sends the token in iOS, with the token type set by `CountlyConfig.setPushTokenType`, also when Countly push notifications are disabled.
  * `Countly.askForNotificationPermission` now shows the notification permission prompt on Android 13 and newer; the bridge declares `POST_NOTIFICATIONS` for it.
  * Registering `Countly.registerForNotification` again now replaces the earlier listener, so each push reaches JS once.
  * In iOS, a push tapped while the app starts is now counted once, and the push token is no longer sent before the user allows notifications.
* Mitigated data issues:
  * Event sums keep their full precision in iOS.
  * Whole numbers in user properties are now sent without exponent notation in Android, for example 5551234567 instead of 5.551234567E9.
  * `null` values and numbers in data the bridge returns to JS now arrive as `null` and numbers in Android.
  * The "metrics" consent can now be given and removed after init in Android.
  * `incrementBy`, `multiply`, `saveMax` and `saveMin` in `Countly.userData` and `Countly.userDataBulk` no longer send a changed value for decimals or numbers outside the 32-bit integer range; they refuse them with an error message.
* Mitigated an issue where `Countly.recordMetrics` before init, a survey reported as closed with a `null` result, or inputs of the wrong type could crash the app or leave a promise unsettled.
* Mitigated an issue where the content callback status was a number in iOS; it is now the text "COMPLETED" or "CLOSED", the same as in Android.
* Mitigated an issue where the iOS privacy manifest was not bundled with the pod.

* No-push package (`countly-sdk-react-native-bridge-np`) specific changes:
  * Android now reports the SDK name `js-rnbnp-android`, which the server recognizes, instead of `js-rnb-android-np`.
  * iOS no longer compiles push notification code.
  * Push notification calls and push config options are ignored with a warning log.

* Android specific changes:
  * ! Minor breaking change ! Content, feedback widget and push notification links with the `data:`, `zip:` or `intent:` scheme are no longer opened, and web views no longer load resources from them.
  * Added large icons and collapse keys to push notifications. A large icon given only by resource name needs a `tools:keep` entry when the app shrinks its resources.
  * Added support for API level 37.
  * Mitigated an issue where, with automatic view tracking, coming back to an activity that had not been stopped, for example when a translucent activity closed, did not record that activity's view again.
  * Mitigated content and feedback widget issues:
    * Closing a content or feedback widget from a background thread crashed the app.
    * Content could stay hidden on some devices after it had loaded.
    * The widgets blocked keyboard input on the app's screen.
    * The content zone did not resume after the app left temporary device ID mode.
    * Content and feedback widgets could keep their previous size after a rotation, leaving part of them off screen.
  * Mitigated an issue where the app was treated as being in the background after moving from one activity to another, so crash reports were marked as happening in the background.
  * Mitigated StrictMode violations the SDK caused.
  * Mitigated push notification issues:
    * Images could delay a notification or keep it from showing.
    * An action button tap left the notification visible.
    * The app could crash when the screen of a push notification dialog closed before its image loaded.
    * The token was not sent again after push consent was given again or after a device ID change without merge.

* iOS specific changes:
  * ! Minor breaking change ! A SIGPIPE the app neither ignores nor handles itself now ends the app after the crash is reported, as it would without the SDK:
    * Before, the SDK reported it, kept the app running and turned automatic crash reporting off.
    * An app that has to survive a broken pipe should ignore or handle SIGPIPE before `Countly.initWithConfig`.
  * `Countly.content.exitContentZone` now also closes the content on screen.
  * Crashes are now also passed on to crash reporting tools that the app started before the SDK.
  * Mitigated an issue where the request queue could drop or duplicate requests.
  * Mitigated an issue where the app could freeze instead of terminating on some crashes.
  * Mitigated possible crashes, repeated on every start, when a server or proxy sent an unexpected answer.
  * Mitigated an issue where certificate pinning was not applied to SDK behavior settings, remote config, feedback widget, content and health check requests.
  * Mitigated an issue where a feedback widget that failed to load was recorded as closed by the user, which could keep it hidden from that user.
  * Mitigated an issue where `Countly.userData.setProperty` and `Countly.userDataBulk.setProperty` with a predefined key (name, username, email, organization, phone, gender, picture, picturePath, byear) recorded a custom property of that name; they now set that field, as on Android.
  * Mitigated an issue where `null` values and nested objects in user properties were sent; they are now skipped with a log line, as on Android.
  * Mitigated an issue where journey trigger events and views with keys longer than the key length limit never matched.
  * Mitigated an issue where the orientation was not recorded at start, and not at all on iOS 27 in apps that use the UIScene lifecycle.

* Updated the underlying Android SDK version to 26.8.1
* Updated the underlying iOS SDK version to 26.8.1

## 26.1.0-np
* Added a new `Countly.sessions` interface for manual session control:
  * `beginSession()`
  * `updateSession()`
  * `endSession()`
* Added a new `Countly.remoteConfig` interface with:
  * `update()`
  * `updateForKeysOnly(keyNames)`
  * `updateExceptKeys(keyNames)`
  * `getValue(keyName)`
  * `clearValues()`
* Added a new `Countly.views` interface with:
  * `startAutoStoppedView(viewName, segmentation?)`
  * `startView(viewName, segmentation?)`
  * `stopViewWithName(viewName, segmentation?)`
  * `stopViewWithID(viewID, segmentation?)`
  * `stopAllViews(segmentation?)`
  * `pauseViewWithID(viewID)`
  * `resumeViewWithID(viewID)`
  * `addSegmentationToViewWithID(viewID, segmentation)`
  * `addSegmentationToViewWithName(viewName, segmentation)`
  * `setGlobalViewSegmentation(segmentation?)`
  * `updateGlobalViewSegmentation(segmentation)`
* Deprecated root-level session methods in favor of `Countly.sessions`:
  * `Countly.startSession()`
  * `Countly.updateSession()`
  * `Countly.endSession()`
* Deprecated root-level remote config methods in favor of `Countly.remoteConfig`:
  * `Countly.remoteConfigUpdate(...)`
  * `Countly.updateRemoteConfigForKeysOnly(...)`
  * `Countly.updateRemoteConfigExceptKeys(...)`
  * `Countly.getRemoteConfigValueForKey(...)`
  * `Countly.getRemoteConfigValueForKeyP(...)`
  * `Countly.remoteConfigClearValues()`
* Deprecated root-level view recording in favor of `Countly.views.startAutoStoppedView(...)`:
  * `Countly.recordView(...)`
* Deprecated legacy feedback shortcut helpers in favor of the newer direct present APIs:
  * `Countly.feedback.showNPS(...)` -> `Countly.feedback.presentNPS(...)`
  * `Countly.feedback.showSurvey(...)` -> `Countly.feedback.presentSurvey(...)`
  * `Countly.feedback.showRating(...)` -> `Countly.feedback.presentRating(...)`
* Added `Countly.remoteConfig.getValue(keyName)` as the async replacement for the older root-level remote config getters. It returns `null` when a value is missing.
* Added `Countly.addCustomNetworkRequestHeaders(...)` for runtime request header updates.
* Added `Countly.content.previewContent(contentId)` for direct content previews.
* Added `Countly.webViewDisplayOption` constants and `CountlyConfig.content.setWebViewDisplayOption(...)` for controlling content and feedback presentation.
* Added direct `Countly.feedback.presentNPS(...)`, `Countly.feedback.presentSurvey(...)`, and `Countly.feedback.presentRating(...)` helpers backed by the latest native feedback APIs.
* Added `Countly.deviceId.changeID(newDeviceID, merge)` to the device ID interface for explicit merge control after removing the old root-level `Countly.changeDeviceId(...)` API.
* Added init config options for manual session control, hybrid manual session mode, automatic view tracking, global view segmentation, custom network request headers, and disabling auto view restart.
  * `enableManualSessionControl()`
  * `enableManualSessionControlHybridMode()`
  * `enableAutomaticViewTracking()`
  * `setAutomaticViewTrackingExclusionList(automaticViewTrackingExclusionList)`
  * `setGlobalViewSegmentation(globalViewSegmentation)`
  * `addCustomNetworkRequestHeaders(customHeaderValues)`
  * `disableViewRestartForManualRecording()`
* Mitigated an issue where the new remote config interface could reject on normal runtime conditions such as missing values, invalid input, or use before SDK initialization. These calls now log and return without crashing the app.
* Mitigated an issue where `Countly.initWithConfig(...)` could preserve an empty `deviceID` under the wrong field name instead of clearing the init payload value.
* Mitigated an issue where `allowedIntentPackageNames` could be dropped from init config serialization unless `allowedIntentClassNames` was also provided.
* Mitigated an inconsistency where `Countly.deviceId.setID(Countly.TemporaryDeviceIDString)` did not route temporary-device-ID mode through the dedicated native handling on Android, and now does so explicitly on both Android and iOS.
* ! Major breaking change ! Removed these deprecated functions. Apps that still call them must move to the replacement named on each line:
  * Removed `Countly.init(...)`. Use `Countly.initWithConfig(countlyConfig)`.
  * Removed `Countly.hasBeenCalledOnStart()`. No direct replacement.
  * Removed `Countly.sendEvent(...)`. Use `Countly.events.recordEvent(...)`.
  * Removed `Countly.pushTokenType(...)`. Use `CountlyConfig.setPushTokenType(...)` and `CountlyConfig.setPushNotificationChannelInformation(...)`.
  * Removed `Countly.configureIntentRedirectionCheck(...)`. Use `CountlyConfig.configureIntentRedirectionCheck(...)`.
  * Removed `Countly.start()` and `Countly.stop()`. No direct replacement; automatic session tracking is enabled by default. For manual control use `Countly.sessions.beginSession()`, `Countly.sessions.updateSession()`, and `Countly.sessions.endSession()`.
  * Removed `Countly.enableLogging()` and `Countly.disableLogging()`. Use `Countly.setLoggingEnabled(...)`.
  * Removed `Countly.setLocationInit(...)`. Use `CountlyConfig.setLocation(...)`.
  * Removed `Countly.getCurrentDeviceId()`. Use `Countly.deviceId.getID()`.
  * Removed `Countly.getDeviceIDType()`. Use `Countly.deviceId.getType()`.
  * Removed `Countly.changeDeviceId(...)`. Use `Countly.deviceId.setID(...)` for automatic merge selection or `Countly.deviceId.changeID(..., merge)` for explicit merge control.
  * Removed `Countly.enableCrashReporting()`. Use `CountlyConfig.enableCrashReporting()` with `Countly.initWithConfig(...)`.
  * Removed `Countly.enableParameterTamperingProtection(...)`. Use `CountlyConfig.enableParameterTamperingProtection(...)`.
  * Removed `Countly.startEvent(...)`, `Countly.cancelEvent(...)`, and `Countly.endEvent(...)`. Use `Countly.events.startEvent(...)`, `Countly.events.cancelEvent(...)`, and `Countly.events.endEvent(...)`.
  * Removed `Countly.setRequiresConsent(...)`. Use `CountlyConfig.setRequiresConsent(...)`.
  * Removed `Countly.giveConsentInit(...)`. Use `CountlyConfig.giveConsent(...)`.
  * Removed `Countly.setStarRatingDialogTexts(...)`. Use `CountlyConfig.setStarRatingDialogTexts(...)`.
  * Removed `Countly.getFeedbackWidgets()`. Use `Countly.feedback.getAvailableFeedbackWidgets()`.
  * Removed `Countly.presentFeedbackWidgetObject(...)`. Use `Countly.feedback.presentFeedbackWidget(...)`.
  * Removed `Countly.enableApm()` and `CountlyConfig.enableApm()`. Use the `CountlyConfig.apm` interface, including `enableAppStartTimeTracking()`, `enableForegroundBackgroundTracking()`, and `enableManualAppLoadedTrigger()` as needed.
  * Removed `Countly.enableAttribution(...)` and `Countly.recordAttributionID(...)`. Use `Countly.recordIndirectAttribution(...)`.
  * Removed `CountlyConfig.pushTokenType(...)`. Use `CountlyConfig.setPushTokenType(...)` and `CountlyConfig.setPushNotificationChannelInformation(...)`.
* With `CountlyConfig.enableCrashReporting()`, `Countly.initWithConfig` now installs the JS crash handler. It reports uncaught JS errors, then calls the error handler the app had before.

* Android specific changes:
  * Added `disableGradualRequestCleaner()` init config support.
  * Set the initial activity during SDK initialization to improve content and feedback presentation flows.
  * Ensured Android feedback, survey, NPS, and rating presentation runs on the UI thread to avoid WebView/dialog crashes when showing widgets from the React Native bridge.
  * Aligned the Android bridge with the current native SDK APIs for APM/crash config, preserved feedback widget version metadata for presentation, and allowed typed user-property values to pass through to the native user profile API.

* iOS specific changes:
  * Added support for the latest manual session handling, custom request header, content preview, and safe-area content display APIs from the native SDK.
  * Aligned the user-profile bridge with the current `Countly.user` APIs for typed custom-property setters and forwarded custom user data during `Countly.setUserData(...)` and `Countly.userDataBulk.setUserProperties(...)`.
  * ! Minor Breaking change ! : on iOS, custom fields passed through `Countly.setUserData(...)` and `Countly.userDataBulk.setUserProperties(...)` are now forwarded to the native SDK instead of being ignored by the bridge.

* Updated the underlying Android SDK version to 26.1.2
* Updated the underlying iOS SDK version to 26.1.1

## 25.4.1-np
* Improved Content display mechanics.
* Added "setRequestTimeoutDuration" init config parameter to change request timeout duration in seconds.
* Added a new function "recordMetrics(metricsOverride)" to send a manual metrics requests.
* Added a new Consent option "metrics" for controlling "recordMetrics" method. (This has no effect on Session metrics.)
* Added event listener calls for new architecture (thanks @j-q-in-berlin)

* Mitigated an issue in SDK limits config class initialization  (thanks @albertlaiuste) 

* Android specific changes:
  * Improved disk size calculation in crash reports.
  * Mitigated an issue that could have happened when navigating back from a Content.
  * Mitigated a persistency issue with init configuration provided SBS and its initial state.
  * Mitigated an issue where SBS could have been fetched twice.
 
* iOS specific changes:
  * Improved CPU architecture detection capabilities.
  * Added the ability to record reserved events.
  * Changed default log level from "Debug" to "Verbose".
  * Mitigated an SBS issue while in temporary ID mode.
  * Mitigated a possible Health Check network log recording issue.

* Updated the underlying Android SDK version to 25.4.4
* Updated the underlying iOS SDK version to 25.4.6

## 25.4.0-np
* ! Minor breaking change ! The SDK now exclusively uses random UUIDs for device id generation instead of platform specific OpenUDID or IDFV
* ! Minor breaking change ! Server Configuration is now enabled by default. Changes made on SDK Manager > SDK Configuration on your server will affect SDK behavior directly

* Added `refreshContentZone()` method for manual refresh of content zone
* Added `disableBackoffMechanism()` init config method for disabling request backoff logic
* Added `disableSDKBehaviorSettingsUpdates()` init config method for disabling server config sync requests
* Added `setSDKBehaviorSettings(settingsObject: object)` init config method for providing server config settings
* Added New Architecture (Turbo Modules) support
* Added fullscreen support for feedback widgets
* Added support for SDK health checks in iOS
* Added a built-in backoff mechanism when server responses are slow

* Mitigated an issue that caused PN message data collision if two message with same ID was received in Android
* Mitigated an issue that could occur while serializing events to improve stability, performance and memory usage in iOS
* Mitigated an issue where the safe area resolution was not correctly calculated for the content zone on certain iOS devices

* Updated the underlying Android SDK version to 25.4.2
* Updated the underlying iOS SDK version to 25.4.3

## 25.1.2-np
* Mitigated an issue where the visibility tracking could have been enabled by default

* Underlying Android SDK version is 25.1.1
* Underlying iOS SDK version is 25.1.1

## 25.1.1-np
* Improved content size management of content blocks.
* Added init time config options:
  * `.content.setZoneTimerInterval` to set the frequency of content update calls in seconds.
  * `.content.setGlobalContentCallback` to provide a callback that is called when a content is closed.

* Android Specific Changes:
  * Improved the custom CertificateTrustManager to handle domain-specific configurations by supporting hostname-aware checkServerTrusted calls.
  * Mitigated an issue where after closing a content, they were not being fetched again.
  * Mitigated an issue where, the action bar was overlapping with the content display.

* iOS Specific Changes:
  * Added dynamic resizing functionality for the content zone
  * Fixed an issue where the build UUID and executable name were missing from crash reports

* Updated the underlying Android SDK version to 25.1.1
* Updated the underlying iOS SDK version to 25.1.1

## 25.1.0-np
* ! Minor breaking change ! `Countly.userDataBulk.save()` method is now optional. SDK will save the cached data with internal triggers regularly.

* Added Content feature methods:
  * `enterContentZone`, to start Content checks (Experimental!)
  * `exitContentZone`, to stop Content checks (Experimental!)
* Added feedback widget convenience methods to display the first available widget or the one meets the criteria:
  * `Countly.feedback.showNPS(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void`
  * `Countly.feedback.showSurvey(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void`
  * `Countly.feedback.showRating(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void`
* Added config interface `experimental` that provides experimental config options:
  * `.experimental.enablePreviousNameRecording()` for reporting previous event/view names
  * `.experimental.enableVisibilityTracking()` for reporting app visibility with events
* Added `Countly.deviceId.setID` method for changing device ID based on the device ID type
* Added support for Arrays of primitive types in event segmentation

* Deprecated following SDK calls:
  * `Countly.getCurrentDeviceId` (replaced with: `Countly.deviceId.getID`)
  * `Countly.getDeviceIDType` (replaced with: `Countly.deviceId.getType`)
  * `Countly.changeDeviceId` (replaced with: `Countly.deviceId.setID`)

* Mitigated an issue where a session could have started while the app was in the background when the device ID was changed (non-merge).
* Mitigated an issue where intent redirection checks were disabled by default
* Mitigated an issue crash tracking was not enabled with init config
* Mitigated an issue where app start time tracking was on by default

* Android Specific Changes:
  * ! Minor breaking change ! Unsupported types for user properties will now be omitted, they won't be converted to strings.
  * Disabled caching for webviews.
  * Mitigated an issue in the upload plugin that prevented the upload of a symbol file
  * Resolved a problem where revoked consents were sent after changes without merging.
  * Mitigated an issue that caused the device ID to be incorrectly set after changes with merging.
  * Mitigated an issue where on consent revoke, remote config values were cleared, not anymore.

* iOS Specific Changes:
  * Orientation info is now also sent during initialization
  * Added visionOS build support
  * Updated the SDK to ensure compatibility with the latest server response models
  * Improved view tracking capabilities
  * Mitigated an issue with the feedback widget URL encoding on iOS 16 and earlier, which prevented the widget from displaying
  * Mitigated an issue with content fetch URL encoding on iOS 16 and earlier, which caused the request to fail
  * Mitigated an issue where the terms and conditions URL (`tc` key) was sent without double quotes
  * Mitigated an issue where consent information was not sent when no consent was given during initialization
  * Mitigated an issue where a session did not end when session consent was removed
  * Mitigated an issue where pausing a view resulted in a '0' view duration.
  * Mitigated an issue where the user provided URLSessionConfiguration was not applied to direct requests

* Updated the underlying Android SDK version to 24.7.8
* Updated the underlying iOS SDK version to 24.7.9

## 24.4.1-np
* Added support for Feedback Widget terms and conditions
* Added six new configuration options under the 'sdkInternalLimits' interface of 'CountlyConfig':
  * 'setMaxKeyLength' for limiting the maximum size of all user provided string keys
  * 'setMaxValueSize' for limiting the size of all values in user provided segmentation key-value pairs
  * 'setMaxSegmentationValues' for limiting the max amount of user provided segmentation key-value pair count in one event
  * 'setMaxBreadcrumbCount' for limiting the max amount of breadcrumbs that can be recorded before the oldest one is deleted
  * 'setMaxStackTraceLinesPerThread' for limiting the max amount of stack trace lines to be recorded per thread
  * 'setMaxStackTraceLineLength' for limiting the max characters allowed per stack trace lines

* Android Specific Changes:
  * ! Minor breaking change ! Introduced SDK internal limits
  * Mitigated an issue where the session duration could have been calculated wrongly after a device ID change without merge
  * Mitigated an issue where a session could have continued after a device ID change without merge

* iOS Specific Changes:
  * Mitigated an issue where internal limits were not being applied to some values
  * Mitigated an issue where SDK limits could affect internal keys
  * Mitigated an issue that enabled recording reserved events
  * Mitigated an issue where timed events could have no ID
  * Mitigated an issue where the request queue could overflow while sending a request
  * Removed timestamps from crash breadcrumbs

* Updated the underlying Android SDK version to 24.4.1
* Updated the underlying iOS SDK version to 24.4.1

## 24.4.0-np
* This flavor is a "no Push Notification" variant of the Countly React Native SDK branched from the same version.
* All FCM related code is removed.
* All Push Notification related methods would be ignored.

* The underlying Android SDK version is 24.4.0
* The underlying iOS SDK version is 24.4.0
