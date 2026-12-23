const path = require('path');
const ts = require('typescript');
const { name: PACKAGE } = require('../package.json');

const TYPINGS = path.join(__dirname, '..', 'Countly.d.ts');
const APP_FILE = path.join(__dirname, 'typings-app.ts');

/**
 * Compiles app code against Countly.d.ts in strict mode and returns the compiler errors.
 * @param {string} source TypeScript an app writes
 * @returns {string[]} the error messages, empty when it compiles
 */
function compileAgainstTypings(source) {
    const options = { strict: true, noEmit: true, skipDefaultLibCheck: true, types: [], lib: ['lib.es2020.d.ts'] };
    const host = ts.createCompilerHost(options);
    const readFile = host.readFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    host.readFile = (file) => (path.resolve(file) === APP_FILE ? source : readFile(file));
    host.fileExists = (file) => path.resolve(file) === APP_FILE || fileExists(file);
    const program = ts.createProgram([TYPINGS, APP_FILE], options, host);
    return ts.getPreEmitDiagnostics(program).map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
}

test('giveConsent, removeConsent and CountlyConfig.giveConsent take a readonly list or a single name', () => {
    const errors = compileAgainstTypings(`
        import Countly from "${PACKAGE}";
        import CountlyConfig from "${PACKAGE}/CountlyConfig";

        const names: readonly string[] = [Countly.CountlyFeatureNames.events, Countly.CountlyFeatureNames.views];
        const message: string | void = Countly.giveConsent(names);
        void message;
        Countly.removeConsent(names);
        Countly.giveConsent(Countly.CountlyFeatureNames.crashes);
        Countly.removeConsent(Countly.CountlyFeatureNames.crashes);
        new CountlyConfig("https://example.invalid", "app-key").giveConsent(names);
    `);

    expect(errors).toEqual([]);
});

test('giveConsent and removeConsent still refuse a value that is not a name or a list of names', () => {
    const errors = compileAgainstTypings(`
        import Countly from "${PACKAGE}";

        Countly.giveConsent(5);
        Countly.removeConsent([5]);
    `);

    expect(errors).toHaveLength(2);
});
