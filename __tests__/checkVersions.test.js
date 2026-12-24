const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = '.github/scripts/check_versions.py';

/**
 * Runs check_versions.py in a package of version 1.2.3 in which only the changelog heading can disagree.
 * @param {string} name the package name
 * @param {string} heading the first version heading of the changelog
 * @returns {{status: number, stdout: string}} the exit code and the output of the script
 */
function checkVersions(name, heading) {
    const files = {
        [SCRIPT]: fs.readFileSync(path.join(__dirname, '..', SCRIPT)),
        'package.json': JSON.stringify({ name, version: '1.2.3' }),
        'package-lock.json': JSON.stringify({ version: '1.2.3', packages: { '': { version: '1.2.3' } } }),
        'CountlyReactNative.podspec': "s.version = '1.2.3'",
        'android/build.gradle': "implementation 'ly.count.android:sdk:4.5.6'",
        'android/src/main/java/ly/count/android/sdk/react/CountlyReactNativeImpl.java': 'COUNTLY_RN_SDK_VERSION_STRING = "1.2.3";',
        'ios/src/CountlyReactNative.m': 'kCountlyReactNativeSDKVersion = @"1.2.3";',
        'ios/src/CountlyCommon.m': 'kCountlySDKVersion = @"7.8.9";',
        'ios/src/Countly.podspec': "s.version = '7.8.9'",
        'ios/src/Countly-PL.podspec': "s.version = '7.8.9'",
        'CHANGELOG.md': `## ${heading}\n* Updated the underlying Android SDK version to 4.5.6\n* Updated the underlying iOS SDK version to 7.8.9\n`,
    };
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'countly-versions-'));
    try {
        Object.entries(files).forEach(([file, content]) => {
            fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
            fs.writeFileSync(path.join(root, file), content);
        });
        return spawnSync('python3', [path.join(root, SCRIPT)], { encoding: 'utf8' });
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
}

describe('check_versions.py', () => {
    it.each(['1.2.3-np', 'XX.XX.XX-np'])('accepts the changelog heading %s only in the no-push package', (heading) => {
        expect(checkVersions('countly-sdk-react-native-bridge-np', heading).status).toBe(0);

        const { status, stdout } = checkVersions('countly-sdk-react-native-bridge', heading);
        expect(status).toBe(1);
        expect(stdout).toContain(`CHANGELOG.md first heading is ${heading}, but package.json says 1.2.3`);
    });
});
