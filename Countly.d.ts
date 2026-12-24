interface Segmentation {
  [key: string]: number | string | boolean | (number | string | boolean)[];
}

interface CountlyEventOptions {
  eventName: string;
  eventCount?: number;
  eventSum?: number | string;
  segments?: Segmentation;
}

interface FeedbackWidget {
  id: string;
  type: string;
  name?: string;
  tags?: string[];
  widgetVersion?: string | null;
}

interface FeedbackWidgetResultObject {
  error: string,
  data: FeedbackWidget[],
}

interface CountlyUserData {
  name?: string;
  username?: string;
  email?: string;
  organization?: string;
  phone?: string;
  picture?: string;
  gender?: string;
  byear?: number | string;
  custom?: Record<string, any>;
}
type CountlyCallback = (message: string) => void;
type CountlyErrorCallback = (error: string | null) => void;

type WidgetCallback = () => void;
type FeedbackWidgetCallback = (retrievedWidgets: FeedbackWidget[], error: string | null) => void;
type WidgetInfoCallback = (widgetInfo: FeedbackWidget[], error: string | null) => void;

interface RatingWidgetResult {
  rating: number,
  comment: string,
}

interface CustomMetric {
  [key: string]: string;
}

interface TraceCustomMetric {
  [key: string]: number | string;
}

type DeviceIdType = "DEVELOPER_SUPPLIED" | "SDK_GENERATED" | "TEMPORARY_ID";

type CountlyWebViewDisplayOption = "IMMERSIVE" | "SAFE_AREA";

/**
 * Status reported to the global content callback, the same on Android and iOS.
 */
type ContentStatus = "COMPLETED" | "CLOSED";

type ContentCallback = (status: ContentStatus, data: Record<string, any>) => void;

/**
 * Level of a log line, as the log listener receives it.
 */
type CountlyLogLevel = "error" | "warning" | "info" | "debug" | "verbose";

/**
 * Called with every log line of the SDK and its level, also when logging is disabled.
 */
type CountlyLogListener = (message: string, level: CountlyLogLevel) => void;

/**
 * Called when the user taps a push notification.
 * actionIndex is 0 for the notification itself and 1 and up for its buttons.
 */
type NotificationOpenedListener = (notification: Record<string, any>, actionIndex: number) => void;

interface EventSubscription {
  remove(): void;
}

type IndirectAttributionValues = Record<string, string | number | boolean | null | undefined>;

interface ResultObject {
  error: string,
  data: object,
}
interface ErrorObject { error: string | null }

/**
 * Outcome of a Remote Config update.
 */
interface RemoteConfigUpdateResult {
  /** true when new values were downloaded */
  success: boolean,
  /** why no values were downloaded, null on success */
  error: string | null,
}

/**
 * Result of a Remote Config download: "NETWORK_ISSUE" when the server could not be reached, "ERROR" for every other failure.
 */
type RemoteConfigRequestResult = "SUCCESS" | "NETWORK_ISSUE" | "ERROR";

/**
 * A downloaded Remote Config value.
 */
interface RemoteConfigValue {
  /** the value as the server sent it */
  value: any,
  /** false for a value that was downloaded for an earlier device ID */
  isCurrentUsersData: boolean,
}

/**
 * Called after every Remote Config download, also the automatic ones.
 * error is null when there is none. fullValueUpdate is true when all values were downloaded and false for a download of some keys.
 * downloadedValues holds the values this download returned.
 */
type RemoteConfigDownloadCallback = (requestResult: RemoteConfigRequestResult, error: string | null, fullValueUpdate: boolean, downloadedValues: Record<string, RemoteConfigValue>) => void;

interface CountlyRemoteConfigModule {
  /**
   * Replaces all stored Remote Config values with new values from server.
   * @return {Promise<RemoteConfigUpdateResult>} whether new values were downloaded, and why not
   */
  update(): Promise<RemoteConfigUpdateResult>;

  /**
   * Replaces specific Remote Config key/value pairs with new values from server.
   * @param {string[]} keyNames array of keys to replace.
   * @return {Promise<RemoteConfigUpdateResult>} whether new values were downloaded, and why not
   */
  updateForKeysOnly(keyNames: readonly string[]): Promise<RemoteConfigUpdateResult>;

  /**
   * Replaces all except specific Remote Config key/value pairs with new values from server.
   * @param {string[]} keyNames array of keys to skip.
   * @return {Promise<RemoteConfigUpdateResult>} whether new values were downloaded, and why not
   */
  updateExceptKeys(keyNames: readonly string[]): Promise<RemoteConfigUpdateResult>;

  /**
   * Gets the current Remote Config value for a specific key.
   * Returns null when the key has no stored value.
   * @param {string} keyName key to fetch.
   */
  getValue(keyName: string): Promise<any | null>;

  /**
   * Clears all downloaded Remote Config values.
   */
  clearValues(): Promise<void>;
}

declare module "countly-sdk-react-native-bridge" {
  import CountlyConfig from "countly-sdk-react-native-bridge/CountlyConfig";

  export type WebViewDisplayOption = CountlyWebViewDisplayOption;

  namespace Countly {
    export let serverUrl: string;
    export let appKey: string;
    export const TemporaryDeviceIDString: string;
    /**
     * The names of the features that consent can be given for or removed from, to pass to giveConsent, removeConsent and
     * CountlyConfig.giveConsent instead of typing them.
     * On iOS, giving starRating also gives feedback, which the star rating dialog and the rating widget there follow.
     * Removing starRating takes feedback away again, unless feedback was given by its own name or with all consents.
     */
    export namespace CountlyFeatureNames {
      const sessions: "sessions";
      const events: "events";
      const views: "views";
      const location: "location";
      const crashes: "crashes";
      const attribution: "attribution";
      const users: "users";
      const push: "push";
      const starRating: "star-rating";
      const apm: "apm";
      const feedback: "feedback";
      const remoteConfig: "remote-config";
      const content: "content";
      const metrics: "metrics";
      const sessionReplay: "session_replay";
    }
    /**
     * Messaging modes for push notifications
     */
    export namespace messagingMode {
      const DEVELOPMENT: string;
      const PRODUCTION: string;
      const ADHOC: string;
    }

    /**
     * Display modes for content and feedback web views.
     */
    export namespace webViewDisplayOption {
      const IMMERSIVE: WebViewDisplayOption;
      const SAFE_AREA: WebViewDisplayOption;
    }

    /**
     * Test-only helpers for RN integration tests.
     * They change or wipe SDK state, so they only run in debug builds and do nothing in release builds.
     * @internal
     */
    export namespace test {
      /**
       * Enables direct-request capture for the next integration scenario and clears any previous capture log.
       */
      export function enableRequestCapture(): Promise<void>;

      /**
       * Reads captured direct/immediate native requests as JSON strings.
       */
      export function getCapturedRequests(): Promise<string[]>;

      /**
       * Reads the native request queue as a list of raw query strings.
       */
      export function getRequestQueue(): Promise<string[]>;

      /**
       * Reads the native event queue as a list of event JSON strings.
       */
      export function getEventQueue(): Promise<string[]>;

      /**
       * Resets the native SDK and the JS bridge state for the next integration scenario.
       */
      export function halt(): Promise<void>;
    }

    /**
     * Countly Feedback Module
     */
    export namespace feedback {

      /**
       * Presents the first available NPS widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetShownCallback] - called when the widget is displayed (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function presentNPS(nameIDorTag?: string, widgetShownCallback?: WidgetCallback, widgetClosedCallback?: WidgetCallback): void;

      /**
       * Presents the first available survey widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetShownCallback] - called when the widget is displayed (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function presentSurvey(nameIDorTag?: string, widgetShownCallback?: WidgetCallback, widgetClosedCallback?: WidgetCallback): void;

      /**
       * Presents the first available rating widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetShownCallback] - called when the widget is displayed (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function presentRating(nameIDorTag?: string, widgetShownCallback?: WidgetCallback, widgetClosedCallback?: WidgetCallback): void;

      /**
        * @deprecated in 26.1.0 : use 'Countly.feedback.presentNPS' instead.
        *
       * Shows the first available NPS widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function showNPS(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void;

      /**
        * @deprecated in 26.1.0 : use 'Countly.feedback.presentSurvey' instead.
        *
       * Shows the first available survey widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function showSurvey(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void;

      /**
        * @deprecated in 26.1.0 : use 'Countly.feedback.presentRating' instead.
        *
       * Shows the first available rating widget that meets the criteria.
       * @param {String} [nameIDorTag] - name, id, or tag of the widget to show (optional)
       * @param {callback} [widgetClosedCallback] - called when the widget is closed (optional)
       */
      export function showRating(nameIDorTag?: string, widgetClosedCallback?: WidgetCallback): void;


      /**
       * Get a list of available feedback widgets as an array of objects.
       * @param {FeedbackWidgetCallback} [onFinished] - returns (retrievedWidgets, error). This parameter is optional.
       * @return {FeedbackWidgetResultObject} object {error: string or null, data: FeedbackWidget[] or null }
       */
      export function getAvailableFeedbackWidgets(onFinished?: FeedbackWidgetCallback): Promise<FeedbackWidgetResultObject>;

      /**
       * Present a chosen feedback widget
       *
       * @param {object} feedbackWidget - feedback Widget with id, type and name
       * @param {string} closeButtonText - not used. In Android, widgets without a widget version show a close button with the text "Close"
       * @param {callback} [widgetShownCallback] - Callback to be executed when feedback widget is displayed. This parameter is optional.
       * @param {callback} [widgetClosedCallback] - Callback to be executed when feedback widget is closed. This parameter is optional.
       *
       * @return {ErrorObject} object {error: string or null}
       */
      export function presentFeedbackWidget(feedbackWidget: FeedbackWidget, closeButtonText?: string, widgetShownCallback?: WidgetCallback, widgetClosedCallback?: WidgetCallback): ErrorObject;

      /**
       * Get a feedback widget's data as an object.
       * @param {FeedbackWidget} widgetInfo - widget to get data for. You should get this from 'getAvailableFeedbackWidgets' method.
       * @param {WidgetInfoCallback} [onFinished] - returns (object retrievedWidgetData, error). This parameter is optional.
       * @return {ResultObject} object {error: string, data: object or null}
       */
      export function getFeedbackWidgetData(widgetInfo: FeedbackWidget, onFinished?: WidgetInfoCallback): Promise<ResultObject>;

      /**
       * Report manually for a feedback widget.
       * @param {FeedbackWidget} widgetInfo -  the widget you are targeting. You should get this from 'getAvailableFeedbackWidgets' method.
       * @param {object} widgetData - data of that widget. You should get this from 'getFeedbackWidgetData' method.
       * @param {RatingWidgetResult | object} widgetResult - Information you want to report.
       * @return {ErrorObject} object {error: string}
       */
      export function reportFeedbackWidgetManually(widgetInfo: FeedbackWidget, widgetData: object, widgetResult: RatingWidgetResult | object): Promise<ErrorObject>;
    }

    /**
     * Countly Event Module
     */
    export namespace events {
      /**
       * Records an event.
       * Event will be saved to the internal queue and will be sent to the server with the next trigger.
       *
       * @param {string} eventName - Name of the event (This will be displayed on the dashboard)
       * @param {Segmentation} segmentation - Extra information to send with your event as key/value pairs
       * @param {number} eventCount - Indicates how many times this event has happened (Default is 1)
       * @param {number} eventSum - A numerical value that is attached to this event (Will be summed up on the dashboard for all events with the same name)
       * @return {void}
       */
      export function recordEvent(eventName: string, segmentation?: Segmentation, eventCount?: number, eventSum?: number): void;

      /**
       *
       * Starts a Timed Event
       * If 'endEvent' is not called (with the same event name) no event will be recorded.
       *
       * @param {string} eventName - name of the event
       * @return {void}
       */
      export function startEvent(eventName: string): void;

      /**
       *
       * Ends a Timed Event if it is started.
       * Should be called after startEvent.
       * This will behave like recordEvent.
       *
       * @param {string} eventName - Name of the event (This will be displayed on the dashboard)
       * @param {Segmentation} segmentation - Extra information to send with your event as key/value pairs
       * @param {number} eventCount - Indicates how many times this event has happened (Default is 1)
       * @param {number} eventSum - A numerical value that is attached to this event (Will be summed up on the dashboard for all events with the same name)
       * @return {void} void
       */
      export function endEvent(eventName: string, segmentation?: Segmentation, eventCount?: number, eventSum?: number): void;

      /**
       *
       * Cancels a Timed Event if it is started.
       *
       * @param {string} eventName - name of the event
       * @return {void}
       */
      export function cancelEvent(eventName: string): void;
    }

    /**
     * Countly Sessions Module
     */
    export namespace sessions {
      /**
       * Starts a manual session.
       * Requires `CountlyConfig.enableManualSessionControl()`.
       */
      export function beginSession(): void;

      /**
       * Updates the active manual session.
       * Requires `CountlyConfig.enableManualSessionControl()`.
       */
      export function updateSession(): void;

      /**
       * Ends the active manual session.
       * Requires `CountlyConfig.enableManualSessionControl()`.
       */
      export function endSession(): void;
    }

    /**
     * Countly Views Module
     */
    export namespace views {
      /**
       * Starts a view that is automatically stopped when another auto-stopped view begins.
       * Resolves with the created view ID, or `null` if the native SDK does not start the view.
       */
      export function startAutoStoppedView(viewName: string, segmentation?: Segmentation): Promise<string | null>;

      /**
       * Starts a multi-view-tracking view that stays open until explicitly stopped.
       * Resolves with the created view ID, or `null` if the native SDK does not start the view.
       */
      export function startView(viewName: string, segmentation?: Segmentation): Promise<string | null>;

      /**
       * Stops a running view by name.
       */
      export function stopViewWithName(viewName: string, segmentation?: Segmentation): void;

      /**
       * Stops a running view by ID.
       */
      export function stopViewWithID(viewID: string, segmentation?: Segmentation): void;

      /**
       * Stops all currently running views.
       */
      export function stopAllViews(segmentation?: Segmentation): void;

      /**
       * Pauses a running view by ID.
       */
      export function pauseViewWithID(viewID: string): void;

      /**
       * Resumes a paused view by ID.
       */
      export function resumeViewWithID(viewID: string): void;

      /**
       * Adds or overrides segmentation on a running view by ID.
       */
      export function addSegmentationToViewWithID(viewID: string, segmentation: Segmentation): void;

      /**
       * Adds or overrides segmentation on a running view by name.
       */
      export function addSegmentationToViewWithName(viewName: string, segmentation: Segmentation): void;

      /**
       * Replaces the global segmentation that will be attached to subsequent views.
       */
      export function setGlobalViewSegmentation(segmentation?: Segmentation): void;

      /**
       * Merges the provided keys into the global view segmentation.
       */
      export function updateGlobalViewSegmentation(segmentation: Segmentation): void;
    }

    /**
     * Countly Content Module
     */
    export namespace content {
      /**
       * Opt in user for the content fetching and updates
       */
      export function enterContentZone(): void;

      /**
       *  Refreshes the content zone.
       */
      export function refreshContentZone(): void;

      /**
       * Preview a specific content without entering the content zone.
       * @param {string} contentId - content identifier to preview
       */
      export function previewContent(contentId: string): string | void;

      /**
       * Opt out user from the content fetching and updates
       */
      export function exitContentZone(): void;
    }

    /**
     * Countly Session Replay Module. This is an experimental feature and it can have breaking changes.
     * It needs `CountlyConfig.sessionReplay.enable()` and the native Session Replay library in the app.
     */
    export namespace sessionReplay {
      /**
       * Lets Session Replay record again after `stop`. It records by itself after init, so this is only needed after a `stop` call.
       */
      export function start(): void;

      /**
       * Stops recording until `start` is called. Recordings in progress are closed and sent.
       */
      export function stop(): void;

      /**
       * Sends the last seconds of the screen as a recording.
       * @param {string} [reason] - a short name for why the recording is sent, shown with it on the dashboard
       * @returns {Promise<string | null>} ID of the recording, or `null` when nothing is recorded now or the daily limit is reached
       */
      export function sendRecording(reason?: string): Promise<string | null>;
    }

    /**
     * Countly Remote Config Module
     */
    export const remoteConfig: CountlyRemoteConfigModule;

    /**
     * Initialize Countly
     *
     * @function Countly.initWithConfig should be used to initialize countly with config
     * @param {CountlyConfig} countlyConfig countly config object
     */
    export function initWithConfig(countlyConfig: CountlyConfig): Promise<void>;

    /**
     *
     * Checks if the sdk is initialized;
     *
     * @return {Promise<boolean>} if true, countly sdk has been initialized
     */
    export function isInitialized(): Promise<boolean>;

    /**
     * Disable push notifications feature, by default it is enabled.
     * Currently implemented for iOS only
     * Should be called before Countly init
     *
     * @return {string | void} error message or void
     */
    export function disablePushNotifications(): string | void;

    /**
     *
     * Send push token
     * Should be called after Countly init
     * @param {object} options - object containing the push token
     * {token: string}
     *
     * @return {string | void} error message or void
     */
    export function sendPushToken(options: { readonly token: string }): string | void;

    /**
     * This method will ask for permission, enables push notification and send push token to countly server.
     * On Android 13 and newer it shows the system notification permission prompt.
     *
     * @param {string} customSoundPath - name of custom sound for push notifications (Only for Android)
     * Custom sound should be place at 'your_project_root/android/app/src/main/res/raw'
     * Should be called after Countly init
     *
     * @return {string | void} error message or void
     */
    export function askForNotificationPermission(customSoundPath?: string | null): string | void;

    /**
     *
     * Set callback to receive push notifications
     * On Android it is called when a push arrives. On iOS it is called when a push arrives while the app is open and when the user taps a push.
     * To react to taps the same way on both platforms, for example to open a deep link, use 'registerForNotificationOpened'.
     * Registering again replaces the previous listener.
     * @param {callback listener } theListener
     * @return {EventSubscription} subscription, which does nothing when the listener is not a function
     */
    export function registerForNotification(theListener: (theNotification: string) => void): EventSubscription;

    /**
     *
     * Set a listener that is called when the user taps a push notification, on Android and iOS.
     * A tap that opened the app before a listener was registered is delivered once the listener is registered.
     * Registering again replaces the previous listener.
     * On Android, when the system has stopped the app in the background, the tap reaches the app before React Native is ready.
     * Call 'setIntent(intent)' in your MainActivity's 'onNewIntent' so that such a tap is kept and delivered too.
     * @param {NotificationOpenedListener} theListener - called with the notification payload and the index of the tapped action:
     * 0 for the notification itself, 1 and up for its buttons
     * @return {EventSubscription} subscription, which does nothing when the listener is not a function
     */
    export function registerForNotificationOpened(theListener: NotificationOpenedListener): EventSubscription;

    /**
     * Set to true if you want to enable countly internal debugging logs
     * Should be called before Countly init
     *
     * @param {[boolean = true]} enabled server url
     */
    export function setLoggingEnabled(enabled?: boolean): void;

    /**
     *
     * Set user location
     * @param {string | null} countryCode ISO Country code for the user's country
     * @param {string | null} city Name of the user's city
     * @param {string | null} location comma separate lat and lng values. For example, "56.42345,123.45325"
     * @param {string | null} ipAddress IP address of user's
     * @return {string | void} error message or void
     */
    export function setLocation(
      countryCode: string | null,
      city: string | null,
      location: string | null,
      ipAddress: string | null
    ): string | void;

    /**
     *
     * Disable user location
     *
     * @return {string | void} error message or void
     */
    export function disableLocation(): string | void;

    export namespace deviceId {
      /**
       * 
       * Get currently used device ID.
       * Should be called after Countly init
       *
       * @returns {string | null} device ID or null
       */
      export function getID(): Promise<string | null>;

      /**
       *
       * Get currently used device ID type.
       * Should be called after Countly init
       *
       * @return {DeviceIdType | null} deviceIdType or null
       */
      export function getType(): Promise<DeviceIdType | null>;

      /**
       * Sets device ID according to the device ID Type.
       * If previous ID was Developer Supplied sets it without merge, otherwise with merge.
       *
       * @param {string} newDeviceID device ID to set
       */
      export function setID(newDeviceID: string): void;

      /**
       * Changes device ID with explicit merge selection.
       *
       * @param {string} newDeviceID device ID to set
       * @param {boolean} merge when true, merges the old and new device IDs on the server
       */
      export function changeID(newDeviceID: string, merge?: boolean): void;
    }

    /**
     * @deprecated in 26.8.0 : the SDK sends every request as an HTTP POST, so this call has no effect.
     *
     * @param {boolean} forceHttp ignored
     */
    export function setHttpPostForced(boolean?: boolean): void;

    /**
     *
     * Add crash log for Countly
     *
     * @param {string} crashLog crash log
     * @return {string | void} error message or void
     */
    export function addCrashLog(crashLog: string): string | void;


    /**
     * Record a metrics request to be sent to the server
     * Should be called after Countly init
     * @param {Record<string, string>} [metricsOverride] - optional metrics override map
     * @return {string | void} error message or void
     */
    export function recordMetrics(metricsOverride?: Record<string, string>): string | void;

    /**
     *
     * Log exception for Countly
     *
     * @param {string | Error} exception exception text, or an Error object whose stack (or name and message) is reported
     * @param {boolean} nonfatal false records the exception as a fatal crash, anything else as non-fatal
     * @param {object} segments segments
     * @return {string | void} error message or void
     */
    export function logException(exception: string | Error, nonfatal?: boolean, segments?: Record<string, any>): string | void;

    /**
     *
     * Set custom crash segment for Countly
     * Should be called before Countly init; calls after init are refused because the native SDKs read crash segments only at init.
     * Segments with null or undefined values are skipped.
     *
     * @param {Map} segments segments
     * @return {string | void} error message or void
     */
    export function setCustomCrashSegments(segments: Record<string, any>): string | void;

    /**
     * @deprecated in 26.1.0 : use 'Countly.sessions.beginSession' instead of 'startSession'.
     *
     * Starts a manual session.
     */
    export function startSession(): string | void;

    /**
     * @deprecated in 26.1.0 : use 'Countly.sessions.updateSession' instead of 'updateSession'.
     *
     * Updates the active manual session.
     */
    export function updateSession(): string | void;

    /**
     * @deprecated in 26.1.0 : use 'Countly.sessions.endSession' instead of 'endSession'.
     *
     * Ends the active manual session.
     */
    export function endSession(): string | void;

    /**
     * Adds or overrides custom network request headers at runtime.
     * @param {Record<string, string>} customHeaderValues header key/value pairs
     */
    export function addCustomNetworkRequestHeaders(customHeaderValues: Record<string, string>): string | void;

    /**
     *
     * It will ensure that connection is made with one of the public keys specified
     * Should be called before Countly init
     *
     * @return {string | void} error message or void
     */
    export function pinnedCertificates(certificateName: string): string | void;

    /**
     *
     * Used to send user data
     *
     * @param {object} userData user data
     * @return {string | void} error message or void
     */
    export function setUserData(userData: CountlyUserData): string | Promise<void>;

    namespace userData {
      /**
       *
       * Set custom key and value pair for the current user.
       *
       * @param {string} keyName user property key
       * @param {object} keyValue user property value
       * @return {string | void} error message or void
       */
      export function setProperty(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Increment custom user data by 1
       *
       * @param {string} keyName user property key
       * @return {string | void} error message or void
       */
      export function increment(keyName: string): Promise<void> | string;

      /**
       *
       * Increment custom user data by a specified value
       *
       * @param {string} keyName user property key
       * @param {number | string} keyValue whole number to increment user property by, decimals are refused
       * @return {string | void} error message or void
       */
      export function incrementBy(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Multiply custom user data by a specified value
       *
       * @param {string} keyName user property key
       * @param {number | string} keyValue whole number to multiply user property by, decimals are refused
       * @return {string | void} error message or void
       */
      export function multiply(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Save the max value between current and provided value.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function saveMax(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Save the min value between current and provided value.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function saveMin(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Set the property value if it does not exist.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function setOnce(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Add value to custom property (array) if value does not exist within.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pushUniqueValue(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Add value to custom property (array).
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pushValue(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Remove value to custom property (array).
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pullValue(keyName: string, keyValue: any): Promise<void> | string;
    }

    namespace userDataBulk {
      /**
       *
       * Custom key and value pairs for the current user.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {object} customAndPredefined custom key value pairs
       * @return {string | void} error message or void
       */
      export function setUserProperties(properties: object): Promise<void> | string;

      /**
       *
       * Save user data and send to server.
       *
       * @return {string | void} error message or void
       */
      export function save(): Promise<void>;

      /**
       *
       * Set custom key and value pair for the current user.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName custom user data key
       * @param {string} keyValue custom user data value
       * @return {string | void} error message or void
       */
      export function setProperty(keyName: string, keyValue: any): Promise<string> | string;

      /**
       *
       * Increment custom user data by 1
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @return {string | void} error message or void
       */
      export function increment(keyName: string): Promise<void> | string;

      /**
       *
       * Increment custom user data by a specified value
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {number | string} keyValue whole number to increment user property by, decimals are refused
       * @return {string | void} error message or void
       */
      export function incrementBy(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Multiply custom user data by a specified value
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {number | string} keyValue whole number to multiply user property by, decimals are refused
       * @return {string | void} error message or void
       */
      export function multiply(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Save the max value between current and provided value.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function saveMax(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Save the min value between current and provided value.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function saveMin(keyName: string, keyValue: number | string): Promise<string | void>;

      /**
       *
       * Set the property value if it does not exist.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function setOnce(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Add value to custom property (array) if value does not exist within.
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pushUniqueValue(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Add value to custom property (array).
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pushValue(keyName: string, keyValue: any): Promise<void> | string;

      /**
       *
       * Remove value to custom property (array).
       * Remember to call Countly.userDataBulk.save() after calling all userDataBulk methods to send the bulk data to server.
       *
       * @param {string} keyName user property key
       * @param {string} keyValue user property value
       * @return {string | void} error message or void
       */
      export function pullValue(keyName: string, keyValue: any): Promise<void> | string;
    }

    /**
     *
     * Give consent for some features
     * Should be called after Countly init
     *
     * @param {string[] | string} args feature names, from Countly.CountlyFeatureNames
     * @return {string | void} error message or void
     */
    export function giveConsent(args: readonly string[] | string): string | void;

    /**
     *
     * Remove consent for some features
     * Should be called after Countly init
     *
     * @param {string[] | string} args feature names, from Countly.CountlyFeatureNames
     * @return {string | void} error message or void
     */
    export function removeConsent(args: readonly string[] | string): string | void;

    /**
     *
     * Give consent for all features
     * Should be called after Countly init
     *
     * @return {string | void} error message or void
     */
    export function giveAllConsent(): string | void;

    /**
     *
     * Remove consent for all features
     * Should be called after Countly init
     *
     * @return {string | void} error message or void
     */
    export function removeAllConsent(): string | void;

    /**
     *
     * For getting brief feedback from your users to be displayed on the
      Countly dashboard.
     *
     * @param {function} callback function to be called after it completes.
     * @return {string | void} error message or void
     */
    export function showStarRating(callback?: CountlyCallback): string | void;

    /**
     * Present a Rating Popup using rating widget Id
     *
     * @param {string} widgetId - id of rating widget to present
     * @param {string} closeButtonText - text for cancel/close button
     * @param {callback listener} [ratingWidgetCallback] This parameter is optional.
     * @return {string | void} error message or void
     */
    export function presentRatingWidgetWithID(widgetId: string, closeButtonText: string, ratingWidgetCallback?: CountlyErrorCallback): string | void;

    /**
     *
     * Events get grouped together and are sent either every minute or after the unsent event count reaches a threshold. By default it is 10
     * Should be called before Countly init
     *
     * @param {number} size - event count, a whole number of at least 1
     * @return {string | void} error message or void
     */
    export function setEventSendThreshold(size: number): string | void;

    /**
     *
     * Measure and record time taken by any operation.
     *
     * @param {string} traceKey name of trace
     * @return {string | void} error message or void
     */
    export function startTrace(traceKey: string): string | void;

    /**
     *
     * Cancel custom trace.
     *
     * @param {string} traceKey name of trace
     * @return {string | void} error message or void
     */
    export function cancelTrace(traceKey: string): string | void;

    /**
     *
     * Cancel all custom traces.
     *
     * @return {string | void} error message or void
     */
    export function clearAllTraces(): string | void;

    /**
     *
     * End a custom trace.
     *
     * @param {string} traceKey name of trace
     * @param {object} customMetric metric with key/value pair
     * @return {string | void} error message or void
     */
    export function endTrace(traceKey: string, customMetric?: TraceCustomMetric): string | void;

    /**
     *
     * Manually record a custom trace
     *
     * @param {string} networkTraceKey name of trace
     * @param {number} responseCode HTTP status code of the received
      response
     * @param {number} requestPayloadSize Size of the request's
      payload in bytes
     * @param {number} responsePayloadSize Size
      of the received response's payload in bytes
     * @param {number} startTime UNIX timestamp in milliseconds for
      the starting time of the request
     * @param {number} endTime UNIX timestamp in milliseconds for
      the ending time of the request
     * @return {string | void} error message or void
     */
    export function recordNetworkTrace(
      networkTraceKey: string,
      responseCode: number,
      requestPayloadSize: number,
      responsePayloadSize: number,
      startTime: number,
      endTime: number,
    ): string | void;

    /**
     * Replaces all requests with a different app key with the current app key.
     * In request queue, if there are any request whose app key is different 
     * than the current app key,
     * these requests' app key will be replaced with the current app key.
     * @return {string | void} error message or void
     */
    export function replaceAllAppKeysInQueueWithCurrentAppKey(): string | void;

    /**
     * set direct attribution Id for campaign attribution reporting.
     * @param {string} campaignType type, for example 'countly'
     * @param {string | object} campaignData data as JSON text or as an object, for example { cid: 'campaign_id', cuid: 'campaign_user_id' }. Objects are sent as JSON text.
     * @return {string | void} error message or void
     */
    export function recordDirectAttribution(campaignType: string, campaignData: string | Record<string, any>): string | void;

    /**
     * set indirect attribution Id for campaign attribution reporting.
     * @param {object} attributionValues attribution values as key/value pairs, for example { adid: 'advertising_id' }. Values are sent as text and null values are skipped.
     * @return {string | void} error message or void
     */
    export function recordIndirectAttribution(attributionValues: IndirectAttributionValues): string | void;

    /**
     * Removes all requests with a different app key in request queue.
     * In request queue, if there are any request whose app key is different than the current app key,
     * these requests will be removed from request queue.
     * @return {string | void} error message or void
     */
    export function removeDifferentAppKeysFromQueue(): string | void;

    /**
     * Sends the requests to another server from now on, for example when the app moves to another server.
     * The requests already in the queue, the immediate requests and the web views opened after the call use the new server too.
     * The app key stays, and the URL is kept in memory only: the next init uses the one in the config.
     * In Android, an invalid URL, or an "http" URL while certificate pinning is set, is ignored with an error log. After a change,
     * the SDK sends the push token and the consent state to the new server and fetches the SDK behavior settings and the remote
     * config values from it, as after init. In iOS, the URL is used as given, so pass a valid one, and call 'sendPushToken' and
     * 'remoteConfig.update' again when the new server needs them.
     * Should be called after init.
     * @param {string} serverUrl the new server URL, for example "https://your.server.ly"
     * @return {string | void} error message or void
     */
    export function changeServerUrl(serverUrl: string): string | void;

    /**
     * Reports to another app from now on, for example when a white label app learns at login which customer it belongs to.
     * Before the switch, the running views stop, the recorded events are packed into a request and the running session ends,
     * all with the old app key. After it, a session begins for the new app if one was running, and the views start again
     * unless 'disableViewRestartForManualRecording' is set without automatic view tracking.
     * Requests already in the queue keep the app key they were created with: call 'replaceAllAppKeysInQueueWithCurrentAppKey'
     * to send them to the new app, or 'removeDifferentAppKeysFromQueue' to drop them.
     * The device ID, consent and server URL stay, and the key is kept in memory only: the next init uses the one in the config.
     * In Android, the "YOUR_APP_KEY" placeholder and the current key are ignored, and the new app then gets the push token,
     * the consent state, its SDK behavior settings and its remote config values, as after init. In iOS, only an automatic
     * session ends and begins again, running APM traces are cancelled, and 'sendPushToken' and 'remoteConfig.update' have to
     * be called again when the new app needs them.
     * Should be called after init.
     * @param {string} appKey the app key of the new app
     * @return {string | void} error message or void
     */
    export function changeAppKey(appKey: string): string | void;

    /**
     * Deletes the stored requests and the recorded events that are not in a request yet.
     * Started timed events, running views and pending user profile changes are kept, and a request already on its way is not stopped.
     * Should be called after init.
     * @return {string | void} error message or void
     */
    export function flushQueues(): string | void;

    /**
     * Packs the recorded events into a request and starts sending the stored requests now, without waiting for the next timer tick.
     * The backoff mechanism and the temporary device ID mode still hold the requests back.
     * Should be called after init.
     * @return {string | void} error message or void
     */
    export function attemptToSendStoredRequests(): string | void;

    /**
     * Call this function when app is loaded, so that the app launch duration can be recorded.
     * Should be called after init.
     * @return {string | void} error message or void
     */
    export function appLoadingFinished(): string | void;

    /**
     * Set the metrics you want to override
     * Should be called before Countly init
     * @param {object} customMetric metric with key/value pair
     * Supported data type for customMetric values is string
     * @return {string | void} error message or void
     */
    export function setCustomMetrics(customMetric: CustomMetric): string | void;
  }

  export default Countly;
}

declare module "countly-sdk-react-native-bridge/CountlyConfig" {
  interface experimental {
    /**
     * Enables previous name recording for views and events
     */
    enablePreviousNameRecording(): this;

    /**
     * Enables app visibility tracking with events.
     */
    enableVisibilityTracking(): this;
  }

  interface content {
    /**
     * 
     * @param zoneTimerInterval - the interval in seconds to check for new content
     */
    setZoneTimerInterval(zoneTimerInterval: number): this;

    /**
     *
     * @param callback - callback to be called with the content status ("COMPLETED" or "CLOSED", the same on Android and iOS) and the content data
     */
    setGlobalContentCallback(callback: ContentCallback): this;

    /**
     * Controls how Content and feedback widgets are displayed.
     */
    setWebViewDisplayOption(displayOption: CountlyWebViewDisplayOption): this;

    /**
     * Stops requesting content right after an event, view, session, user property, recorded exception or consent
     * change that starts a journey or campaign with content. Content then arrives with the next content zone update.
     */
    disableAutoContentTriggers(): this;
  }

  interface sessionReplay {
    /**
     * This is an experimental feature and it can have breaking changes.
     * Turns Session Replay on. It records what the screens show as boxes, colors and text, never as pictures of the screen,
     * together with touches, and never what is typed. The app has to include the native Session Replay library, and the "session_replay" consent
     * has to be given, also when consent is not required.
     */
    enable(): this;

    /**
     * Records placeholders in place of every text on the screen. To hide only a part of a screen, wrap it in
     * `SessionReplayMask` or `SessionReplayBlock` of the package's `SessionReplayViews` file.
     */
    enableTextMasking(): this;
  }

  /**
   *
   * This class holds APM specific configurations to be used with 
   * CountlyConfig class and serves as an interface.
   *
   */
  class CountlyConfigApm {
    /**
     * Enables the tracking of app start time. (For iOS after this call you 
     * will have to call [enableManualAppLoadedTrigger])
     */
    enableAppStartTimeTracking(): CountlyConfigApm;

    /**
     * Enables the automatic tracking of app foreground and background 
     * durations.
     */
    enableForegroundBackgroundTracking(): CountlyConfigApm;

    /**
     * Enables the usage of manual trigger [Countly.appLoadingFinished] to 
     * determine app start finish time.
     */
    enableManualAppLoadedTrigger(): CountlyConfigApm;

    /**
     * Gives you the ability to override the app start initial timestamp.
     * [timestamp] is the timestamp (in milliseconds)
     */
    setAppStartTimestampOverride(timestamp: number): CountlyConfigApm;
  }

  class CountlyConfigSDKInternalLimits {
    /**
     * Limits the maximum size of all string keys
     * @param keyLengthLimit - maximum char size of all string keys (default 128 chars)
     */
    setMaxKeyLength(keyLengthLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the size of all values in segmentation key-value pairs
     * @param valueSizeLimit - the maximum char size of all values in our key-value pairs (default 256 chars)
     */
    setMaxValueSize(valueSizeLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the max amount of custom segmentation in one event
     * @param segmentationAmountLimit - the maximum amount of custom segmentation in one event (default 100 key-value pairs)
     */
    setMaxSegmentationValues(segmentationAmountLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the max amount of breadcrumbs that can be recorded before the oldest one is deleted
     * @param breadcrumbCountLimit - the maximum amount of breadcrumbs that can be recorded before the oldest one is deleted (default 100)
     */
    setMaxBreadcrumbCount(breadcrumbCountLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the max amount of stack trace lines to be recorded per thread
     * @param stackTraceLinesPerThreadLimit - maximum amount of stack trace lines to be recorded per thread (default 30)
     */
    setMaxStackTraceLinesPerThread(stackTraceLinesPerThreadLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the max characters allowed per stack trace lines. Also limits the crash message length
     * @param stackTraceLineLengthLimit - maximum length of each stack trace line (default 200)
     */
    setMaxStackTraceLineLength(stackTraceLineLengthLimit: number): CountlyConfigSDKInternalLimits;

    /**
     * Limits the length of the user profile "picture" and "picturePath" values, which maxValueSize does not limit
     * @param pictureValueSizeLimit - the maximum char size of the picture values (default 4096 chars)
     */
    setMaxValueSizePicture(pictureValueSizeLimit: number): CountlyConfigSDKInternalLimits;
  }

  /**
   *
   * Config object for Countly Init
   * Should be called before Countly "askForNotificationPermission"
   *
   */
  class CountlyConfig {
    /**
   * @param {string} serverURL server url
   * @param {string} appKey application key
   */
    constructor(serverURL: string, appKey: string);

    /**
   * getter for CountlyConfigApm instance that is used to access CountlyConfigApm methods
   */
    apm: CountlyConfigApm;
    /**
   * getter for CountlySDKLimits instance that is used to access CountlyConfigSDKInternalLimits methods
   */
    sdkInternalLimits: CountlyConfigSDKInternalLimits;

    /**
     * getter for experimental features
     */
    experimental: experimental;

    /**
     * getter for content features
     */
    content: content;

    /**
     * getter for Session Replay features
     */
    sessionReplay: sessionReplay;

    /**
   * Method to set the server url
   *
   * @param {string} serverURL server url
   */
    setServerURL(serverURL: string): CountlyConfig;

    /**
   * Method to set the app key
   *
   * @param {string} appKey application key
   */
    setAppKey(appKey: string): CountlyConfig;

    /**
   * Method to set the device id
   *
   * @param {string} deviceID device id
   */
    setDeviceID(deviceID: string): CountlyConfig;

    /**
   * Method to enable countly internal debugging logs
   *
   * @param {boolean} loggingEnabled enable
   * if true, countly sdk would log to console.
   */
    setLoggingEnabled(loggingEnabled: boolean): CountlyConfig;

    /**
   * Method to set a listener that receives every log line of the SDK and its level,
   * also when logging is disabled. It receives the lines of the native SDK and of the
   * React Native layer. The listener is called inside the SDK's own calls, so it should
   * return quickly and must not call the SDK.
   *
   * @param {CountlyLogListener} logListener called with the message and its level
   */
    setLogListener(logListener: CountlyLogListener): CountlyConfig;

    /**
   * Method to enable crash reporting to report unhandled crashes to Countly
   */
    enableCrashReporting(): CountlyConfig;

    /**
   * Method to set if the consent feature is enabled.
   *
   * If set to true, no feature will work without consent being given.
   *
   * @param {boolean} shouldRequireConsent required. True: It is enabled. False:
   * It is disabled.
   */
    setRequiresConsent(shouldRequireConsent: boolean): CountlyConfig;

    /**
   * Method to give consent for specific features before init
   * A single feature name is accepted as well, and entries that are not feature names are dropped.
   *
   * @param {string[] | string} consents feature names, from Countly.CountlyFeatureNames.
   * 'session_replay' has to be given also when consent is not required.
   */
    giveConsent(consents: readonly string[] | string): CountlyConfig;

    /**
   * Method to set the user initial location
   *
   * @param {string} locationCountryCode country code e.g 'TR'
   * @param {string} locationCity city e.g 'Istanbul'
   * @param {string} locationGpsCoordinates gps coordinates e.g '41.0082,28.9784'
   * @param {string} locationIpAddress ip address e.g '10.2.33.12'
   */
    setLocation(locationCountryCode: string, locationCity: string, locationGpsCoordinates: string, locationIpAddress: string): CountlyConfig;

    /**
   * Method to enable tamper protection. This sets the optional salt to be
   * used for calculating the checksum of requested data which will be sent
   * with each request
   *
   * @param {string} tamperingProtectionSalt salt
   */
    enableParameterTamperingProtection(tamperingProtectionSalt: string): CountlyConfig;

    /**
   * AdditionalIntentRedirectionChecks are enabled by default.
   * This method should be used to disable them.
   */
    disableAdditionalIntentRedirectionChecks(): CountlyConfig;

    /**
   * Method to set the push token type
   * NB: ONLY FOR iOS
   *
   * @param {Countly.messagingMode | string} tokenType token type, a Countly.messagingMode value
   * or one of the names 'DEVELOPMENT', 'PRODUCTION', 'ADHOC'. Other values are ignored with a warning.
   */
    setPushTokenType(tokenType: string): CountlyConfig;

    /**
   * Method to set the push channel name and description
   * NB: ONLY FOR ANDROID
   *
   * @param {string} name channel name
   * @param {string} description channel description
   */
    setPushNotificationChannelInformation(name: string, description: string): CountlyConfig;

    /**
   * Method to set the push notification accent color
   * NB: ONLY FOR ANDROID
   *
   * @param {string} accentColor notification accent color
   * example '#000000'
   */
    setPushNotificationAccentColor(accentColor: string): CountlyConfig;

    /**
   * Method to configure intent redirection check
   *
   * @param {string[]} allowedIntentClassNames allowed intent class names
   * @param {string[]} allowedIntentPackageNames allowed intent package name
   */
    configureIntentRedirectionCheck(allowedIntentClassNames: readonly string[], allowedIntentPackageNames: readonly string[]): CountlyConfig;

    /**
   * Method to set star rating dialog text
   * The title and dismiss texts are used on Android only; iOS shows the message with its own title and close button.
   *
   * @param {string} starRatingTextTitle title (Android only)
   * @param {string} starRatingTextMessage message
   * @param {string} starRatingTextDismiss dismiss (Android only)
   */
    setStarRatingDialogTexts(starRatingTextTitle: string, starRatingTextMessage: string, starRatingTextDismiss: string): CountlyConfig;

    /**
   * Report direct user attribution
   *
   * @param {string} campaignType campaign type, for example 'countly'
   * @param {string | object} campaignData campaign data as JSON text or as an object, for example { cid: 'campaign_id', cuid: 'campaign_user_id' }.
   * Objects are sent as JSON text.
   */
    recordDirectAttribution(campaignType: string, campaignData: string | Record<string, any>): CountlyConfig;

    /**
   * Report indirect user attribution
   *
   * @param {object} attributionValues attribution values as key/value pairs, for example { adid: 'advertising_id' }.
   * Values are sent as text and null values are skipped.
   */
    recordIndirectAttribution(attributionValues: IndirectAttributionValues): CountlyConfig;

    /**
     * Method to disable SDK behavior settings updates requests.
     * @return {CountlyConfig}
     */
    disableSDKBehaviorSettingsUpdates(): CountlyConfig;

    /**
     * Method to disable backoff mechanism for requests.
     * @return {CountlyConfig}
     */
    disableBackoffMechanism(): CountlyConfig;

    /**
     * Method to send request bodies between 1 KB and 1 MB gzip-compressed, once the server's SDK behavior settings
     * answer says it reads them.
     * @return {CountlyConfig}
     */
    enableRequestCompression(): CountlyConfig;

    /**
     * Method to stop the health check request the SDK sends once per initialization.
     * @return {CountlyConfig}
     */
    disableHealthCheck(): CountlyConfig;

    /**
     * Method to set SDK behavior settings.
     *
     * @param {object} settingsObject settings object
     * @return {CountlyConfig}
     */
    setSDKBehaviorSettings(settingsObject: object): CountlyConfig;

    /**
     * Method to set the request timeout duration
     *
     * @param {number} requestTimeoutDuration - request timeout duration in seconds
     * @return {CountlyConfig}
     */
    setRequestTimeoutDuration(requestTimeoutDuration: number): CountlyConfig;

    /**
     * Sets how often the SDK sends automatic session updates and the queued events. The default is 60 seconds.
     * A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {number} delay - interval in seconds
     * @return {CountlyConfig}
     */
    setUpdateSessionTimerDelay(delay: number): CountlyConfig;

    /**
     * Enables manual session handling.
     */
    enableManualSessionControl(): CountlyConfig;

    /**
     * Enables hybrid manual session handling.
     */
    enableManualSessionControlHybridMode(): CountlyConfig;

    /**
     * Adds custom request headers to outgoing network calls.
     */
    addCustomNetworkRequestHeaders(customHeaderValues: Record<string, string>): CountlyConfig;

    /**
     * Disables the gradual request queue cleaner on Android.
     */
    disableGradualRequestCleaner(): CountlyConfig;

    /**
     * Disables automatic view restart behavior for manual view recordings.
     */
    disableViewRestartForManualRecording(): CountlyConfig;

    /**
     * Enables automatic native view tracking during SDK initialization.
     */
    enableAutomaticViewTracking(): CountlyConfig;

    /**
     * Sets activity/view-controller class names to exclude from automatic native view tracking.
     * Android expects fully qualified activity class names.
     */
    setAutomaticViewTrackingExclusionList(automaticViewTrackingExclusionList: readonly string[]): CountlyConfig;

    /**
     * Sets global segmentation values that should be attached to all recorded views.
     */
    setGlobalViewSegmentation(globalViewSegmentation: Segmentation): CountlyConfig;

    /**
     * Starts the SDK in temporary device ID mode: requests are stored and not sent until a device ID is set,
     * for example with Countly.deviceId.setID. A device ID set with setDeviceID takes precedence, and the SDK
     * then does not start in this mode.
     */
    enableTemporaryDeviceIDMode(): CountlyConfig;

    /**
     * Clears the device ID an earlier start stored, so the device ID set with setDeviceID is used. Without one,
     * Android generates a new device ID on every start, and iOS keeps its generated ID.
     * Meant for development and testing: in a released app, every start with a new device ID counts as a new user.
     */
    enableClearStoredDeviceID(): CountlyConfig;

    /**
     * Sets how many recorded events make the SDK send them as a request, without waiting for the next session update.
     * The default is 100. A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {number} threshold - event count
     */
    setEventQueueSizeToSend(threshold: number): CountlyConfig;

    /**
     * Sets how many requests the SDK stores while the server cannot be reached. The default is 1000.
     * When the queue is full, the oldest requests are dropped.
     * A value that is not a whole number from 1 to 2147483647 is ignored with a warning at init.
     *
     * @param {number} maxSize - request count
     */
    setMaxRequestQueueSize(maxSize: number): CountlyConfig;

    /**
     * Drops stored requests that are older than the given number of hours instead of sending them.
     * The default is 0, which keeps requests of any age.
     * A value that is not a whole number from 0 to 2147483647 is ignored with a warning at init.
     *
     * @param {number} dropAgeHours - age in hours
     */
    setRequestDropAgeHours(dropAgeHours: number): CountlyConfig;

    /**
     * Method to give consent for every feature before init. When consent is not required, it matters only for
     * 'session_replay'.
     */
    giveAllConsents(): CountlyConfig;

    /**
     * Starts the SDK with location tracking off. A location set with setLocation is then not used.
     * Countly.setLocation turns location tracking on again.
     */
    disableLocation(): CountlyConfig;

    /**
     * Overrides the device metrics the SDK sends when a session begins, or adds custom ones.
     * An overridden "_app_version" applies to every request in Android, and only to the session metrics in iOS.
     *
     * @param {CustomMetric} metricOverride - metric names and their text values, for example { _carrier: 'Custom carrier' }.
     * Values that are not a non-empty text are skipped with a warning.
     */
    setMetricOverride(metricOverride: CustomMetric): CountlyConfig;

    /**
     * Sets if the SDK records the device orientation. It does by default.
     *
     * @param {boolean} shouldTrackOrientation - false to stop recording the orientation
     */
    setTrackOrientationChanges(shouldTrackOrientation: boolean): CountlyConfig;

    /**
     * Sets user properties that the SDK saves and sends right after init.
     * The keys name, username, email, organization, phone, picture, picturePath, gender and byear set the
     * properties with these names, and every other key sets a custom property.
     *
     * @param {object} userProperties - user property names and their values: texts, numbers, booleans, or lists of those.
     * Other values are skipped with a warning.
     */
    setUserProperties(userProperties: Record<string, string | number | boolean | readonly (string | number | boolean)[]>): CountlyConfig;

    /**
     * Lets the SDK download all remote config values by itself, for example after init and after a device ID change.
     * Use remoteConfigRegisterGlobalCallback to learn when the values arrive.
     */
    enableRemoteConfigAutomaticTriggers(): CountlyConfig;

    /**
     * Keeps the downloaded remote config values readable after the device ID changes without a merge, until the
     * next download replaces them. Without it, they are cleared.
     */
    enableRemoteConfigValueCaching(): CountlyConfig;

    /**
     * Registers a callback that is called after every remote config download, also the automatic ones.
     * It can be called several times to register several callbacks.
     *
     * @param {RemoteConfigDownloadCallback} callback - called with the request result, the error message or null,
     * whether all values were downloaded, and the downloaded values
     */
    remoteConfigRegisterGlobalCallback(callback: RemoteConfigDownloadCallback): CountlyConfig;

    /**
     * Enrolls the user in the A/B tests of the downloaded keys with every remote config download.
     * Without it, a download enrolls nobody.
     */
    enrollABOnRCDownload(): CountlyConfig;

    /**
     * Sets segmentation that is added to every recorded crash, handled and unhandled.
     *
     * @param {object} crashSegmentation - segment names and their values: texts, numbers or booleans.
     * Other values are skipped with a warning.
     */
    setCustomCrashSegmentation(crashSegmentation: Record<string, string | number | boolean>): CountlyConfig;
  }

  export default CountlyConfig;
}
