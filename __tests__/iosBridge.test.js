const fs = require('fs');
const path = require('path');

const { PUSH_NOTIFICATIONS_AVAILABLE } = require('../CountlyFlavor.js');

const IOS_BRIDGE_FILES = ['CountlyReactNative.m'];
if (PUSH_NOTIFICATIONS_AVAILABLE) {
    IOS_BRIDGE_FILES.push('CountlyRNPushNotifications.m');
}

describe('iOS bridge', () => {
    // The iOS SDK logs "SDK should be started first!" each time hasStarted answers no. The bridge asks before init on
    // purpose, so it has to use hasStarted_, which answers the same without the log.
    it.each(IOS_BRIDGE_FILES)('%s asks if the SDK has started without logging', (file) => {
        const source = fs.readFileSync(path.join(__dirname, '..', 'ios', 'src', file), 'utf8');

        expect(source).toMatch(/\.hasStarted_\b/);
        expect(source).not.toMatch(/\.hasStarted\b/);
    });
});
