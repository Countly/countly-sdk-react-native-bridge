function loadUtils(platform = { OS: 'ios', constants: { reactNativeVersion: { minor: 72 } } }) {
    jest.resetModules();
    const mockParseErrorStack = jest.fn();

    jest.doMock('../Logger.js', () => ({
        initialize: jest.fn(),
        d: jest.fn(),
        e: jest.fn(),
        w: jest.fn(),
        i: jest.fn(),
        v: jest.fn(),
    }));
    jest.doMock('react-native/Libraries/Core/Devtools/parseErrorStack.js', () => mockParseErrorStack, { virtual: true });
    jest.doMock('react-native', () => ({ Platform: platform }), { virtual: true });
    jest.doMock('../CountlyFlavor.js', () => ({ PUSH_NOTIFICATIONS_AVAILABLE: true }));

    let Logger;
    let Utils;
    let CountlyConfig;
    jest.isolateModules(() => {
        Logger = require('../Logger.js');
        Utils = require('../Utils.js');
        CountlyConfig = require('../CountlyConfig.js').default;
    });

    return { ...Utils, CountlyConfig, Logger, mockParseErrorStack };
}

afterEach(() => {
    jest.clearAllMocks();
    delete global.__DEV__;
});

test('configToJson serializes allowed intent package names and advanced init options', () => {
    const { CountlyConfig, configToJson } = loadUtils();
    const contentCallback = jest.fn();
    const headers = { Authorization: 'Bearer abc' };
    const sdkBehaviorSettings = { sessions: { retry: false } };

    global.__DEV__ = false;

    const config = new CountlyConfig('https://server.count.ly', 'app-key')
        .setDeviceID('device-1')
        .setLoggingEnabled(true)
        .enableCrashReporting()
        .setRequiresConsent(true)
        .giveConsent(['sessions', 'events'])
        .setLocation('US', 'Boston', '42.3601,-71.0589', '10.0.0.1')
        .enableParameterTamperingProtection('salt')
        .disableAdditionalIntentRedirectionChecks()
        .disableSDKBehaviorSettingsUpdates()
        .disableBackoffMechanism()
        .enableRequestCompression()
        .disableHealthCheck()
        .disableGradualRequestCleaner()
        .disableViewRestartForManualRecording()
        .setRequestTimeoutDuration(15)
        .setUpdateSessionTimerDelay(30)
        .enableAutomaticViewTracking()
        .setAutomaticViewTrackingExclusionList(['HiddenActivity'])
        .setGlobalViewSegmentation({ plan: 'pro' })
        .enableManualSessionControlHybridMode()
        .addCustomNetworkRequestHeaders(headers)
        .setSDKBehaviorSettings(sdkBehaviorSettings)
        .setPushTokenType('DEVELOPMENT')
        .setPushNotificationChannelInformation('Alerts', 'Countly alerts')
        .setPushNotificationAccentColor('#ffffff')
        .configureIntentRedirectionCheck(undefined, ['com.countly.allowed'])
        .setStarRatingDialogTexts('Title', 'Message', 'Dismiss')
        .recordDirectAttribution('push', { id: 'campaign-1' })
        .recordIndirectAttribution({ source: 'newsletter' });

    config.apm.enableAppStartTimeTracking().enableForegroundBackgroundTracking().enableManualAppLoadedTrigger().setAppStartTimestampOverride(2500);
    config.experimental.enablePreviousNameRecording().enableVisibilityTracking();
    config.content.setZoneTimerInterval(25).setGlobalContentCallback(contentCallback).setWebViewDisplayOption('SAFE_AREA').disableAutoContentTriggers();
    config.sdkInternalLimits
        .setMaxKeyLength(64)
        .setMaxValueSize(128)
        .setMaxSegmentationValues(12)
        .setMaxBreadcrumbCount(9)
        .setMaxStackTraceLinesPerThread(15)
        .setMaxStackTraceLineLength(220);

    const json = configToJson(config);

    expect(json).toMatchObject({
        serverURL: 'https://server.count.ly',
        appKey: 'app-key',
        deviceID: 'device-1',
        loggingEnabled: true,
        crashReporting: true,
        shouldRequireConsent: true,
        consents: ['sessions', 'events'],
        locationCountryCode: 'US',
        locationCity: 'Boston',
        locationGpsCoordinates: '42.3601,-71.0589',
        locationIpAddress: '10.0.0.1',
        tamperingProtectionSalt: 'salt',
        enableForegroundBackground: true,
        enableManualAppLoaded: true,
        startTSOverride: 2500,
        trackAppStartTime: true,
        enablePreviousNameRecording: true,
        enableVisibilityTracking: true,
        setZoneTimerInterval: 25,
        setGlobalContentCallback: true,
        webViewDisplayOption: 'SAFE_AREA',
        disableAutoContentTriggers: true,
        disableAdditionalIntentRedirectionChecks: true,
        allowedIntentPackageNames: ['com.countly.allowed'],
        starRatingTextTitle: 'Title',
        starRatingTextMessage: 'Message',
        starRatingTextDismiss: 'Dismiss',
        campaignType: 'push',
        campaignData: '{"id":"campaign-1"}',
        requestTimeoutDuration: 15,
        sessionUpdateTimerDelay: 30,
        enableAutomaticViewTracking: true,
        automaticViewTrackingExclusionList: ['HiddenActivity'],
        globalViewSegmentation: { plan: 'pro' },
        manualSessionHandling: true,
        enableManualSessionControlHybridMode: true,
        customNetworkRequestHeaders: headers,
        attributionValues: { source: 'newsletter' },
        maxKeyLength: 64,
        maxValueSize: 128,
        maxSegmentationValues: 12,
        maxBreadcrumbCount: 9,
        maxStackTraceLinesPerThread: 15,
        maxStackTraceLineLength: 220,
        disableSDKBehaviorSettingsUpdates: true,
        disableBackoffMechanism: true,
        enableRequestCompression: true,
        disableHealthCheck: true,
        disableGradualRequestCleaner: true,
        disableViewRestartForManualRecording: true,
        sdkBehaviorSettings,
    });
    expect(json.allowedIntentClassNames).toBeUndefined();
    expect(json.pushNotification).toEqual({
        tokenType: '1',
        channelName: 'Alerts',
        channelDescription: 'Countly alerts',
        accentColor: '#ffffff',
    });
});

test('configToJson skips invalid limits and handles broken config objects', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();
    const config = new CountlyConfig('https://server.count.ly', 'app-key');

    config.sdkInternalLimits
        .setMaxKeyLength(-1)
        .setMaxValueSize(-2)
        .setMaxSegmentationValues(-3)
        .setMaxBreadcrumbCount(-4)
        .setMaxStackTraceLinesPerThread(-5)
        .setMaxStackTraceLineLength(-6);

    const json = configToJson(config);
    const brokenConfig = {};

    Object.defineProperty(brokenConfig, 'serverURL', {
        get() {
            throw new Error('broken config');
        },
    });

    expect(json.maxKeyLength).toBeUndefined();
    expect(json.maxValueSize).toBeUndefined();
    expect(json.maxSegmentationValues).toBeUndefined();
    expect(json.maxBreadcrumbCount).toBeUndefined();
    expect(json.maxStackTraceLinesPerThread).toBeUndefined();
    expect(json.maxStackTraceLineLength).toBeUndefined();
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxKeyLength is invalid!');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxValueSize is invalid!');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxSegmentationValues is invalid!');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxBreadcrumbCount is invalid!');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxStackTraceLinesPerThread is invalid!');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxStackTraceLineLength is invalid!');
    expect(configToJson(brokenConfig)).toEqual({});
    expect(Logger.e).toHaveBeenCalledWith(expect.stringContaining('configToJson, Exception occured during converting config to json.Error: broken config'));
});

test('getStackTrace uses stack strings for React Native 0.64 and newer', () => {
    const { getStackTrace, mockParseErrorStack } = loadUtils({ OS: 'android', constants: { reactNativeVersion: { minor: 72 } } });
    const parsedStack = [{ file: 'index.js' }];

    mockParseErrorStack.mockReturnValue(parsedStack);

    expect(getStackTrace({ stack: 'stack-value' })).toEqual(parsedStack);
    expect(mockParseErrorStack).toHaveBeenCalledWith('stack-value');
});

test('getStackTrace uses the error object for React Native 0.63', () => {
    const { getStackTrace, mockParseErrorStack } = loadUtils({ OS: 'ios', constants: { reactNativeVersion: { minor: 63 } } });
    const error = new Error('boom');

    mockParseErrorStack.mockReturnValue([{ method: 'legacy' }]);

    expect(getStackTrace(error)).toEqual([{ method: 'legacy' }]);
    expect(mockParseErrorStack).toHaveBeenCalledWith(error);
});

test('getStackTrace uses the error object for React Native versions without Platform constants', () => {
    const { getStackTrace, mockParseErrorStack } = loadUtils({ OS: 'ios' });
    const error = new Error('boom');

    mockParseErrorStack.mockReturnValue([{ method: 'older' }]);

    expect(getStackTrace(error)).toEqual([{ method: 'older' }]);
    expect(mockParseErrorStack).toHaveBeenCalledWith(error);
});

test('getStackTrace returns null when stack parsing throws', () => {
    const { getStackTrace, mockParseErrorStack } = loadUtils();

    mockParseErrorStack.mockImplementation(() => {
        throw new Error('parse failed');
    });

    expect(getStackTrace({ stack: 'stack-value' })).toBeNull();
});

test('configToJson leaves out device IDs that are empty, null or not text', () => {
    const { CountlyConfig, configToJson } = loadUtils();

    [undefined, null, '', 42, { id: 'x' }].forEach((deviceID) => {
        const config = new CountlyConfig('https://server.count.ly', 'app-key').setDeviceID(deviceID);
        expect(configToJson(config)).not.toHaveProperty('deviceID');
    });

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setDeviceID('device-1')).deviceID).toBe('device-1');
});

test('configToJson sends the push block only when a push option is set', () => {
    const { CountlyConfig, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key'))).not.toHaveProperty('pushNotification');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setPushTokenType('PRODUCTION')).pushNotification).toEqual({ tokenType: '0' });
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setPushNotificationAccentColor('#000000')).pushNotification).toEqual({ accentColor: '#000000' });
});

test('configToJson maps documented push token type names and messaging mode codes to codes', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();
    const tokenTypeOf = (tokenType) => configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setPushTokenType(tokenType)).pushNotification;

    expect(tokenTypeOf('DEVELOPMENT')).toEqual({ tokenType: '1' });
    expect(tokenTypeOf('ADHOC')).toEqual({ tokenType: '2' });
    expect(tokenTypeOf('PRODUCTION')).toEqual({ tokenType: '0' });
    expect(tokenTypeOf('1')).toEqual({ tokenType: '1' });
    expect(tokenTypeOf('2')).toEqual({ tokenType: '2' });
    expect(tokenTypeOf('0')).toEqual({ tokenType: '0' });
    expect(tokenTypeOf('STAGING')).toBeUndefined();
    expect(tokenTypeOf(1)).toBeUndefined();
    expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining('push token type [STAGING] is not supported'));
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson sends campaign data as JSON text and leaves out incomplete direct attribution', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    const objectData = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordDirectAttribution('countly', { cid: 'campaign-1', cuid: 'user-1' }));
    expect(objectData.campaignType).toBe('countly');
    expect(objectData.campaignData).toBe('{"cid":"campaign-1","cuid":"user-1"}');

    const textData = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordDirectAttribution('countly', '{"cid":"campaign-2"}'));
    expect(textData.campaignData).toBe('{"cid":"campaign-2"}');

    [undefined, null, ''].forEach((campaignData) => {
        const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordDirectAttribution('countly', campaignData));
        expect(json).not.toHaveProperty('campaignType');
        expect(json).not.toHaveProperty('campaignData');
    });
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordDirectAttribution(7, '{"cid":"c"}'))).not.toHaveProperty('campaignType');
    expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining('direct attribution needs a campaign type and campaign data'));
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson sends indirect attribution values as text and leaves out input that is not an object', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordIndirectAttribution({ adid: 'ad-1', count: 5, skipNull: null, skipUndefined: undefined }));
    expect(json.attributionValues).toEqual({ adid: 'ad-1', count: '5' });

    ['campaign-2', ['adid', 'ad-1'], 5].forEach((attributionValues) => {
        expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').recordIndirectAttribution(attributionValues))).not.toHaveProperty('attributionValues');
    });
    expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining('indirect attribution values must be an object'));
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson sends an explicit logging choice and leaves it out when none was made', () => {
    const { CountlyConfig, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key'))).not.toHaveProperty('loggingEnabled');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setLoggingEnabled(false)).loggingEnabled).toBe(false);
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setLoggingEnabled(true)).loggingEnabled).toBe(true);
});

test('configToJson sends consents as a list of feature names', () => {
    const { CountlyConfig, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent('sessions')).consents).toEqual(['sessions']);
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').giveConsent(['events', 3, null, 'views'])).consents).toEqual(['events', 'views']);

    const directlyAssigned = new CountlyConfig('https://server.count.ly', 'app-key');
    directlyAssigned.consents = 'crashes';
    expect(configToJson(directlyAssigned).consents).toEqual(['crashes']);
});

test('configToJson sends the device ID, queue, consent, location, metric, user property, remote config and crash options', () => {
    const { CountlyConfig, configToJson } = loadUtils();
    const config = new CountlyConfig('https://server.count.ly', 'app-key')
        .enableClearStoredDeviceID()
        .setEventQueueSizeToSend(5)
        .setMaxRequestQueueSize(500)
        .setRequestDropAgeHours(24)
        .giveAllConsents()
        .disableLocation()
        .setMetricOverride({ _carrier: 'Custom carrier', _device: 'Custom device' })
        .setTrackOrientationChanges(false)
        .setUserProperties({ name: 'Config User', plan: 'pro', logins: 3, tags: ['a', 'b'] })
        .enableRemoteConfigAutomaticTriggers()
        .enableRemoteConfigValueCaching()
        .remoteConfigRegisterGlobalCallback(jest.fn())
        .enrollABOnRCDownload()
        .setCustomCrashSegmentation({ build: 'beta', attempt: 2, debug: false });
    config.sdkInternalLimits.setMaxValueSizePicture(2048);

    expect(configToJson(config)).toMatchObject({
        clearStoredDeviceID: true,
        eventQueueSizeThreshold: 5,
        maxRequestQueueSize: 500,
        requestDropAgeHours: 24,
        enableAllConsents: true,
        disableLocation: true,
        metricOverride: { _carrier: 'Custom carrier', _device: 'Custom device' },
        trackOrientationChanges: false,
        userProperties: { name: 'Config User', plan: 'pro', logins: 3, tags: ['a', 'b'] },
        enableRemoteConfigAutomaticTriggers: true,
        enableRemoteConfigValueCaching: true,
        remoteConfigGlobalCallback: true,
        enrollABOnRCDownload: true,
        customCrashSegmentation: { build: 'beta', attempt: 2, debug: false },
        maxValueSizePicture: 2048,
    });
});

test('configToJson leaves the new options out when they were not set', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();
    const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key'));

    [
        'deviceID',
        'clearStoredDeviceID',
        'eventQueueSizeThreshold',
        'maxRequestQueueSize',
        'requestDropAgeHours',
        'enableAllConsents',
        'disableLocation',
        'metricOverride',
        'trackOrientationChanges',
        'userProperties',
        'enableRemoteConfigAutomaticTriggers',
        'enableRemoteConfigValueCaching',
        'remoteConfigGlobalCallback',
        'enrollABOnRCDownload',
        'customCrashSegmentation',
        'maxValueSizePicture',
    ].forEach((key) => expect(json).not.toHaveProperty(key));
    expect(Logger.e).not.toHaveBeenCalled();
    expect(Logger.w).not.toHaveBeenCalled();
});

test('configToJson logs a warning for every option that was set to undefined or null, and leaves it out', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    [undefined, null].forEach((value) => {
        Logger.w.mockClear();
        const json = configToJson(
            new CountlyConfig('https://server.count.ly', 'app-key')
                .setUpdateSessionTimerDelay(value)
                .setEventQueueSizeToSend(value)
                .setMaxRequestQueueSize(value)
                .setRequestDropAgeHours(value)
                .setMetricOverride(value)
                .setTrackOrientationChanges(value)
                .setUserProperties(value)
                .setCustomCrashSegmentation(value)
                .remoteConfigRegisterGlobalCallback(value),
        );

        [
            'sessionUpdateTimerDelay',
            'eventQueueSizeThreshold',
            'maxRequestQueueSize',
            'requestDropAgeHours',
            'metricOverride',
            'trackOrientationChanges',
            'userProperties',
            'customCrashSegmentation',
            'remoteConfigGlobalCallback',
        ].forEach((key) => expect(json).not.toHaveProperty(key));
        expect(Logger.w).toHaveBeenCalledTimes(9);
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the max request queue size should be a whole number from 1 to 2147483647, received [${value}] of type '${typeof value}', skipping it`);
        expect(Logger.w).toHaveBeenCalledWith('init configuration, the metric override should be an object with at least one text value, skipping it');
        expect(Logger.w).toHaveBeenCalledWith('init configuration, the remote config global callback should be a function, skipping it');
    });
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson starts in temporary device ID mode only when no device ID is given', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').enableTemporaryDeviceIDMode()).deviceID).toBe('TemporaryDeviceID');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setDeviceID('').enableTemporaryDeviceIDMode()).deviceID).toBe('TemporaryDeviceID');
    expect(Logger.w).not.toHaveBeenCalled();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setDeviceID('device-1').enableTemporaryDeviceIDMode()).deviceID).toBe('device-1');
    expect(Logger.w).toHaveBeenCalledWith('init configuration, a device ID is set, so the SDK does not start in temporary device ID mode');
});

test('configToJson skips queue sizes and a request drop age that are not whole numbers in range, and keeps the options after them', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    [0, -1, 1.5, NaN, Infinity, 2147483648, '10', true, {}].forEach((value) => {
        Logger.w.mockClear();
        const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setEventQueueSizeToSend(value).setMaxRequestQueueSize(value).disableBackoffMechanism());

        expect(json).not.toHaveProperty('eventQueueSizeThreshold');
        expect(json).not.toHaveProperty('maxRequestQueueSize');
        expect(json.disableBackoffMechanism).toBe(true);
        expect(Logger.w).toHaveBeenCalledTimes(2);
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the event queue size to send should be a whole number from 1 to 2147483647, received [${value}] of type '${typeof value}', skipping it`);
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the max request queue size should be a whole number from 1 to 2147483647, received [${value}] of type '${typeof value}', skipping it`);
    });

    [-1, 1.5, NaN, 2147483648, '10', true].forEach((value) => {
        Logger.w.mockClear();
        const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setRequestDropAgeHours(value).disableBackoffMechanism());

        expect(json).not.toHaveProperty('requestDropAgeHours');
        expect(json.disableBackoffMechanism).toBe(true);
        expect(Logger.w).toHaveBeenCalledTimes(1);
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the request drop age should be a whole number of hours from 0 to 2147483647, received [${value}] of type '${typeof value}', skipping it`);
    });

    Logger.w.mockClear();
    const limits = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setEventQueueSizeToSend(1).setMaxRequestQueueSize(2147483647).setRequestDropAgeHours(0));
    expect(limits).toMatchObject({ eventQueueSizeThreshold: 1, maxRequestQueueSize: 2147483647, requestDropAgeHours: 0 });
    expect(Logger.w).not.toHaveBeenCalled();
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson sends only text metric overrides and skips an override without any', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setMetricOverride({ _carrier: 'Custom carrier', _density: 3, _locale: '', _os: null, '': 'nameless' }));
    expect(json.metricOverride).toEqual({ _carrier: 'Custom carrier' });
    expect(Logger.w).toHaveBeenCalledWith('init configuration, skipping a metric override without a name');
    expect(Logger.w).toHaveBeenCalledWith("init configuration, skipping the metric override [_density], its value should be a non-empty text, received type 'number'");
    expect(Logger.w).toHaveBeenCalledWith("init configuration, skipping the metric override [_locale], its value should be a non-empty text, received type 'string'");
    expect(Logger.w).toHaveBeenCalledWith("init configuration, skipping the metric override [_os], its value should be a non-empty text, received type 'object'");

    [{}, { _density: 3 }, 'carrier', ['_carrier'], 5].forEach((metricOverride) => {
        Logger.w.mockClear();
        expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setMetricOverride(metricOverride))).not.toHaveProperty('metricOverride');
        expect(Logger.w).toHaveBeenCalledWith('init configuration, the metric override should be an object with at least one text value, skipping it');
    });
});

test('configToJson sends the orientation tracking choice only when it is true or false', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setTrackOrientationChanges(true)).trackOrientationChanges).toBe(true);
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setTrackOrientationChanges(false)).trackOrientationChanges).toBe(false);
    expect(Logger.w).not.toHaveBeenCalled();

    ['false', 0, {}].forEach((value) => {
        Logger.w.mockClear();
        expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setTrackOrientationChanges(value))).not.toHaveProperty('trackOrientationChanges');
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the orientation tracking choice should be true or false, received [${value}] of type '${typeof value}', skipping it`);
    });
    expect(Logger.e).not.toHaveBeenCalled();
});

test('configToJson sends user properties with supported values, and does not change the given object', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();
    const userProperties = { org: 'Countly', byear: 1990, premium: true, score: 4.5, tags: ['a', 2, false], skipNull: null, skipUndefined: undefined, skipObject: { nested: true }, skipFunction: () => {} };
    const given = { ...userProperties };

    const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUserProperties(userProperties));

    expect(json.userProperties).toEqual({ organization: 'Countly', byear: '1990', premium: true, score: 4.5, tags: ['a', 2, false] });
    expect(userProperties).toEqual(given);
    ['skipNull', 'skipUndefined', 'skipObject', 'skipFunction'].forEach((key) => {
        expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining(`init configuration, skipping the user property [${key}]`));
    });

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUserProperties({ org: 'Short', organization: 'Countly' })).userProperties).toEqual({ org: 'Short', organization: 'Countly' });

    [{}, { skipNull: null }, 'name', ['name'], 7].forEach((value) => {
        Logger.w.mockClear();
        expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUserProperties(value))).not.toHaveProperty('userProperties');
        expect(Logger.w).toHaveBeenCalledWith('init configuration, the user properties should be an object with at least one supported value, skipping them');
    });
});

test('configToJson sends crash segmentation with text, number and boolean values', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setCustomCrashSegmentation({ build: 'beta', attempt: 2, ratio: 0.5, debug: false, skipNull: null, skipList: ['a'], skipNaN: NaN }));
    expect(json.customCrashSegmentation).toEqual({ build: 'beta', attempt: 2, ratio: 0.5, debug: false });
    ['skipNull', 'skipList', 'skipNaN'].forEach((key) => {
        expect(Logger.w).toHaveBeenCalledWith(expect.stringContaining(`init configuration, skipping the crash segment [${key}]`));
    });

    [{}, { skipNull: null }, 'build', ['build'], 3].forEach((value) => {
        Logger.w.mockClear();
        expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setCustomCrashSegmentation(value))).not.toHaveProperty('customCrashSegmentation');
        expect(Logger.w).toHaveBeenCalledWith('init configuration, the crash segmentation should be an object with at least one text, number or boolean value, skipping it');
    });
});

test('configToJson skips a picture value size limit below 1', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();
    const config = new CountlyConfig('https://server.count.ly', 'app-key');
    config.sdkInternalLimits.setMaxValueSizePicture(-1);

    expect(configToJson(config)).not.toHaveProperty('maxValueSizePicture');
    expect(Logger.w).toHaveBeenCalledWith('configToJson, Provided value for maxValueSizePicture is invalid!');
});

test('configToJson sends the session update timer delay only when one was set', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key'))).not.toHaveProperty('sessionUpdateTimerDelay');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUpdateSessionTimerDelay(null))).not.toHaveProperty('sessionUpdateTimerDelay');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUpdateSessionTimerDelay(undefined))).not.toHaveProperty('sessionUpdateTimerDelay');
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUpdateSessionTimerDelay(1)).sessionUpdateTimerDelay).toBe(1);
    expect(configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUpdateSessionTimerDelay(2147483647)).sessionUpdateTimerDelay).toBe(2147483647);
    expect(Logger.e).not.toHaveBeenCalled();
    expect(Logger.i).toHaveBeenCalledWith('init configuration, Session update timer delay: 1');
});

test('configToJson skips a session update timer delay that is not a whole number of seconds from 1 to 2147483647, and keeps the options after it', () => {
    const { CountlyConfig, Logger, configToJson } = loadUtils();

    [0, -5, 0.5, 1.5, NaN, Infinity, 2147483648, '30', true, {}].forEach((delay) => {
        Logger.w.mockClear();
        const json = configToJson(new CountlyConfig('https://server.count.ly', 'app-key').setUpdateSessionTimerDelay(delay).disableBackoffMechanism());

        expect(json).not.toHaveProperty('sessionUpdateTimerDelay');
        expect(json).not.toHaveProperty('enableRequestCompression');
        expect(json).not.toHaveProperty('disableHealthCheck');
        expect(json).not.toHaveProperty('disableAutoContentTriggers');
        expect(json.disableBackoffMechanism).toBe(true);
        expect(Logger.w).toHaveBeenCalledTimes(1);
        expect(Logger.w).toHaveBeenCalledWith(`init configuration, the session update timer delay should be a whole number of seconds from 1 to 2147483647, received [${delay}] of type '${typeof delay}', skipping it`);
    });
    expect(Logger.e).not.toHaveBeenCalled();
});