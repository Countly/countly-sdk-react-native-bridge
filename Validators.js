import * as L from "./Logger.js";
import { PUSH_NOTIFICATIONS_AVAILABLE } from "./CountlyFlavor.js";

const INT32_MIN = -(2 ** 31);
const INT32_MAX = 2 ** 31 - 1;

/**
 * Checks that push notification calls are part of this package. The no-push package ignores them with a warning.
 *
 * @param {String} functionName : name of the called function, for the log
 * @returns {String | null} the reason the call is ignored, or null when push notifications are available
 */
function validatePushAvailable(functionName) {
    if (PUSH_NOTIFICATIONS_AVAILABLE) {
        return null;
    }
    const message = "push notifications are not part of the no-push package, use 'countly-sdk-react-native-bridge' for push notifications";
    L.w(`${functionName}, ${message}`);
    return message;
}

/**
 * Validate user data value, it should be 'number' or 'string' that is parseable to 'number'
 * It will return message if any issue found related to data validation else return null.
 * @param {String} stringValue : value of data to validate
 * @param {String} stringName : name of that value string
 * @param {String} functionName : name of function from where value is validating.
 * @returns
 */
function validateUserDataType(stringValue, stringName, functionName) {
    L.d(`validateUserDataType, Validating user data type: [${stringValue}], name: [${stringName}], function: [${functionName}]`);
    let message = null;
    if (typeof stringValue === "number") {
        return null;
    }
    if (typeof stringValue === "string") {
        L.d(`${functionName} unsupported data type '${typeof stringValue}', its data type should be 'number'`);
        return null;
    }

    message = `skipping value for '${stringName.toString()}', due to unsupported data type '${typeof stringValue}', its data type should be 'number'`;
    L.e(`${functionName}, ${message}`);
    return message;
}

/**
 * Validate user data value, it should not be null or undefined
 * It will return message if any issue found related to data validation else return null.
 * @param {String} stringValue : value of data to validate
 * @param {String} stringName : name of that value string
 * @param {String} functionName : name of function from where value is validating.
 * @returns
 */
function validateValidUserData(stringValue, stringName, functionName) {
    L.d(`validateValidUserData, Validating valid user data: [${stringValue}], name: [${stringName}], function: [${functionName}]`);
    if (stringValue || stringValue == "") {
        return null;
    }

    const message = `${stringName} should not be null or undefined`;
    L.e(`${functionName}, ${message}`);
    return message;
}

/**
 * Validate user data value, it should be parseable to 'number'
 * It will return message if any issue found related to data validation else return null.
 * @param {String} stringValue : value of data to validate
 * @param {String} stringName : name of that value string
 * @param {String} functionName : name of function from where value is validating.
 * @returns
 */
function validateParseInt(stringValue, stringName, functionName) {
    L.d(`validateParseInt, Validating parse int: [${stringValue}], name: [${stringName}], function: [${functionName}]`);
    const intValue = parseInt(stringValue, 10); // explicitly converting to base 10, Codacy issue
    if (!isNaN(intValue)) {
        return null;
    }

    const message = `skipping value for '${stringName.toString()}', due to unsupported data type '${typeof stringValue}', its data type should be 'number' or parseable to 'integer'`;
    L.e(`${functionName}, ${message}`);
    return message;
}

/**
 * Validate string, it should not be empty, null or undefined
 * It will return message if any issue found related to string validation else return null.
 * @param {String} stringValue : value of string to validate
 * @param {String} stringName : name of that value string
 * @param {String} functionName : name of function from where value is validating.
 * @returns
 */
function validateString(stringValue, stringName, functionName) {
    L.d(`validateString, Validating string: [${stringValue}], name: [${stringName}], function: [${functionName}]`);
    let message = null;
    if (!stringValue) {
        message = `${stringName} should not be null, undefined or empty`;
    } else if (typeof stringValue !== "string") {
        message = `skipping value for '${stringName.toString()}', due to unsupported data type '${typeof stringValue}', its data type should be 'string'`;
    }
    if (message) {
        L.d(`${functionName}, ${message}`);
    }
    return message;
}

/**
 * Validate user data value, it should be 'number' or 'string' that is parseable to 'number'
 * and it should not be null or undefined
 * It will return message if any issue found related to data validation else return null.
 * @param {String} stringValue : value of data to validate
 * @param {String} stringName : name of that value string
 * @param {String} functionName : name of function from where value is validating.
 * @returns
 */
function validateUserDataValue(stringValue, stringName, functionName) {
    L.d(`validateUserDataValue, Validating user data value: [${stringValue}], name: [${stringName}], function: [${functionName}]`);
    // validating that value should not be null or undefined
    let message = validateValidUserData(stringValue, stringName, functionName);
    if (message) {
        return message;
    }

    // validating that value should be 'number' or 'string'
    message = validateUserDataType(stringValue, stringName, functionName);
    if (message) {
        return message;
    }

    // validating that value should be parceable to int.
    return validateParseInt(stringValue, stringName, functionName);
}

/**
 * Validate a value for a user profile number operation (increment, multiply, max, min).
 * It should be a whole number, or a text holding one, in the 32-bit integer range, because the native SDKs apply these operations as 32-bit integers.
 * Decimals are refused instead of being cut, so 2.5 is never sent as 2 and 0.5 never as 0.
 * It will return message if any issue found related to data validation else return null.
 * @param {number | String} value : value of data to validate
 * @param {String} valueName : name of that value
 * @param {String} functionName : name of function from where value is validating.
 * @returns {String | null} error message or null
 */
function validateUserDataInteger(value, valueName, functionName) {
    let message = validateValidUserData(value, valueName, functionName);
    if (message) {
        return message;
    }

    message = validateUserDataType(value, valueName, functionName);
    if (message) {
        return message;
    }

    const numberValue = typeof value === "string" && /^\s*-?\d+\s*$/.test(value) ? Number(value) : value;
    if (typeof numberValue !== "number" || !Number.isInteger(numberValue) || numberValue < INT32_MIN || numberValue > INT32_MAX) {
        message = `${valueName} should be a whole number between ${INT32_MIN} and ${INT32_MAX}, received [${value}]`;
        L.e(`${functionName}, ${message}`);
        return message;
    }
    return null;
}

/**
 * Normalize consent feature names: a single name becomes a list, and entries that are not non-empty texts are dropped.
 * @param {String | String[]} features : a feature name or a list of feature names
 * @returns {String[] | null} the list of feature names, or null when the input is neither a name nor a list
 */
function normalizeFeatureNames(features) {
    if (typeof features === "string") {
        features = [features];
    }
    if (!Array.isArray(features)) {
        return null;
    }
    return features.filter((feature) => typeof feature === "string" && feature.length > 0);
}

/**
 * Tells whether a value is a whole number from min to the largest 32-bit integer, the range the native SDKs take.
 * @param {any} value : value to check
 * @param {Number} min : smallest accepted value
 * @returns {Boolean} true for a whole number in the range
 */
function isWholeNumberInRange(value, min) {
    return Number.isInteger(value) && value >= min && value <= INT32_MAX;
}

/**
 * Tells whether a value holds key/value pairs: an object that is not null and not a list.
 * @param {any} value : value to check
 * @returns {Boolean} true for an object of key/value pairs
 */
function isKeyValueObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Tells whether a value is a text, a number that JSON can carry, or a boolean.
 * @param {any} value : value to check
 * @returns {Boolean} true for a text, a finite number or a boolean
 */
function isTextNumberOrBoolean(value) {
    return typeof value === "string" || (typeof value === "number" && Number.isFinite(value)) || typeof value === "boolean";
}

/**
 * Keeps the metric overrides that have a name and a non-empty text value.
 * @param {Object} metricOverride : metric names and their values
 * @param {Function} warn : called with a message for every override that is skipped
 * @returns {Object | null} a copy with the usable overrides, or null when the input is not an object or holds none
 */
function toMetricOverride(metricOverride, warn) {
    if (!isKeyValueObject(metricOverride)) {
        return null;
    }
    const overrides = {};
    for (const key in metricOverride) {
        const value = metricOverride[key];
        if (key.length === 0) {
            warn("skipping a metric override without a name");
        } else if (typeof value === "string" && value.length > 0) {
            overrides[key] = value;
        } else {
            warn(`skipping the metric override [${key}], its value should be a non-empty text, received type '${typeof value}'`);
        }
    }
    return Object.keys(overrides).length > 0 ? overrides : null;
}

/**
 * Prepares the user properties given at init for the native SDKs, without changing the given object.
 * Values that are not a text, a number, a boolean or a list of those are skipped.
 * As Countly.userDataBulk.setUserProperties does, "org" is sent as "organization" when that is not set, and a number "byear" as text.
 * @param {Object} userProperties : user property names and their values
 * @param {Function} warn : called with a message for every property that is skipped
 * @returns {Object | null} a copy with the usable user properties, or null when the input is not an object or holds none
 */
function toUserProperties(userProperties, warn) {
    if (!isKeyValueObject(userProperties)) {
        return null;
    }
    const properties = {};
    for (const key in userProperties) {
        const value = userProperties[key];
        if (isTextNumberOrBoolean(value) || (Array.isArray(value) && value.every(isTextNumberOrBoolean))) {
            properties[key] = value;
        } else {
            warn(`skipping the user property [${key}], its value should be a text, a number, a boolean or a list of those, received type '${typeof value}'`);
        }
    }
    if (properties.org && !properties.organization) {
        properties.organization = properties.org;
        delete properties.org;
    }
    if (typeof properties.byear === "number") {
        properties.byear = properties.byear.toString();
    }
    return Object.keys(properties).length > 0 ? properties : null;
}

/**
 * Keeps the crash segments that have a text, number or boolean value.
 * @param {Object} crashSegmentation : segment names and their values
 * @param {Function} warn : called with a message for every segment that is skipped
 * @returns {Object | null} a copy with the usable segments, or null when the input is not an object or holds none
 */
function toCrashSegmentation(crashSegmentation, warn) {
    if (!isKeyValueObject(crashSegmentation)) {
        return null;
    }
    const segmentation = {};
    for (const key in crashSegmentation) {
        const value = crashSegmentation[key];
        if (isTextNumberOrBoolean(value)) {
            segmentation[key] = value;
        } else {
            warn(`skipping the crash segment [${key}], its value should be a text, a number or a boolean, received type '${typeof value}'`);
        }
    }
    return Object.keys(segmentation).length > 0 ? segmentation : null;
}

/**
 * Validates event parameters.
 * It will log a message if any issue is found and return false.
 * If the parameters are valid, it will return true.
 * 
 * @param {string} functionName - name of function that called this method for logging
 * @param {string} eventName - provided event name
 * @param {Segmentation} segmentation - provided segmentation
 * @param {number} eventCount - provided event count
 * @param {number} eventSum - provided event sum
 * @returns {boolean} true if parameters are valid, false otherwise
 */
function areEventParametersValid(functionName, eventName, segmentation, eventCount, eventSum) {
    if (!eventName || typeof eventName !== "string" || eventName.length === 0) {
        L.w(`${functionName}, provided eventName: [${eventName}]. It must be a valid string!`);
        return false;
    }
    if (segmentation && typeof segmentation !== "object") {
        L.w(`${functionName}, provided segmentation: [${segmentation}]. It must be an object!`);
        return false;
    }

    if (eventCount && (typeof eventCount !== "number" || eventCount < 0)) {
        L.w(`${functionName}, provided eventCount: [${eventCount}]. It must be a positive number!`);
        return false;
    }

    if (eventSum && typeof eventSum !== "number") {
        L.w(`${functionName}, provided eventSum: [${eventSum}]. It must be a number!`);
        return false;
    }

    return true;
}

export { validateUserDataValue as UserDataValue, validateUserDataInteger as UserDataInteger, validateString as String, validateParseInt as ParseInt, validateValidUserData as ValidUserData, validateUserDataType as UserDataType, validatePushAvailable as PushAvailable, areEventParametersValid, normalizeFeatureNames, isWholeNumberInRange, toMetricOverride, toUserProperties, toCrashSegmentation, INT32_MAX };
