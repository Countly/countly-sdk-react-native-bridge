import * as L from "./Logger.js";
import * as Validate from "./Validators.js";
import CountlyConfigApm from "./lib/configuration_interfaces/countly_config_apm.js";
import CountlyConfigSDKInternalLimits from "./lib/configuration_interfaces/countly_config_limits.js";
import CountlyConfigExp from "./lib/configuration_interfaces/countly_config_experimental.js";
import CountlyConfigContent from "./lib/configuration_interfaces/countly_config_content.js";
import CountlyConfigSessionReplay from "./lib/configuration_interfaces/countly_config_session_replay.js";
/**
 * Countly SDK React Native Bridge
 * https://github.com/Countly/countly-sdk-react-native-bridge
 * @Countly
 */
/**
 * Describes a config value that is not a whole number in its range, for the warning that init logs.
 *
 * @param {String} name name of the option, for example "event queue size to send"
 * @param {String} unit unit of the value, for example " of hours", or an empty text
 * @param {Number} min smallest accepted value
 * @param {any} value value the app set
 * @returns {String} the warning text
 */
function wholeNumberWarning(name, unit, min, value) {
    return `the ${name} should be a whole number${unit} from ${min} to ${Validate.INT32_MAX}, received [${value}] of type '${typeof value}', skipping it`;
}

/**
 *
 * Config Object for Countly Init
 * Should be called before Countly "askForNotificationPermission"
 *
 * @param {String} serverURL server url
 * @param {String} appKey application key
 */
class CountlyConfig {
    #crashReporting = false;

    #disableIntentRedirectionCheck = false;

    #disableSDKBehaviorSettingsUpdates = false;

    #disableBackoff = false;

    #enableRequestCompression = false;

    #disableHealthCheck = false;

    #sdkBehaviorSettings;

    #requestTimeoutDuration;

    #sessionUpdateTimerDelay;

    #manualSessionControl = false;

    #manualSessionControlHybridMode = false;

    #disableGradualRequestCleaner = false;

    #disableViewRestartForManualRecording = false;

    #customNetworkRequestHeaders;

    #enableAutomaticViewTracking = false;

    #automaticViewTrackingExclusionList;

    #globalViewSegmentation;

    #logListener = null;

    #temporaryDeviceIDMode = false;

    #clearStoredDeviceID = false;

    #eventQueueSizeToSend;

    #maxRequestQueueSize;

    #requestDropAgeHours;

    #allConsentsGiven = false;

    #locationDisabled = false;

    #metricOverride;

    #trackOrientationChanges;

    #userProperties;

    #remoteConfigAutomaticTriggers = false;

    #remoteConfigValueCaching = false;

    #remoteConfigGlobalCallbacks = [];

    #customCrashSegmentation;

    #enrollABOnRCDownload = false;

    #ignoredValueWarnings = [];

    constructor(serverURL, appKey) {
        this.serverURL = serverURL;
        this.appKey = appKey;
        this._countlyConfigApmInstance = new CountlyConfigApm();
        this._countlyConfigSDKLimitsInstance = new CountlyConfigSDKInternalLimits();
        this._countlyConfigExpInstance = new CountlyConfigExp();
        this._countlyConfigContentInstance = new CountlyConfigContent();
        this._countlyConfigSessionReplayInstance = new CountlyConfigSessionReplay();
    }

    /**
     * Getter to get the APM specific configurations
     */
    get apm() {
        return this._countlyConfigApmInstance;
    }

    /**
     * Getter to get the SDK internal limits
     */
    get sdkInternalLimits() {
        return this._countlyConfigSDKLimitsInstance;
    }

    /**
     * Getter to get the experimental configurations
     */
    get experimental() {
        return this._countlyConfigExpInstance;
    }

    /**
     * Getter to get the content specific configurations
     */
    get content() {
        return this._countlyConfigContentInstance;
    }

    /**
     * Getter to get the Session Replay specific configurations
     */
    get sessionReplay() {
        return this._countlyConfigSessionReplayInstance;
    }

    get _crashReporting() {
        return this.#crashReporting;
    }

    get _disableIntentRedirectionCheck() {
        return this.#disableIntentRedirectionCheck;
    }

    get _disableSDKBehaviorSettingsUpdates() {
        return this.#disableSDKBehaviorSettingsUpdates;
    }

    get _disableBackoff() {
        return this.#disableBackoff;
    }

    get _enableRequestCompression() {
        return this.#enableRequestCompression;
    }

    get _disableHealthCheck() {
        return this.#disableHealthCheck;
    }

    get _sdkBehaviorSettings() {
        return this.#sdkBehaviorSettings;
    }

    get _requestTimeoutDuration() {
        return this.#requestTimeoutDuration;
    }

    get _sessionUpdateTimerDelay() {
        return this.#sessionUpdateTimerDelay;
    }

    get _manualSessionControl() {
        return this.#manualSessionControl;
    }

    get _manualSessionControlHybridMode() {
        return this.#manualSessionControlHybridMode;
    }

    get _disableGradualRequestCleaner() {
        return this.#disableGradualRequestCleaner;
    }

    get _disableViewRestartForManualRecording() {
        return this.#disableViewRestartForManualRecording;
    }

    get _customNetworkRequestHeaders() {
        return this.#customNetworkRequestHeaders;
    }

    get _enableAutomaticViewTracking() {
        return this.#enableAutomaticViewTracking;
    }

    get _automaticViewTrackingExclusionList() {
        return this.#automaticViewTrackingExclusionList;
    }

    get _globalViewSegmentation() {
        return this.#globalViewSegmentation;
    }

    /**
     * Getter to get the log listener set with setLogListener
     */
    get _logListener() {
        return this.#logListener;
    }

    get _temporaryDeviceIDMode() {
        return this.#temporaryDeviceIDMode;
    }

    get _clearStoredDeviceID() {
        return this.#clearStoredDeviceID;
    }

    get _eventQueueSizeToSend() {
        return this.#eventQueueSizeToSend;
    }

    get _maxRequestQueueSize() {
        return this.#maxRequestQueueSize;
    }

    get _requestDropAgeHours() {
        return this.#requestDropAgeHours;
    }

    get _allConsentsGiven() {
        return this.#allConsentsGiven;
    }

    get _locationDisabled() {
        return this.#locationDisabled;
    }

    get _metricOverride() {
        return this.#metricOverride;
    }

    get _trackOrientationChanges() {
        return this.#trackOrientationChanges;
    }

    get _userProperties() {
        return this.#userProperties;
    }

    get _remoteConfigAutomaticTriggers() {
        return this.#remoteConfigAutomaticTriggers;
    }

    get _remoteConfigValueCaching() {
        return this.#remoteConfigValueCaching;
    }

    /**
     * Getter to get the callbacks set with remoteConfigRegisterGlobalCallback
     */
    get _remoteConfigGlobalCallbacks() {
        return this.#remoteConfigGlobalCallbacks;
    }

    get _customCrashSegmentation() {
        return this.#customCrashSegmentation;
    }

    get _enrollABOnRCDownload() {
        return this.#enrollABOnRCDownload;
    }

    /**
     * Getter to get the warnings about config values that were ignored.
     * Init logs them, because logging and the log listener can be set after the value.
     */
    get _ignoredValueWarnings() {
        return this.#ignoredValueWarnings;
    }

    /**
     * Method to set the server url
     *
     * @param {String} serverURL server url
     */
    setServerURL(serverURL) {
        this.serverURL = serverURL;
        return this;
    }

    /**
     * Method to set the app key
     *
     * @param {String} appKey application key
     */
    setAppKey(appKey) {
        this.appKey = appKey;
        return this;
    }

    /**
     * Method to set the device id
     *
     * @param {String} deviceID device id
     */
    setDeviceID(deviceID) {
        this.deviceID = deviceID;
        return this;
    }

    /**
     * Starts the SDK in temporary device ID mode: requests are stored and not sent until a device ID is set,
     * for example with Countly.deviceId.setID. A device ID set with setDeviceID takes precedence, and the SDK
     * then does not start in this mode.
     *
     * @returns {CountlyConfig} this
     */
    enableTemporaryDeviceIDMode() {
        this.#temporaryDeviceIDMode = true;
        return this;
    }

    /**
     * Clears the device ID an earlier start stored, so the device ID set with setDeviceID is used. Without one,
     * Android generates a new device ID on every start, and iOS keeps its generated ID.
     * Meant for development and testing: in a released app, every start with a new device ID counts as a new user.
     *
     * @returns {CountlyConfig} this
     */
    enableClearStoredDeviceID() {
        this.#clearStoredDeviceID = true;
        return this;
    }

    /**
     * Sets how many recorded events make the SDK send them as a request, without waiting for the next session update.
     * The default is 100. A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {Number} threshold - event count
     * @returns {CountlyConfig} this
     */
    setEventQueueSizeToSend(threshold) {
        if (Validate.isWholeNumberInRange(threshold, 1)) {
            this.#eventQueueSizeToSend = threshold;
        } else {
            this.#ignoredValueWarnings.push(wholeNumberWarning("event queue size to send", "", 1, threshold));
        }
        return this;
    }

    /**
     * Sets how many requests the SDK stores while the server cannot be reached. The default is 1000.
     * When the queue is full, the oldest requests are dropped.
     * A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {Number} maxSize - request count
     * @returns {CountlyConfig} this
     */
    setMaxRequestQueueSize(maxSize) {
        if (Validate.isWholeNumberInRange(maxSize, 1)) {
            this.#maxRequestQueueSize = maxSize;
        } else {
            this.#ignoredValueWarnings.push(wholeNumberWarning("max request queue size", "", 1, maxSize));
        }
        return this;
    }

    /**
     * Drops stored requests that are older than the given number of hours instead of sending them.
     * The default is 0, which keeps requests of any age.
     * A value that is not a whole number from 0 to 2147483647 is ignored with a warning at init.
     *
     * @param {Number} dropAgeHours - age in hours
     * @returns {CountlyConfig} this
     */
    setRequestDropAgeHours(dropAgeHours) {
        if (Validate.isWholeNumberInRange(dropAgeHours, 0)) {
            this.#requestDropAgeHours = dropAgeHours;
        } else {
            this.#ignoredValueWarnings.push(wholeNumberWarning("request drop age", " of hours", 0, dropAgeHours));
        }
        return this;
    }

    /**
     * Method to set the request timeout duration
     *
     * @param {Number} timeout - request timeout duration in seconds
     * @returns {CountlyConfig} this
     */
    setRequestTimeoutDuration(timeout) {
        this.#requestTimeoutDuration = timeout;
        return this;
    }

    /**
     * Sets how often the SDK sends automatic session updates and the queued events. The default is 60 seconds.
     * A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {Number} delay - interval in seconds
     * @returns {CountlyConfig} this
     */
    setUpdateSessionTimerDelay(delay) {
        if (Validate.isWholeNumberInRange(delay, 1)) {
            this.#sessionUpdateTimerDelay = delay;
        } else {
            this.#ignoredValueWarnings.push(wholeNumberWarning("session update timer delay", " of seconds", 1, delay));
        }
        return this;
    }

    /**
     * Enables manual session control.
     */
    enableManualSessionControl() {
        this.#manualSessionControl = true;
        return this;
    }

    /**
     * Enables hybrid manual session control.
     */
    enableManualSessionControlHybridMode() {
        this.#manualSessionControl = true;
        this.#manualSessionControlHybridMode = true;
        return this;
    }

    /**
     * Adds custom headers for all outgoing network requests.
     *
     * @param {Object} customHeaderValues header key/value pairs
     */
    addCustomNetworkRequestHeaders(customHeaderValues) {
        this.#customNetworkRequestHeaders = customHeaderValues;
        return this;
    }

    /**
     * Disables the gradual request queue cleaner on Android.
     */
    disableGradualRequestCleaner() {
        this.#disableGradualRequestCleaner = true;
        return this;
    }

    /**
     * Disables automatic restart behavior for manually recorded views.
     */
    disableViewRestartForManualRecording() {
        this.#disableViewRestartForManualRecording = true;
        return this;
    }

    /**
     * Enables automatic native view tracking.
     */
    enableAutomaticViewTracking() {
        this.#enableAutomaticViewTracking = true;
        return this;
    }

    /**
     * Sets the list of native view/activity class names to exclude from automatic view tracking.
     * Android expects fully qualified activity class names.
     *
     * @param {String[]} automaticViewTrackingExclusionList exclusion list
     */
    setAutomaticViewTrackingExclusionList(automaticViewTrackingExclusionList) {
        this.#automaticViewTrackingExclusionList = automaticViewTrackingExclusionList;
        return this;
    }

    /**
     * Sets segmentation values that should be attached to all recorded views.
     *
     * @param {Object} globalViewSegmentation segmentation values
     */
    setGlobalViewSegmentation(globalViewSegmentation) {
        this.#globalViewSegmentation = globalViewSegmentation;
        return this;
    }

    /**
     * Method to enable countly internal debugging logs
     *
     * @param {bool} loggingEnabled enable
     * if true, countly sdk would log to console.
     */
    setLoggingEnabled(loggingEnabled) {
        this.loggingEnabled = loggingEnabled;
        L.initialize(loggingEnabled); // initialize React Native SDK logger
        return this;
    }

    /**
     * Method to set a listener that receives every log line of the SDK and its level
     * ("error", "warning", "info", "debug" or "verbose"), also when logging is disabled.
     * It receives the lines of the native SDK and of the React Native layer. The listener
     * is called inside the SDK's own calls, so it should return quickly and must not call the SDK.
     *
     * @param {function(string, string)} logListener called with the message and its level
     */
    setLogListener(logListener) {
        if (typeof logListener !== "function") {
            L.w("setLogListener, the log listener must be a function, ignoring it");
            return this;
        }
        this.#logListener = logListener;
        return this;
    }

    /**
     * Method to enable crash reporting to report unhandled crashes to Countly
     */
    enableCrashReporting() {
        this.#crashReporting = true;
        return this;
    }

    /**
     * Sets segmentation that is added to every recorded crash, handled and unhandled.
     *
     * @param {Object} crashSegmentation - segment names and their values: texts, numbers or booleans.
     * Other values are skipped with a warning.
     * @returns {CountlyConfig} this
     */
    setCustomCrashSegmentation(crashSegmentation) {
        const segmentation = Validate.toCrashSegmentation(crashSegmentation, (message) => this.#ignoredValueWarnings.push(message));
        if (segmentation) {
            this.#customCrashSegmentation = segmentation;
        } else {
            this.#ignoredValueWarnings.push("the crash segmentation should be an object with at least one text, number or boolean value, skipping it");
        }
        return this;
    }

    /**
     * Method to set if the consent feature is enabled.
     *
     * If set to true, no feature will work without consent being given.
     *
     * @param {bool} shouldRequireConsent required. True: It is enabled. False:
     * It is disabled.
     */
    setRequiresConsent(shouldRequireConsent) {
        this.shouldRequireConsent = shouldRequireConsent;
        return this;
    }

    /**
     * Method to give consent for specific features before init
     * A single feature name is accepted as well, and entries that are not feature names are dropped.
     *
     * @param {String[] | String} consents consents e.g ['location', 'sessions',
     * 'attribution', 'push', 'events', 'views', 'crashes', 'users',
     * 'star-rating', 'apm', 'feedback', 'remote-config', 'content', 'metrics',
     * 'clicks', 'session_replay']. 'session_replay' has to be given also when consent is not required.
     */
    giveConsent(consents) {
        const features = Validate.normalizeFeatureNames(consents);
        if (features === null) {
            L.w("giveConsent, consents should be a feature name or a list of feature names");
            this.consents = [];
            return this;
        }
        this.consents = features;
        return this;
    }

    /**
     * Method to give consent for every feature before init. When consent is not required, it matters only for
     * 'session_replay'.
     *
     * @returns {CountlyConfig} this
     */
    giveAllConsents() {
        this.#allConsentsGiven = true;
        return this;
    }

    /**
     * Method to set the user initial location
     *
     * @param {String} locationCountryCode country code e.g 'TR'
     * @param {String} locationCity city e.g 'Istanbul'
     * @param {String} locationGpsCoordinates gps coordinates e.g '41.0082,28.9784'
     * @param {String} locationIpAddress ip address e.g '10.2.33.12'
     */
    setLocation(locationCountryCode, locationCity, locationGpsCoordinates, locationIpAddress) {
        this.locationCountryCode = locationCountryCode;
        this.locationCity = locationCity;
        this.locationGpsCoordinates = locationGpsCoordinates;
        this.locationIpAddress = locationIpAddress;
        return this;
    }

    /**
     * Starts the SDK with location tracking off. A location set with setLocation is then not used.
     * Countly.setLocation turns location tracking on again.
     *
     * @returns {CountlyConfig} this
     */
    disableLocation() {
        this.#locationDisabled = true;
        return this;
    }

    /**
     * Overrides the device metrics the SDK sends when a session begins, or adds custom ones.
     * An overridden "_app_version" applies to every request in Android, and only to the session metrics in iOS.
     *
     * @param {Object} metricOverride - metric names and their text values, for example { _carrier: 'Custom carrier' }.
     * Values that are not a non-empty text are skipped with a warning.
     * @returns {CountlyConfig} this
     */
    setMetricOverride(metricOverride) {
        const overrides = Validate.toMetricOverride(metricOverride, (message) => this.#ignoredValueWarnings.push(message));
        if (overrides) {
            this.#metricOverride = overrides;
        } else {
            this.#ignoredValueWarnings.push("the metric override should be an object with at least one text value, skipping it");
        }
        return this;
    }

    /**
     * Sets if the SDK records the device orientation. It does by default.
     *
     * @param {bool} shouldTrackOrientation - false to stop recording the orientation
     * @returns {CountlyConfig} this
     */
    setTrackOrientationChanges(shouldTrackOrientation) {
        if (typeof shouldTrackOrientation === "boolean") {
            this.#trackOrientationChanges = shouldTrackOrientation;
        } else {
            this.#ignoredValueWarnings.push(`the orientation tracking choice should be true or false, received [${shouldTrackOrientation}] of type '${typeof shouldTrackOrientation}', skipping it`);
        }
        return this;
    }

    /**
     * Sets user properties that the SDK saves and sends right after init.
     * The keys name, username, email, organization, phone, picture, picturePath, gender and byear set the
     * properties with these names, and every other key sets a custom property.
     *
     * @param {Object} userProperties - user property names and their values: texts, numbers, booleans, or lists of those.
     * Other values are skipped with a warning.
     * @returns {CountlyConfig} this
     */
    setUserProperties(userProperties) {
        const properties = Validate.toUserProperties(userProperties, (message) => this.#ignoredValueWarnings.push(message));
        if (properties) {
            this.#userProperties = properties;
        } else {
            this.#ignoredValueWarnings.push("the user properties should be an object with at least one supported value, skipping them");
        }
        return this;
    }

    /**
     * Lets the SDK download all remote config values by itself, for example after init and after a device ID change.
     * Use remoteConfigRegisterGlobalCallback to learn when the values arrive.
     *
     * @returns {CountlyConfig} this
     */
    enableRemoteConfigAutomaticTriggers() {
        this.#remoteConfigAutomaticTriggers = true;
        return this;
    }

    /**
     * Keeps the downloaded remote config values readable after the device ID changes without a merge, until the
     * next download replaces them. Without it, they are cleared.
     *
     * @returns {CountlyConfig} this
     */
    enableRemoteConfigValueCaching() {
        this.#remoteConfigValueCaching = true;
        return this;
    }

    /**
     * Registers a callback that is called after every remote config download, also the automatic ones.
     * It can be called several times to register several callbacks.
     *
     * @param {function(string, string | null, boolean, Object)} callback - called with the request result
     * ("SUCCESS", "NETWORK_ISSUE" or "ERROR"), the error message or null, true when all values were downloaded
     * and false for a download of some keys, and the downloaded values as { key: { value, isCurrentUsersData } }
     * @returns {CountlyConfig} this
     */
    remoteConfigRegisterGlobalCallback(callback) {
        if (typeof callback === "function") {
            this.#remoteConfigGlobalCallbacks.push(callback);
        } else {
            this.#ignoredValueWarnings.push("the remote config global callback should be a function, skipping it");
        }
        return this;
    }

    /**
     * Enrolls the user in the A/B tests of the downloaded keys with every remote config download.
     * Without it, a download enrolls nobody.
     *
     * @returns {CountlyConfig} this
     */
    enrollABOnRCDownload() {
        this.#enrollABOnRCDownload = true;
        return this;
    }

    /**
     * Method to enable tamper protection. This sets the optional salt to be
     * used for calculating the checksum of requested data which will be sent
     * with each request
     *
     * @param {String} tamperingProtectionSalt salt
     */
    enableParameterTamperingProtection(tamperingProtectionSalt) {
        this.tamperingProtectionSalt = tamperingProtectionSalt;
        return this;
    }

    /**
     * AdditionalIntentRedirectionChecks are enabled by default.
     * This method should be used to disable them.
     */
    disableAdditionalIntentRedirectionChecks() {
        if (Validate.PushAvailable("disableAdditionalIntentRedirectionChecks")) {
            return this;
        }
        this.#disableIntentRedirectionCheck = true;
        return this;
    }

    /**
     * Disables SDK behavior settings update requests.
     */
    disableSDKBehaviorSettingsUpdates() {
        this.#disableSDKBehaviorSettingsUpdates = true;
        return this;
    }

    /**
     * Disables the request backoff mechanism.
     */
    disableBackoffMechanism() {
        this.#disableBackoff = true;
        return this;
    }

    /**
     * Sends request bodies between 1 KB and 1 MB gzip-compressed, once the server's SDK behavior settings answer
     * says it reads them. It needs the SDK behavior settings updates, which disableSDKBehaviorSettingsUpdates turns off.
     */
    enableRequestCompression() {
        this.#enableRequestCompression = true;
        return this;
    }

    /**
     * Stops the health check request the SDK sends once per initialization.
     */
    disableHealthCheck() {
        this.#disableHealthCheck = true;
        return this;
    }

    /**
     * Sets the SDK behavior settings.
     * @param {Object} settingsObject - SDK behavior settings object you can get from Countly server
     */
    setSDKBehaviorSettings(settingsObject) {
        this.#sdkBehaviorSettings = settingsObject;
        return this;
    }

    /**
     * Method to set the push token type
     * NB: ONLY FOR iOS
     *
     * @param {Countly.messagingMode | String} tokenType token type, a Countly.messagingMode value
     * or one of the names 'DEVELOPMENT', 'PRODUCTION', 'ADHOC'. Other values are ignored with a warning.
     */
    setPushTokenType(tokenType) {
        if (Validate.PushAvailable("setPushTokenType")) {
            return this;
        }
        this.tokenType = tokenType;
        return this;
    }

    /**
     * Method to set the push channel name and description
     * NB: ONLY FOR ANDROID
     *
     * @param {String} name channel name
     * @param {String} description channel description
     */
    setPushNotificationChannelInformation(name, description) {
        if (Validate.PushAvailable("setPushNotificationChannelInformation")) {
            return this;
        }
        this.channelName = name;
        this.channelDescription = description;
        return this;
    }

    /**
     * Method to set the push notification accent color
     * NB: ONLY FOR ANDROID
     *
     * @param {String} accentColor notification accent color
     * example '#000000'
     */
    setPushNotificationAccentColor(accentColor) {
        if (Validate.PushAvailable("setPushNotificationAccentColor")) {
            return this;
        }
        this.accentColor = accentColor;
        return this;
    }

    /**
     * Method to configure intent redirection check
     *
     * @param {String[]} allowedIntentClassNames allowed intent class names
     * @param {String[]} allowedIntentPackageNames allowed intent package name
     */
    configureIntentRedirectionCheck(allowedIntentClassNames, allowedIntentPackageNames) {
        if (Validate.PushAvailable("configureIntentRedirectionCheck")) {
            return this;
        }
        this.allowedIntentClassNames = allowedIntentClassNames;
        this.allowedIntentPackageNames = allowedIntentPackageNames;
        return this;
    }

    /**
     * Method to set star rating dialog text
     * The title and dismiss texts are used on Android only; iOS shows the message with its own title and close button.
     *
     * @param {String} starRatingTextTitle title (Android only)
     * @param {String} starRatingTextMessage message
     * @param {String} starRatingTextDismiss dismiss (Android only)
     */
    setStarRatingDialogTexts(starRatingTextTitle, starRatingTextMessage, starRatingTextDismiss) {
        this.starRatingTextTitle = starRatingTextTitle;
        this.starRatingTextMessage = starRatingTextMessage;
        this.starRatingTextDismiss = starRatingTextDismiss;
        return this;
    }

    /**
     * Report direct user attribution
     *
     * @param {String} campaignType campaign type, for example 'countly'
     * @param {String | Object} campaignData campaign data as JSON text or as an object, for example { cid: 'campaign_id', cuid: 'campaign_user_id' }.
     * Objects are sent as JSON text.
     */
    recordDirectAttribution(campaignType, campaignData) {
        this.campaignType = campaignType;
        this.campaignData = campaignData;
        return this;
    }

    /**
     * Report indirect user attribution
     *
     * @param {Object} attributionValues attribution values as key/value pairs, for example { adid: 'advertising_id' }.
     * Values are sent as text and null values are skipped.
     */
    recordIndirectAttribution(attributionValues) {
        this.attributionValues = attributionValues;
        return this;
    }
}

export default CountlyConfig;
