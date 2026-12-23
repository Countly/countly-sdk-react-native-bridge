import Countly from "countly-sdk-react-native-bridge";
import CountlyConfig from "countly-sdk-react-native-bridge/CountlyConfig";

const COUNTLY_SERVER_URL: string = "https://your.server.ly";
const COUNTLY_APP_KEY: string = "YOUR_APP_KEY";

if (COUNTLY_APP_KEY === "YOUR_APP_KEY" || COUNTLY_SERVER_URL === "https://your.server.ly") {
    console.warn("Please do not use default set of app key and server url");
}

function createCountlyConfig() {
    return new CountlyConfig(COUNTLY_SERVER_URL, COUNTLY_APP_KEY)
        .setLoggingEnabled(true) // Enable countly internal debugging logs
        .enableManualSessionControl(); // Demonstrate Countly.startSession, Countly.updateSession, and Countly.endSession
}

const countlyConfig = createCountlyConfig();
// Core initialization =======================================
// .enableTemporaryDeviceIDMode() // Start in temporary device ID mode, when no device ID is set
// .enableClearStoredDeviceID() // Clear the stored device ID at start, for development and testing
// .setRequestTimeoutDuration(60) // Set custom request timeout duration in seconds (default is 30 seconds)
// .setUpdateSessionTimerDelay(30) // Set how often session updates and queued events are sent, in seconds (default is 60 seconds)
// .setEventQueueSizeToSend(10) // Send the recorded events once 10 of them are waiting (default is 100)
// .setMaxRequestQueueSize(500) // Store at most 500 requests while the server cannot be reached (default is 1000)
// .setRequestDropAgeHours(48) // Drop stored requests that are older than 48 hours (default keeps them all)
// Manual session control is enabled above so the Sessions screen can exercise the session APIs.
// .enableManualSessionControlHybridMode() // Enable hybrid manual session control
// .addCustomNetworkRequestHeaders({ "X-Example": "CountlyRNExample" })
// .enableCrashReporting() // Enable crash reporting to report unhandled crashes to Countly
// .setCustomCrashSegmentation({ build: 'beta', store: 'demo' }) // Added to every recorded crash
// .setRequiresConsent(true) // Set that consent should be required for features to work.
// .giveConsent([Countly.CountlyFeatureNames.sessions, Countly.CountlyFeatureNames.events, Countly.CountlyFeatureNames.views, Countly.CountlyFeatureNames.crashes]) // give consent for specific features before init.
// .giveAllConsents() // Give consent for every feature before init
// .setLocation('TR', 'Istanbul', '41.0082,28.9784', '10.2.33.12') // Set user initial location.
// .disableLocation() // Start with location tracking off
// .setMetricOverride({ _carrier: 'Custom carrier' }) // Override device metrics or add custom ones
// .setTrackOrientationChanges(false) // Stop recording the device orientation
// .setUserProperties({ name: 'Ada Lovelace', plan: 'pro' }) // User properties sent right after init
// .enableParameterTamperingProtection('salt') // Set the optional salt to be used for calculating the checksum of requested data which will be sent with each request
// .disableAdditionalIntentRedirectionChecks() // Disable additional intent redirection checks
// .disableSDKBehaviorSettingsUpdates() // Skip SDK behavior settings refresh requests
// .disableBackoffMechanism() // Disable request backoff logic
// .disableGradualRequestCleaner() // Android only
// .disableViewRestartForManualRecording() // Keep manually recorded views from auto-restarting
// .enableAutomaticViewTracking() // Enable automatic native view tracking from init
// .setAutomaticViewTrackingExclusionList(['com.countly.demo.HiddenActivity']) // Android expects fully qualified activity names
// .setGlobalViewSegmentation({ app: 'CountlyRNExample', environment: 'demo' }) // Applied to all subsequent views
// .setSDKBehaviorSettings({}) // Provide SDK behavior settings from Countly server

// Remote config ==============================================
// .enableRemoteConfigAutomaticTriggers() // Download the values after init and after a device ID change
// .enableRemoteConfigValueCaching() // Keep the values after a device ID change until the next download
// .enrollABOnRCDownload() // Enroll the user in A/B tests with every remote config download
// .remoteConfigRegisterGlobalCallback((requestResult, error, fullValueUpdate, downloadedValues) => {
//     console.log('Remote config download', requestResult, error, fullValueUpdate, downloadedValues);
// }) // Called after every remote config download

// Push notification configuration ============================
// .setPushTokenType(Countly.messagingMode.DEVELOPMENT) // iOS only
// .setPushNotificationChannelInformation('ChannelName', 'ChannelDescription') // Android only
// .setPushNotificationAccentColor('#2DA657') // Android only
// .configureIntentRedirectionCheck(['MainActivity'], ['com.countly.demo'])

// Feedback + attribution ====================================
// .setStarRatingDialogTexts('Title', 'Message', 'Dismiss')
// .recordDirectAttribution('countly', campaignData)
// .recordIndirectAttribution(attributionValues)

// APM configuration ========================================
// countlyConfig.apm
//   .enableAppStartTimeTracking()
//   .enableForegroundBackgroundTracking()
//   .enableManualAppLoadedTrigger()
//   .setAppStartTimestampOverride(11223344);

// Countly SDK Limits ========================================
// countlyConfig.sdkInternalLimits
//   .setMaxKeyLength(128)
//   .setMaxValueSize(256)
//   .setMaxSegmentationValues(100)
//   .setMaxBreadcrumbCount(100)
//   .setMaxStackTraceLineLength(1000)
//   .setMaxStackTraceLinesPerThread(30)
//   .setMaxValueSizePicture(4096);

// Countly Experimental features ==============================
// countlyConfig.experimental
//   .enablePreviousNameRecording()
//   .enableVisibilityTracking();

// Content + Feedback web view presentation ===================
// countlyConfig.content.setWebViewDisplayOption("SAFE_AREA"); // Use "IMMERSIVE" for edge-to-edge presentation.
// countlyConfig.content.setZoneTimerInterval(120);
// countlyConfig.content.setGlobalContentCallback((status: string, data: object) => {
//     console.log("Global content callback", status, data);
// });

export { COUNTLY_SERVER_URL, COUNTLY_APP_KEY, createCountlyConfig };
export default countlyConfig;
