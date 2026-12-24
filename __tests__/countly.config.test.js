jest.mock('../Logger.js', () => ({
    initialize: jest.fn(),
    d: jest.fn(),
    e: jest.fn(),
    w: jest.fn(),
    i: jest.fn(),
    v: jest.fn(),
}));

jest.mock('../CountlyFlavor.js', () => ({ PUSH_NOTIFICATIONS_AVAILABLE: true }));

const Logger = require('../Logger.js');
const CountlyConfigModule = require('../CountlyConfig.js');

const CountlyConfig = CountlyConfigModule.default || CountlyConfigModule;

afterEach(() => {
    jest.clearAllMocks();
});

test('CountlyConfig setters and nested interfaces persist fluent configuration', () => {
    const contentCallback = jest.fn();
    const customHeaders = { Authorization: 'Bearer test-token' };
    const sdkBehaviorSettings = { sessions: { retry: false } };
    const config = new CountlyConfig('https://server.count.ly', 'app-key');

    expect(config.setServerURL('https://new.server.count.ly')).toBe(config);
    expect(config.setAppKey('updated-app-key')).toBe(config);
    expect(config.setDeviceID('device-123')).toBe(config);
    expect(config.setRequestTimeoutDuration(15)).toBe(config);
    expect(config.setUpdateSessionTimerDelay(30)).toBe(config);
    expect(config.enableManualSessionControl()).toBe(config);
    expect(config.enableManualSessionControlHybridMode()).toBe(config);
    expect(config.addCustomNetworkRequestHeaders(customHeaders)).toBe(config);
    expect(config.disableGradualRequestCleaner()).toBe(config);
    expect(config.disableViewRestartForManualRecording()).toBe(config);
    expect(config.enableAutomaticViewTracking()).toBe(config);
    expect(config.setAutomaticViewTrackingExclusionList(['HiddenActivity'])).toBe(config);
    expect(config.setGlobalViewSegmentation({ plan: 'pro' })).toBe(config);
    expect(config.setLoggingEnabled(true)).toBe(config);
    expect(config.enableCrashReporting()).toBe(config);
    expect(config.setRequiresConsent(true)).toBe(config);
    expect(config.giveConsent(['sessions', 'events'])).toBe(config);
    expect(config.setLocation('US', 'Boston', '42.3601,-71.0589', '10.0.0.1')).toBe(config);
    expect(config.enableParameterTamperingProtection('salt')).toBe(config);
    expect(config.disableAdditionalIntentRedirectionChecks()).toBe(config);
    expect(config.disableSDKBehaviorSettingsUpdates()).toBe(config);
    expect(config.disableBackoffMechanism()).toBe(config);
    expect(config.enableRequestCompression()).toBe(config);
    expect(config.disableHealthCheck()).toBe(config);
    expect(config.setSDKBehaviorSettings(sdkBehaviorSettings)).toBe(config);
    expect(config.setPushTokenType('DEVELOPMENT')).toBe(config);
    expect(config.setPushNotificationChannelInformation('Alerts', 'Countly alerts')).toBe(config);
    expect(config.setPushNotificationAccentColor('#ffffff')).toBe(config);
    expect(config.configureIntentRedirectionCheck(['AllowedActivity'], ['com.countly.allowed'])).toBe(config);
    expect(config.setStarRatingDialogTexts('Title', 'Message', 'Dismiss')).toBe(config);
    expect(config.recordDirectAttribution('push', { id: 'campaign-1' })).toBe(config);
    expect(config.recordIndirectAttribution({ source: 'newsletter' })).toBe(config);

    expect(config.apm.enableAppStartTimeTracking()).toBe(config.apm);
    expect(config.apm.enableForegroundBackgroundTracking()).toBe(config.apm);
    expect(config.apm.enableManualAppLoadedTrigger()).toBe(config.apm);
    expect(config.apm.setAppStartTimestampOverride(2500)).toBe(config.apm);

    expect(config.experimental.enablePreviousNameRecording()).toBe(config.experimental);
    expect(config.experimental.enableVisibilityTracking()).toBe(config.experimental);

    expect(config.content.setZoneTimerInterval(25)).toBe(config.content);
    expect(config.content.setGlobalContentCallback(contentCallback)).toBe(config.content);
    expect(config.content.setWebViewDisplayOption('SAFE_AREA')).toBe(config.content);
    expect(config.content.autoContentTriggersDisabled).toBe(false);
    expect(config.content.disableAutoContentTriggers()).toBe(config.content);

    expect(config.sessionReplay.enabled).toBe(false);
    expect(config.sessionReplay.enable()).toBe(config.sessionReplay);
    expect(config.sessionReplay.enableTextMasking()).toBe(config.sessionReplay);

    expect(config.sdkInternalLimits.setMaxKeyLength(64)).toBe(config.sdkInternalLimits);
    expect(config.sdkInternalLimits.setMaxValueSize(128)).toBe(config.sdkInternalLimits);
    expect(config.sdkInternalLimits.setMaxSegmentationValues(12)).toBe(config.sdkInternalLimits);
    expect(config.sdkInternalLimits.setMaxBreadcrumbCount(9)).toBe(config.sdkInternalLimits);
    expect(config.sdkInternalLimits.setMaxStackTraceLinesPerThread(15)).toBe(config.sdkInternalLimits);
    expect(config.sdkInternalLimits.setMaxStackTraceLineLength(220)).toBe(config.sdkInternalLimits);

    expect(Logger.initialize).toHaveBeenCalledWith(true);
    expect(config.serverURL).toBe('https://new.server.count.ly');
    expect(config.appKey).toBe('updated-app-key');
    expect(config.deviceID).toBe('device-123');
    expect(config._requestTimeoutDuration).toBe(15);
    expect(config._sessionUpdateTimerDelay).toBe(30);
    expect(config._manualSessionControl).toBe(true);
    expect(config._manualSessionControlHybridMode).toBe(true);
    expect(config._customNetworkRequestHeaders).toEqual(customHeaders);
    expect(config._disableGradualRequestCleaner).toBe(true);
    expect(config._disableViewRestartForManualRecording).toBe(true);
    expect(config._enableAutomaticViewTracking).toBe(true);
    expect(config._automaticViewTrackingExclusionList).toEqual(['HiddenActivity']);
    expect(config._globalViewSegmentation).toEqual({ plan: 'pro' });
    expect(config.loggingEnabled).toBe(true);
    expect(config._crashReporting).toBe(true);
    expect(config.shouldRequireConsent).toBe(true);
    expect(config.consents).toEqual(['sessions', 'events']);
    expect(config.locationCountryCode).toBe('US');
    expect(config.locationCity).toBe('Boston');
    expect(config.locationGpsCoordinates).toBe('42.3601,-71.0589');
    expect(config.locationIpAddress).toBe('10.0.0.1');
    expect(config.tamperingProtectionSalt).toBe('salt');
    expect(config._disableIntentRedirectionCheck).toBe(true);
    expect(config._disableSDKBehaviorSettingsUpdates).toBe(true);
    expect(config._disableBackoff).toBe(true);
    expect(config._sdkBehaviorSettings).toEqual(sdkBehaviorSettings);
    expect(config.tokenType).toBe('DEVELOPMENT');
    expect(config.channelName).toBe('Alerts');
    expect(config.channelDescription).toBe('Countly alerts');
    expect(config.accentColor).toBe('#ffffff');
    expect(config.allowedIntentClassNames).toEqual(['AllowedActivity']);
    expect(config.allowedIntentPackageNames).toEqual(['com.countly.allowed']);
    expect(config.starRatingTextTitle).toBe('Title');
    expect(config.starRatingTextMessage).toBe('Message');
    expect(config.starRatingTextDismiss).toBe('Dismiss');
    expect(config.campaignType).toBe('push');
    expect(config.campaignData).toEqual({ id: 'campaign-1' });
    expect(config.attributionValues).toEqual({ source: 'newsletter' });
    expect(config.apm.trackAppStartTime).toBe(true);
    expect(config.apm.foregroundBackground).toBe(true);
    expect(config.apm.manualAppLoaded).toBe(true);
    expect(config.apm.startTSOverride).toBe(2500);
    expect(config.experimental.previousNameRecording).toBe(true);
    expect(config.experimental.visibilityTracking).toBe(true);
    expect(config.content.timerInterval).toBe(25);
    expect(config.content.contentCallback).toBe(contentCallback);
    expect(config.content.webViewDisplayOption).toBe('SAFE_AREA');
    expect(config.content.autoContentTriggersDisabled).toBe(true);
    expect(config.sessionReplay.enabled).toBe(true);
    expect(config.sessionReplay.textMaskingEnabled).toBe(true);
    expect(config.sdkInternalLimits.maxKeyLength).toBe(64);
    expect(config.sdkInternalLimits.maxValueSize).toBe(128);
    expect(config.sdkInternalLimits.maxSegmentationValues).toBe(12);
    expect(config.sdkInternalLimits.maxBreadcrumbCount).toBe(9);
    expect(config.sdkInternalLimits.maxStackTraceLinesPerThread).toBe(15);
    expect(config.sdkInternalLimits.maxStackTraceLineLength).toBe(220);
});

test('CountlyConfig keeps the device ID, queue, consent, location, metric, user property, remote config and crash options', () => {
    const remoteConfigCallback = jest.fn();
    const metricOverride = { _carrier: 'Custom carrier' };
    const userProperties = { name: 'Config User', plan: 'pro' };
    const crashSegmentation = { build: 'beta', attempt: 2 };
    const config = new CountlyConfig('https://server.count.ly', 'app-key');

    expect(config._temporaryDeviceIDMode).toBe(false);
    expect(config._clearStoredDeviceID).toBe(false);
    expect(config._allConsentsGiven).toBe(false);
    expect(config._locationDisabled).toBe(false);
    expect(config._remoteConfigAutomaticTriggers).toBe(false);
    expect(config._remoteConfigValueCaching).toBe(false);
    expect(config._enrollABOnRCDownload).toBe(false);
    expect(config._remoteConfigGlobalCallbacks).toEqual([]);
    expect(config._trackOrientationChanges).toBeUndefined();

    expect(config.enableTemporaryDeviceIDMode()).toBe(config);
    expect(config.enableClearStoredDeviceID()).toBe(config);
    expect(config.setEventQueueSizeToSend(5)).toBe(config);
    expect(config.setMaxRequestQueueSize(500)).toBe(config);
    expect(config.setRequestDropAgeHours(24)).toBe(config);
    expect(config.giveAllConsents()).toBe(config);
    expect(config.disableLocation()).toBe(config);
    expect(config.setMetricOverride(metricOverride)).toBe(config);
    expect(config.setTrackOrientationChanges(false)).toBe(config);
    expect(config.setUserProperties(userProperties)).toBe(config);
    expect(config.enableRemoteConfigAutomaticTriggers()).toBe(config);
    expect(config.enableRemoteConfigValueCaching()).toBe(config);
    expect(config.remoteConfigRegisterGlobalCallback(remoteConfigCallback)).toBe(config);
    expect(config.enrollABOnRCDownload()).toBe(config);
    expect(config.setCustomCrashSegmentation(crashSegmentation)).toBe(config);
    expect(config.sdkInternalLimits.setMaxValueSizePicture(2048)).toBe(config.sdkInternalLimits);

    expect(config._temporaryDeviceIDMode).toBe(true);
    expect(config._clearStoredDeviceID).toBe(true);
    expect(config._eventQueueSizeToSend).toBe(5);
    expect(config._maxRequestQueueSize).toBe(500);
    expect(config._requestDropAgeHours).toBe(24);
    expect(config._allConsentsGiven).toBe(true);
    expect(config._locationDisabled).toBe(true);
    expect(config._metricOverride).toEqual(metricOverride);
    expect(config._trackOrientationChanges).toBe(false);
    expect(config._userProperties).toEqual(userProperties);
    expect(config._remoteConfigAutomaticTriggers).toBe(true);
    expect(config._remoteConfigValueCaching).toBe(true);
    expect(config._remoteConfigGlobalCallbacks).toEqual([remoteConfigCallback]);
    expect(config._enrollABOnRCDownload).toBe(true);
    expect(config._customCrashSegmentation).toEqual(crashSegmentation);
    expect(config.sdkInternalLimits.maxValueSizePicture).toBe(2048);
    expect(config._ignoredValueWarnings).toEqual([]);
});

test('a config value that is not valid is ignored, and the value set before stays', () => {
    const config = new CountlyConfig('https://server.count.ly', 'app-key')
        .setUpdateSessionTimerDelay(30)
        .setUpdateSessionTimerDelay(0)
        .setEventQueueSizeToSend(5)
        .setEventQueueSizeToSend('10')
        .setMaxRequestQueueSize(500)
        .setMaxRequestQueueSize(-1)
        .setRequestDropAgeHours(24)
        .setRequestDropAgeHours(1.5)
        .setMetricOverride({ _carrier: 'Custom carrier' })
        .setMetricOverride({})
        .setTrackOrientationChanges(false)
        .setTrackOrientationChanges('true')
        .setUserProperties({ plan: 'pro' })
        .setUserProperties(null)
        .setCustomCrashSegmentation({ build: 'beta' })
        .setCustomCrashSegmentation([]);

    expect(config._sessionUpdateTimerDelay).toBe(30);
    expect(config._eventQueueSizeToSend).toBe(5);
    expect(config._maxRequestQueueSize).toBe(500);
    expect(config._requestDropAgeHours).toBe(24);
    expect(config._metricOverride).toEqual({ _carrier: 'Custom carrier' });
    expect(config._trackOrientationChanges).toBe(false);
    expect(config._userProperties).toEqual({ plan: 'pro' });
    expect(config._customCrashSegmentation).toEqual({ build: 'beta' });
    expect(config._ignoredValueWarnings).toEqual([
        'the session update timer delay should be a whole number of seconds from 1 to 2147483647, received [0] of type \'number\', skipping it',
        'the event queue size to send should be a whole number from 1 to 2147483647, received [10] of type \'string\', skipping it',
        'the max request queue size should be a whole number from 1 to 2147483647, received [-1] of type \'number\', skipping it',
        'the request drop age should be a whole number of hours from 0 to 2147483647, received [1.5] of type \'number\', skipping it',
        'the metric override should be an object with at least one text value, skipping it',
        'the orientation tracking choice should be true or false, received [true] of type \'string\', skipping it',
        'the user properties should be an object with at least one supported value, skipping them',
        'the crash segmentation should be an object with at least one text, number or boolean value, skipping it',
    ]);
    expect(Logger.w).not.toHaveBeenCalled();
    expect(Logger.e).not.toHaveBeenCalled();
});

test('the config keeps its own copy of the metric override, the user properties and the crash segmentation', () => {
    const metricOverride = { _carrier: 'Custom carrier' };
    const userProperties = { plan: 'pro' };
    const crashSegmentation = { build: 'beta' };
    const config = new CountlyConfig('https://server.count.ly', 'app-key').setMetricOverride(metricOverride).setUserProperties(userProperties).setCustomCrashSegmentation(crashSegmentation);

    metricOverride._carrier = 'Changed';
    userProperties.plan = 'free';
    crashSegmentation.build = 'release';

    expect(config._metricOverride).toEqual({ _carrier: 'Custom carrier' });
    expect(config._userProperties).toEqual({ plan: 'pro' });
    expect(config._customCrashSegmentation).toEqual({ build: 'beta' });
});

test('remoteConfigRegisterGlobalCallback keeps every function and ignores other values', () => {
    const first = jest.fn();
    const second = jest.fn();
    const config = new CountlyConfig('https://server.count.ly', 'app-key');

    config.remoteConfigRegisterGlobalCallback(first).remoteConfigRegisterGlobalCallback('not a function').remoteConfigRegisterGlobalCallback(null).remoteConfigRegisterGlobalCallback(second);

    expect(config._remoteConfigGlobalCallbacks).toEqual([first, second]);
    expect(config._ignoredValueWarnings).toEqual(['the remote config global callback should be a function, skipping it', 'the remote config global callback should be a function, skipping it']);
});

test('giveConsent wraps a single feature name into a list and drops values that are not names', () => {
    expect(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent('sessions').consents).toEqual(['sessions']);
    expect(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent(['events', 3, null, '', 'views']).consents).toEqual(['events', 'views']);
    expect(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent(undefined).consents).toEqual([]);
    expect(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent({ sessions: true }).consents).toEqual([]);
    expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining('giveConsent, consents should be a feature name or a list of feature names'));
    expect(Logger.e).not.toHaveBeenCalled();
});

test('APM start timestamp override ignores non-positive values', () => {
    const config = new CountlyConfig('https://server.count.ly', 'app-key');

    config.apm.setAppStartTimestampOverride(3500);
    config.apm.setAppStartTimestampOverride(0);
    config.apm.setAppStartTimestampOverride(-10);

    expect(config.apm.startTSOverride).toBe(3500);
});