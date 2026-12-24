jest.mock('../Logger.js', () => ({
    i: jest.fn(),
    d: jest.fn(),
    e: jest.fn(),
    w: jest.fn(),
    v: jest.fn(),
}));

const Logger = require('../Logger.js');
const CountlyConfig = require('../CountlyConfig.js').default;
const SessionReplay = require('../SessionReplay.js').default;
const { configToJson } = require('../Utils.js');

function createSessionReplay(isInitialized, recordingID = 'recording-1') {
    const native = {
        startSessionReplay: jest.fn(),
        stopSessionReplay: jest.fn(),
        sendSessionReplayRecording: jest.fn().mockResolvedValue(recordingID),
    };
    return { native, sessionReplay: new SessionReplay({ isInitialized, CountlyReactNative: native }) };
}

afterEach(() => {
    jest.clearAllMocks();
});

test('calls before init reach no native method', async () => {
    const { native, sessionReplay } = createSessionReplay(false);

    sessionReplay.start();
    sessionReplay.stop();
    expect(await sessionReplay.sendRecording('payment_declined')).toBeNull();

    expect(native.startSessionReplay).not.toHaveBeenCalled();
    expect(native.stopSessionReplay).not.toHaveBeenCalled();
    expect(native.sendSessionReplayRecording).not.toHaveBeenCalled();
    expect(Logger.e).toHaveBeenCalledTimes(3);
});

test('start, stop and sendRecording call the native module', async () => {
    const { native, sessionReplay } = createSessionReplay(true);

    sessionReplay.stop();
    sessionReplay.start();
    expect(native.stopSessionReplay).toHaveBeenCalledTimes(1);
    expect(native.startSessionReplay).toHaveBeenCalledTimes(1);

    expect(await sessionReplay.sendRecording('payment_declined')).toBe('recording-1');
    expect(native.sendSessionReplayRecording).toHaveBeenCalledWith('payment_declined');
});

test('sendRecording takes no reason, drops one that is no text, and resolves null when nothing is recorded', async () => {
    const { native, sessionReplay } = createSessionReplay(true, null);

    expect(await sessionReplay.sendRecording()).toBeNull();
    expect(Logger.w).not.toHaveBeenCalled();
    await sessionReplay.sendRecording(42);
    expect(Logger.w).toHaveBeenCalledTimes(1);
    expect(native.sendSessionReplayRecording.mock.calls).toEqual([[''], ['']]);
});

test('the config carries session replay only when it is enabled', () => {
    const config = new CountlyConfig('https://server.count.ly', 'app-key');
    expect(configToJson(config).sessionReplay).toBeUndefined();

    config.sessionReplay.enableTextMasking();
    expect(configToJson(config).sessionReplay).toBeUndefined();
    expect(Logger.w).toHaveBeenCalledTimes(1);

    config.sessionReplay.enable();
    expect(configToJson(config).sessionReplay).toEqual({ textMasking: true });

    const defaults = new CountlyConfig('https://server.count.ly', 'app-key');
    defaults.sessionReplay.enable();
    expect(configToJson(defaults).sessionReplay).toEqual({ textMasking: false });
});

describe('SessionReplayMask and SessionReplayBlock', () => {
    function loadViews(platform, hasNativeViews) {
        jest.resetModules();
        jest.doMock('react-native', () => ({
            Platform: { OS: platform },
            UIManager: { hasViewManagerConfig: jest.fn(() => hasNativeViews) },
            View: 'View',
            requireNativeComponent: jest.fn((name) => name),
        }), { virtual: true });
        return require('../SessionReplayViews.js');
    }

    test('are the native views in an app that includes Session Replay', () => {
        expect(loadViews('ios', true)).toMatchObject({ SessionReplayMask: 'CountlySessionReplayMask', SessionReplayBlock: 'CountlySessionReplayBlock' });
    });

    test('are the native views in every Android app, whatever React Native says of them', () => {
        expect(loadViews('android', false)).toMatchObject({ SessionReplayMask: 'CountlySessionReplayMask', SessionReplayBlock: 'CountlySessionReplayBlock' });
    });

    test('are plain views in an iOS app without Session Replay', () => {
        expect(loadViews('ios', false)).toMatchObject({ SessionReplayMask: 'View', SessionReplayBlock: 'View' });
    });
});
