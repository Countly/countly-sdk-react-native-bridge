import Countly from "countly-sdk-react-native-bridge";
import CountlyConfig from "countly-sdk-react-native-bridge/CountlyConfig";
import { PUSH_NOTIFICATIONS_AVAILABLE } from "countly-sdk-react-native-bridge/CountlyFlavor";
import { NativeModules, Platform } from "react-native";

import { COUNTLY_APP_KEY, COUNTLY_SERVER_URL, createCountlyConfig } from "../Configuration";
import {
    assertCondition,
    enableRequestCapture,
    findLastCapturedRequest,
    getStableEventQueue,
    getStableCapturedRequests,
    getStableRequestQueue,
    haltBridgeForScenario,
    parseCapturedRequest,
    parseQueryEntry,
    safeParseJson,
    takeAppendedEntries,
    waitForCapturedRequest,
    waitForEventGrowth,
    waitForRequestGrowth,
} from "./helpers";

interface IntegrationScenarioResult {
    details: string[];
    summary: string;
}

interface IntegrationScenario {
    description: string;
    id: string;
    run: () => Promise<IntegrationScenarioResult>;
    title: string;
}

interface ParsedQueueRequest {
    entry: string;
    params: Record<string, string>;
}

function queuesMatch(left: string[], right: string[]) {
    return left.length === right.length && left.every((entry, index) => entry === right[index]);
}

function extractEventName(eventPayload: Record<string, any> | null, rawPayload: string) {
    if (!eventPayload) {
        return rawPayload.includes("purchase") ? "purchase" : null;
    }

    return eventPayload.key || eventPayload.eventKey || eventPayload.name || null;
}

function payloadContainsString(value: unknown, expected: string): boolean {
    if (typeof value === "string") {
        return value === expected;
    }

    if (Array.isArray(value)) {
        return value.some((entry) => payloadContainsString(entry, expected));
    }

    if (value && typeof value === "object") {
        return Object.values(value).some((entry) => payloadContainsString(entry, expected));
    }

    return false;
}

function parseQueueRequests(entries: string[]) {
    return entries.map((entry) => ({ entry, params: parseQueryEntry(entry) }));
}

function createStableEventQueueConfig() {
    return createCountlyConfig().disableSDKBehaviorSettingsUpdates();
}

const MANUAL_SESSION_TEST_SERVER_URL = "https://127.0.0.1:1";
const OFFLINE_QUEUE_SERVER_URL = "https://127.0.0.1:1";
const MANUAL_SESSION_UPDATE_DELAY_MS = 1200;

function createManualSessionRequestOrderConfig() {
    return createCountlyConfig()
        .setServerURL(MANUAL_SESSION_TEST_SERVER_URL)
        .setRequestTimeoutDuration(1)
        .disableSDKBehaviorSettingsUpdates();
}

function sleep(timeoutMs: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
}

function isIOSEventQueueFallbackEnabled() {
    return Platform.OS === "ios";
}

function prepareIOSEventQueueRequestFallback() {
    if (isIOSEventQueueFallbackEnabled()) {
        Countly.setEventSendThreshold(1);
    }
}

function findLastEventPayload(entries: string[], eventName: string) {
    const request = findLastRequestWithEventName(entries, eventName);
    const eventPayload = getRequestEvents(request)
        .reverse()
        .find((candidate) => extractEventName(candidate, JSON.stringify(candidate)) === eventName) || null;

    return {
        eventPayload,
        request,
    };
}

function isManualSessionRequest(params: Record<string, string>) {
    if (params.begin_session === "1" || params.end_session === "1") {
        return true;
    }

    return isSessionUpdateRequest(params);
}

/**
 * Tells whether the request parameters are a session update: a session duration in a request that neither begins nor ends a session.
 */
function isSessionUpdateRequest(params: Record<string, string>) {
    return params.session_duration !== undefined && !params.begin_session && !params.end_session;
}

function findLastRequestWithField(entries: string[], fieldName: string) {
    const parsedEntries = parseQueueRequests(entries);

    for (let index = parsedEntries.length - 1; index >= 0; index -= 1) {
        if (parsedEntries[index].params[fieldName]) {
            return parsedEntries[index];
        }
    }

    return null;
}

function getRequestEvents(entry: ParsedQueueRequest | null) {
    const eventsPayload = safeParseJson(entry?.params.events || "");

    if (!Array.isArray(eventsPayload)) {
        return [];
    }

    return eventsPayload.filter((eventPayload) => eventPayload && typeof eventPayload === "object");
}

function getCustomUserDetails(entry: ParsedQueueRequest | null) {
    const userDetailsPayload = safeParseJson(entry?.params.user_details || "");

    if (!userDetailsPayload || typeof userDetailsPayload !== "object") {
        return null;
    }

    const customUserDetails = userDetailsPayload.custom;
    if (!customUserDetails || typeof customUserDetails !== "object") {
        return null;
    }

    return customUserDetails as Record<string, any>;
}

function findLastRequestWithEventName(entries: string[], eventName: string) {
    const parsedEntries = parseQueueRequests(entries);

    for (let index = parsedEntries.length - 1; index >= 0; index -= 1) {
        const requestEvents = getRequestEvents(parsedEntries[index]);
        if (requestEvents.some((eventPayload) => extractEventName(eventPayload, JSON.stringify(eventPayload)) === eventName)) {
            return parsedEntries[index];
        }
    }

    return null;
}

function findLastRequestWithCustomUserProperty(entries: string[], propertyName: string) {
    const parsedEntries = parseQueueRequests(entries);

    for (let index = parsedEntries.length - 1; index >= 0; index -= 1) {
        const customUserDetails = getCustomUserDetails(parsedEntries[index]);
        if (customUserDetails && Object.prototype.hasOwnProperty.call(customUserDetails, propertyName)) {
            return parsedEntries[index];
        }
    }

    return null;
}

function createManualSessionScenario() {
    return {
        id: "manual-session-order",
        title: "Manual Session Request Order",
        description: "Validates that begin, update, and end session calls appear in the expected native request order.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createManualSessionRequestOrderConfig());

            const baselineRequestQueue = await getStableRequestQueue();

            Countly.sessions.beginSession();
            await sleep(MANUAL_SESSION_UPDATE_DELAY_MS);
            Countly.sessions.updateSession();
            Countly.sessions.endSession();

            const finalRequestQueue = await waitForRequestGrowth(baselineRequestQueue, 3);
            const appendedRequests = takeAppendedEntries(baselineRequestQueue, finalRequestQueue);
            const sessionRequests = parseQueueRequests(appendedRequests).filter((request) => isManualSessionRequest(request.params));
            const sessionRequestEntries = sessionRequests.map((request) => request.entry);

            assertCondition(
                sessionRequests.length === 3,
                `Expected 3 queued session requests, received ${sessionRequests.length}. Session entries: ${sessionRequestEntries.join(" | ")}. Appended queue entries: ${appendedRequests.join(" | ")}. Full queue: ${finalRequestQueue.join(" | ")}`
            );
            assertCondition(sessionRequests[0].params.begin_session === "1", "First queued session request is not a begin_session request.");
            assertCondition(isSessionUpdateRequest(sessionRequests[1].params), "Second queued session request should be a session update request.");
            assertCondition(sessionRequests[2].params.end_session === "1", "Third queued session request is not an end_session request.");

            return {
                summary: "Observed the expected begin, update, and end session request order.",
                details: [
                    `Manual session queue growth: ${appendedRequests.length}`,
                    `Request queue size after session calls: ${finalRequestQueue.length}`,
                    `Begin request: ${sessionRequestEntries[0]}`,
                    `Update request: ${sessionRequestEntries[1]}`,
                    `End request: ${sessionRequestEntries[2]}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createViewScenario() {
    return {
        id: "view-request",
        title: "View Event Queue Payload",
        description: "Checks that a recorded view produces a native payload containing the requested view name.",
        async run() {
            await haltBridgeForScenario();

            prepareIOSEventQueueRequestFallback();
            await Countly.initWithConfig(createStableEventQueueConfig());
            if (!isIOSEventQueueFallbackEnabled()) {
                const baselineQueue = await getStableEventQueue();

                await Countly.views.startAutoStoppedView("Integration Test View", { source: "testing" });

                const finalQueue = await waitForEventGrowth(baselineQueue, 1);
                const appendedEvents = takeAppendedEntries(baselineQueue, finalQueue);
                const lastEvent = appendedEvents[appendedEvents.length - 1] || "";
                const parsedEvent = safeParseJson(lastEvent);
                const containsViewName = payloadContainsString(parsedEvent, "Integration Test View") || lastEvent.includes("Integration Test View");
                const containsSourceValue = payloadContainsString(parsedEvent, "testing") || lastEvent.includes("testing");

                assertCondition(appendedEvents.length >= 1, "Recording a view did not append an event to the native event queue.");
                assertCondition(containsViewName, `Expected a queued view event containing 'Integration Test View', received '${lastEvent}'.`);
                assertCondition(containsSourceValue, `Expected a queued view event containing source 'testing', received '${lastEvent}'.`);

                return {
                    summary: "Recorded view event contains the expected view name and segmentation.",
                    details: [
                        `Appended events: ${appendedEvents.length}`,
                        `Last view event: ${lastEvent}`,
                    ],
                };
            }

            const baselineRequestQueue = await getStableRequestQueue();
            await Countly.views.startAutoStoppedView("Integration Test View", { source: "testing" });

            const finalRequestQueue = await waitForRequestGrowth(baselineRequestQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineRequestQueue, finalRequestQueue);
            const { eventPayload, request } = findLastEventPayload(appendedRequests, "[CLY]_view");
            const segmentation = eventPayload?.segmentation || eventPayload?.seg || {};

            assertCondition(request !== null, "Recording a view did not flush a view event into the native request queue on iOS.");
            assertCondition(segmentation.name === "Integration Test View", `Expected flushed view event name 'Integration Test View', received '${segmentation.name || ""}'.`);
            assertCondition(segmentation.source === "testing", `Expected flushed view event segmentation source 'testing', received '${segmentation.source || ""}'.`);

            return {
                summary: "Recorded view event was flushed into a native request with the expected payload.",
                details: [
                    `Appended requests after flush: ${appendedRequests.length}`,
                    `View request: ${request?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createEventScenario() {
    return {
        id: "event-queue-payload",
        title: "Event Queue Payload",
        description: "Records an RN event and checks the native payload for the event name and segmentation values.",
        async run() {
            await haltBridgeForScenario();

            prepareIOSEventQueueRequestFallback();
            await Countly.initWithConfig(createStableEventQueueConfig());
            if (!isIOSEventQueueFallbackEnabled()) {
                const baselineQueue = await getStableEventQueue();

                Countly.events.recordEvent("purchase", { sku: "sku-1", qty: 2 }, 4, 19.99);

                const finalQueue = await waitForEventGrowth(baselineQueue, 1);
                const appendedEvents = takeAppendedEntries(baselineQueue, finalQueue);
                const lastEvent = appendedEvents[appendedEvents.length - 1] || "";
                const parsedEvent = safeParseJson(lastEvent);
                const eventName = extractEventName(parsedEvent, lastEvent);
                const segmentation = parsedEvent?.segmentation || parsedEvent?.seg || {};
                const eventCount = parsedEvent?.count ?? parsedEvent?.c;
                const eventSum = parsedEvent?.sum ?? parsedEvent?.s;

                assertCondition(appendedEvents.length >= 1, "Recording an event did not append an item to the native event queue.");
                assertCondition(eventName === "purchase", `Expected event name 'purchase', received '${eventName || ""}'.`);
                assertCondition(segmentation.sku === "sku-1", "Expected recorded event segmentation to include sku=sku-1.");
                assertCondition(Number(segmentation.qty) === 2, `Expected recorded event segmentation to include qty=2, received '${segmentation.qty || ""}'.`);
                assertCondition(Number(eventCount) === 4, `Expected event count 4, received '${eventCount || ""}'.`);
                assertCondition(Number(eventSum) === 19.99, `Expected event sum 19.99, received '${eventSum || ""}'.`);

                return {
                    summary: "Recorded event payload matches the expected queue entry.",
                    details: [
                        `Appended events: ${appendedEvents.length}`,
                        `Last event payload: ${lastEvent}`,
                    ],
                };
            }

            const baselineRequestQueue = await getStableRequestQueue();
            Countly.events.recordEvent("purchase", { sku: "sku-1", qty: 2 }, 4, 19.99);

            const finalRequestQueue = await waitForRequestGrowth(baselineRequestQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineRequestQueue, finalRequestQueue);
            const { eventPayload, request } = findLastEventPayload(appendedRequests, "purchase");
            const segmentation = eventPayload?.segmentation || eventPayload?.seg || {};
            const eventCount = eventPayload?.count ?? eventPayload?.c;
            const eventSum = eventPayload?.sum ?? eventPayload?.s;

            assertCondition(request !== null, "Recording an event did not flush a matching event into the native request queue on iOS.");
            assertCondition(segmentation.sku === "sku-1", "Expected recorded event segmentation to include sku=sku-1.");
            assertCondition(Number(segmentation.qty) === 2, `Expected recorded event segmentation to include qty=2, received '${segmentation.qty || ""}'.`);
            assertCondition(Number(eventCount) === 4, `Expected event count 4, received '${eventCount || ""}'.`);
            assertCondition(Number(eventSum) === 19.99, `Expected event sum 19.99, received '${eventSum || ""}'.`);

            return {
                summary: "Recorded event payload matches the expected native request payload.",
                details: [
                    `Appended requests after flush: ${appendedRequests.length}`,
                    `Event request: ${request?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createEventFlushBeforeCachedUserPropertyScenario() {
    return {
        id: "event-flush-before-cached-user-property",
        title: "Event Flush Before Cached User Property",
        description: "Checks that an event can flush into the request queue without forcing a cached user property into either native queue.",
        async run() {
            await haltBridgeForScenario();

            prepareIOSEventQueueRequestFallback();
            await Countly.initWithConfig(createStableEventQueueConfig());
            const baselineRequestQueue = await getStableRequestQueue();
            const baselineEventQueue = await getStableEventQueue();

            Countly.events.recordEvent("queued-before-user-property", { source: "integration-testing" });

            let queuedEvent = "";
            let flushedEventRequest = null;
            if (!isIOSEventQueueFallbackEnabled()) {
                const eventQueueWithQueuedEvent = await waitForEventGrowth(baselineEventQueue, 1);
                const queuedEvents = takeAppendedEntries(baselineEventQueue, eventQueueWithQueuedEvent);
                queuedEvent = queuedEvents[queuedEvents.length - 1] || "";

                assertCondition(queuedEvents.length >= 1, "Expected the event queue to grow before setting a user property, but no event was queued.");
            } else {
                const requestQueueWithFlushedEvent = await waitForRequestGrowth(baselineRequestQueue, 1);
                const appendedRequestsBeforeProperty = takeAppendedEntries(baselineRequestQueue, requestQueueWithFlushedEvent);
                const eventQueueAfterFlush = await getStableEventQueue();
                flushedEventRequest = findLastRequestWithEventName(appendedRequestsBeforeProperty, "queued-before-user-property");
                queuedEvent = flushedEventRequest?.entry || "";

                assertCondition(flushedEventRequest !== null, "Expected the queued event to flush into the request queue on iOS, but no matching request was appended.");
                assertCondition(
                    queuesMatch(eventQueueAfterFlush, baselineEventQueue),
                    `Expected the iOS event queue to stay at baseline after the event flushed immediately, but it changed from ${baselineEventQueue.length} item(s) to ${eventQueueAfterFlush.length}.`,
                );

                await Countly.userData.setProperty("cached_after_event", "cached-value");

                const requestQueueAfterProperty = await getStableRequestQueue();
                const eventQueueAfterProperty = await getStableEventQueue();
                const propertyRequests = takeAppendedEntries(requestQueueWithFlushedEvent, requestQueueAfterProperty);
                const cachedUserPropertyRequest = findLastRequestWithCustomUserProperty(propertyRequests, "cached_after_event");

                assertCondition(
                    queuesMatch(requestQueueAfterProperty, requestQueueWithFlushedEvent),
                    `Expected caching a user property to leave the iOS request queue unchanged after the event flush, but it grew by ${requestQueueAfterProperty.length - requestQueueWithFlushedEvent.length} item(s).`,
                );
                assertCondition(
                    queuesMatch(eventQueueAfterProperty, eventQueueAfterFlush),
                    `Expected caching a user property to leave the iOS event queue unchanged after the event flush, but it changed from ${eventQueueAfterFlush.length} item(s) to ${eventQueueAfterProperty.length}.`,
                );
                assertCondition(cachedUserPropertyRequest === null, "Expected the user property to stay cached and out of both native queues after the event flushed, but a user_details request was appended.");

                return {
                    summary: "The queued event flushed into a native request while the later user property stayed cached.",
                    details: [
                        `Flushed event request: ${flushedEventRequest?.entry || ""}`,
                        `Request queue size after property call: ${requestQueueAfterProperty.length}`,
                    ],
                };
            }

            await Countly.userData.setProperty("cached_after_event", "cached-value");

            await waitForRequestGrowth(baselineRequestQueue, 1);
            const finalRequestQueue = await getStableRequestQueue();
            const finalEventQueue = await getStableEventQueue();
            const appendedRequests = takeAppendedEntries(baselineRequestQueue, finalRequestQueue);
            flushedEventRequest = findLastRequestWithEventName(appendedRequests, "queued-before-user-property");
            const cachedUserPropertyRequest = findLastRequestWithCustomUserProperty(appendedRequests, "cached_after_event");

            assertCondition(flushedEventRequest !== null, "Expected setting a user property to flush the queued event into the request queue, but no request contained the queued event.");
            assertCondition(queuesMatch(finalEventQueue, baselineEventQueue), `Expected the event queue to return to baseline after flushing the queued event, but it changed from ${baselineEventQueue.length} item(s) to ${finalEventQueue.length}.`);
            assertCondition(cachedUserPropertyRequest === null, "Expected the user property to stay cached and out of both native queues after flushing the queued event, but a user_details request was appended.");

            return {
                summary: "Setting a user property flushed the queued event into the request queue without placing the property into either native queue.",
                details: [
                    `Queued event before property call: ${queuedEvent}`,
                    `Flushed event request: ${flushedEventRequest?.entry || ""}`,
                    `Appended requests after property call: ${appendedRequests.length}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createCachedUserPropertyFlushOnEventScenario() {
    return {
        id: "cached-user-property-flush-on-event",
        title: "Cached User Property Flush Behavior",
        description: "Checks that a cached user property stays out of both native queues until an event is recorded, which saves it first, so the event reaches the server after it.",
        async run() {
            await haltBridgeForScenario();

            // On iOS the event goes into the request queue at once, so the order of the two requests can be checked too.
            prepareIOSEventQueueRequestFallback();
            await Countly.initWithConfig(createStableEventQueueConfig());
            const baselineRequestQueue = await getStableRequestQueue();
            const baselineEventQueue = await getStableEventQueue();

            await Countly.userData.setProperty("cached_before_event", "cached-value");

            const requestQueueAfterProperty = await getStableRequestQueue();
            const eventQueueAfterProperty = await getStableEventQueue();

            assertCondition(
                queuesMatch(requestQueueAfterProperty, baselineRequestQueue),
                `Expected caching a user property to leave the request queue unchanged, but it grew by ${requestQueueAfterProperty.length - baselineRequestQueue.length} item(s).`,
            );
            assertCondition(
                queuesMatch(eventQueueAfterProperty, baselineEventQueue),
                `Expected caching a user property to leave the event queue unchanged, but it grew by ${eventQueueAfterProperty.length - baselineEventQueue.length} item(s).`,
            );

            Countly.events.recordEvent("flushes-cached-user-property", { source: "integration-testing" });

            await waitForRequestGrowth(baselineRequestQueue, 1);
            const finalRequestQueue = await getStableRequestQueue();
            const finalEventQueue = await getStableEventQueue();
            const appendedRequests = takeAppendedEntries(baselineRequestQueue, finalRequestQueue);
            const appendedEvents = takeAppendedEntries(baselineEventQueue, finalEventQueue);
            const cachedUserPropertyRequest = findLastRequestWithCustomUserProperty(appendedRequests, "cached_before_event");
            const customUserDetails = getCustomUserDetails(cachedUserPropertyRequest);
            const eventRequest = findLastRequestWithEventName(appendedRequests, "flushes-cached-user-property");

            assertCondition(cachedUserPropertyRequest !== null, "Expected recording an event to save the cached user property first, but no matching user_details request was appended.");
            assertCondition(customUserDetails?.cached_before_event === "cached-value", `Expected cached user property value 'cached-value', received '${customUserDetails?.cached_before_event || ""}'.`);
            if (eventRequest !== null && cachedUserPropertyRequest !== null) {
                assertCondition(
                    appendedRequests.indexOf(cachedUserPropertyRequest.entry) < appendedRequests.indexOf(eventRequest.entry),
                    `Expected the user_details request before the event request. Appended requests: ${appendedRequests.join(" | ")}`,
                );
            }

            return {
                summary: "Recording an event saved the previously cached user property first.",
                details: [
                    `User details request: ${cachedUserPropertyRequest?.entry || ""}`,
                    `Event request: ${eventRequest?.entry || "still in the event queue"}`,
                    `Request queue growth after event: ${appendedRequests.length}`,
                    `Event queue growth after event: ${appendedEvents.length}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createConsentEventScenario() {
    return {
        id: "consent-gates-events",
        title: "Consent Gates Event Queue",
        description: "Verifies that events stay blocked until RN gives event consent, then appear in the native payload.",
        async run() {
            await haltBridgeForScenario();

            prepareIOSEventQueueRequestFallback();
            await Countly.initWithConfig(createStableEventQueueConfig().setRequiresConsent(true));
            if (!isIOSEventQueueFallbackEnabled()) {
                const blockedBaselineQueue = await getStableEventQueue();

                Countly.events.recordEvent("blocked-consent-event");

                const blockedQueue = await getStableEventQueue();
                const blockedEvents = takeAppendedEntries(blockedBaselineQueue, blockedQueue);

                assertCondition(blockedEvents.length === 0, `Expected event queue to stay unchanged without consent, but ${blockedEvents.length} event(s) were added.`);

                Countly.giveConsent(["events"]);

                const allowedBaselineQueue = await getStableEventQueue();
                Countly.events.recordEvent("allowed-consent-event", { source: "integration-testing" }, 1, 0);

                const allowedQueue = await waitForEventGrowth(allowedBaselineQueue, 1);
                const allowedEvents = takeAppendedEntries(allowedBaselineQueue, allowedQueue);
                const lastAllowedEvent = allowedEvents[allowedEvents.length - 1] || "";
                const parsedAllowedEvent = safeParseJson(lastAllowedEvent);
                const eventName = extractEventName(parsedAllowedEvent, lastAllowedEvent);

                assertCondition(allowedEvents.length >= 1, "Expected an event queue entry after giving event consent.");
                assertCondition(eventName === "allowed-consent-event", `Expected allowed event name 'allowed-consent-event', received '${eventName || ""}'.`);

                return {
                    summary: "Events stayed blocked before consent and were queued after consent was granted.",
                    details: [
                        `Blocked event queue growth: ${blockedEvents.length}`,
                        `Allowed event payload: ${lastAllowedEvent}`,
                    ],
                };
            }

            const blockedBaselineRequestQueue = await getStableRequestQueue();
            Countly.events.recordEvent("blocked-consent-event");
            const blockedRequestQueue = await getStableRequestQueue();
            const blockedRequests = takeAppendedEntries(blockedBaselineRequestQueue, blockedRequestQueue);
            const blockedEventRequest = findLastRequestWithEventName(blockedRequests, "blocked-consent-event");

            assertCondition(blockedEventRequest === null, "Expected events to stay blocked without consent, but a blocked event request was appended.");

            Countly.giveConsent(["events"]);

            const allowedBaselineRequestQueue = await getStableRequestQueue();
            Countly.events.recordEvent("allowed-consent-event", { source: "integration-testing" }, 1, 0);

            const allowedFinalRequestQueue = await waitForRequestGrowth(allowedBaselineRequestQueue, 1);
            const appendedRequests = takeAppendedEntries(allowedBaselineRequestQueue, allowedFinalRequestQueue);
            const { eventPayload, request } = findLastEventPayload(appendedRequests, "allowed-consent-event");
            const segmentation = eventPayload?.segmentation || eventPayload?.seg || {};

            assertCondition(request !== null, "Expected an event request after giving event consent on iOS, but none was appended.");
            assertCondition(segmentation.source === "integration-testing", `Expected allowed event source 'integration-testing', received '${segmentation.source || ""}'.`);

            return {
                summary: "Events stayed blocked before consent and were flushed into a native request after consent was granted.",
                details: [
                    `Blocked appended requests: ${blockedRequests.length}`,
                    `Allowed event request: ${request?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createDeviceIdMergeScenario() {
    return {
        id: "device-id-merge-request",
        title: "Device ID Merge Request",
        description: "Checks that changing the device ID with merge enabled through the deviceId API appends a request containing both the new and old device IDs.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createCountlyConfig().setDeviceID("integration-device-1"));
            const baselineQueue = await getStableRequestQueue();

            Countly.deviceId.changeID("integration-device-2", true);

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const mergeRequest = findLastRequestWithField(appendedRequests, "old_device_id");

            assertCondition(mergeRequest !== null, "Expected a merged device ID request containing old_device_id, but none was appended.");
            assertCondition(mergeRequest?.params.device_id === "integration-device-2", `Expected merged request device_id to be 'integration-device-2', received '${mergeRequest?.params.device_id || ""}'.`);
            assertCondition(mergeRequest?.params.old_device_id === "integration-device-1", `Expected merged request old_device_id to be 'integration-device-1', received '${mergeRequest?.params.old_device_id || ""}'.`);

            return {
                summary: "Merged device ID request contains both the new and previous device IDs.",
                details: [
                    `Appended requests: ${appendedRequests.length}`,
                    `Merged device ID request: ${mergeRequest?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createUserDetailsScenario() {
    return {
        id: "user-details-request",
        title: "User Details Request Payload",
        description: "Sets RN user data, explicitly saves it, and verifies that the native request queue contains the expected user_details payload.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createCountlyConfig());
            const baselineQueue = await getStableRequestQueue();

            await Countly.setUserData({
                name: "Integration User",
                email: "integration@example.com",
                organization: "Countly QA",
            });
            await Countly.userDataBulk.save();

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const userDetailsRequest = findLastRequestWithField(appendedRequests, "user_details");
            const userDetailsPayload = safeParseJson(userDetailsRequest?.params.user_details || "");

            assertCondition(userDetailsRequest !== null, "Expected a user_details request after flushing pending user data, but none was appended.");
            assertCondition(userDetailsPayload?.name === "Integration User", `Expected user_details.name to be 'Integration User', received '${userDetailsPayload?.name || ""}'.`);
            assertCondition(userDetailsPayload?.email === "integration@example.com", `Expected user_details.email to be 'integration@example.com', received '${userDetailsPayload?.email || ""}'.`);
            assertCondition(userDetailsPayload?.organization === "Countly QA", `Expected user_details.organization to be 'Countly QA', received '${userDetailsPayload?.organization || ""}'.`);

            return {
                summary: "User details were flushed into a native request with the expected payload.",
                details: [
                    `Appended requests: ${appendedRequests.length}`,
                    `User details request: ${userDetailsRequest?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createMetricsScenario() {
    return {
        id: "metrics-request-payload",
        title: "Metrics Request Payload",
        description: "Sends RN metrics overrides and verifies that the native request queue contains the override inside the metrics payload.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createCountlyConfig());
            const baselineQueue = await getStableRequestQueue();

            Countly.recordMetrics({ integration_metric: "enabled" });

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const metricsRequest = findLastRequestWithField(appendedRequests, "metrics");
            const metricsPayload = safeParseJson(metricsRequest?.params.metrics || "");

            assertCondition(metricsRequest !== null, "Expected a metrics request after Countly.recordMetrics, but none was appended.");
            assertCondition(metricsPayload?.integration_metric === "enabled", `Expected metrics payload to include integration_metric=enabled, received '${metricsPayload?.integration_metric || ""}'.`);

            return {
                summary: "Metrics override request contains the expected custom metric.",
                details: [
                    `Appended requests: ${appendedRequests.length}`,
                    `Metrics request: ${metricsRequest?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createServerConfigDirectScenario() {
    return {
        id: "server-config-direct-request",
        title: "Server Config Direct Request",
        description: "Enables direct-request capture before init and checks that the automatic server configuration request is generated.",
        async run() {
            await haltBridgeForScenario();
            await enableRequestCapture();

            const baselineCapturedRequests = await getStableCapturedRequests();
            await Countly.initWithConfig(createCountlyConfig());

            const isServerConfigRequest = (request: { requestData?: string }) => (request.requestData || "").includes("method=sc");
            const finalCapturedRequests = await waitForCapturedRequest(baselineCapturedRequests, isServerConfigRequest);
            const appendedRequests = takeAppendedEntries(baselineCapturedRequests, finalCapturedRequests);
            const serverConfigRequest = findLastCapturedRequest(appendedRequests, isServerConfigRequest);

            assertCondition(serverConfigRequest !== null, "Expected init to generate a direct server configuration request, but none was captured.");
            assertCondition((serverConfigRequest?.customEndpoint || serverConfigRequest?.path || "").includes("/o/sdk"), `Expected server config request to target '/o/sdk', received '${serverConfigRequest?.customEndpoint || serverConfigRequest?.path || ""}'.`);

            return {
                summary: "Captured the automatic direct server configuration request created during init.",
                details: [
                    `Captured direct requests: ${appendedRequests.length}`,
                    `Server config request: ${JSON.stringify(serverConfigRequest)}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

function createRemoteConfigDirectScenario() {
    return {
        id: "remote-config-direct-request",
        title: "Remote Config Direct Request",
        description: "Calls RN remote config update and verifies that the direct request capture log contains the generated request.",
        async run() {
            await haltBridgeForScenario();
            await enableRequestCapture();
            await Countly.initWithConfig(createCountlyConfig());

            const baselineCapturedRequests = await getStableCapturedRequests();

            await Countly.remoteConfig.update();

            const isRemoteConfigRequest = (request: { requestData?: string }) => {
                const requestData = request.requestData || "";
                return requestData.includes("method=rc") || requestData.includes("method=fetch_remote_config");
            };
            const finalCapturedRequests = await waitForCapturedRequest(baselineCapturedRequests, isRemoteConfigRequest);
            const appendedRequests = takeAppendedEntries(baselineCapturedRequests, finalCapturedRequests);
            const remoteConfigRequest = findLastCapturedRequest(appendedRequests, isRemoteConfigRequest);

            assertCondition(remoteConfigRequest !== null, "Expected remoteConfigUpdate to generate a direct request, but none was captured.");
            assertCondition((remoteConfigRequest?.customEndpoint || remoteConfigRequest?.path || "").includes("/o/sdk"), `Expected remote config request to target '/o/sdk', received '${remoteConfigRequest?.customEndpoint || remoteConfigRequest?.path || ""}'.`);

            return {
                summary: "Captured the direct remote config request generated by RN.",
                details: [
                    `Captured direct requests: ${appendedRequests.length}`,
                    `Remote config request: ${JSON.stringify(remoteConfigRequest)}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Returns the last queued request that has a parameter containing the given text, or null.
 */
function findLastRequestContaining(entries: string[], expectedText: string) {
    const parsedEntries = parseQueueRequests(entries);

    for (let index = parsedEntries.length - 1; index >= 0; index -= 1) {
        if (Object.values(parsedEntries[index].params).some((value) => value.includes(expectedText))) {
            return parsedEntries[index];
        }
    }

    return null;
}

/**
 * Polls the request queue until the requests appended after the baseline satisfy the given check, or the timeout passes.
 */
async function waitForAppendedRequests(baselineQueue: string[], isComplete: (appendedRequests: string[]) => boolean, timeoutMs: number) {
    const startedAt = Date.now();
    let currentQueue = baselineQueue;

    while (Date.now() - startedAt < timeoutMs) {
        currentQueue = await Countly.test.getRequestQueue();
        if (isComplete(takeAppendedEntries(baselineQueue, currentQueue))) {
            break;
        }
        await sleep(500);
    }

    return currentQueue;
}

/**
 * Polls the request queue until a request appended after the baseline contains the given text, or the timeout passes.
 */
async function waitForRequestContaining(baselineQueue: string[], expectedText: string, timeoutMs: number) {
    return waitForAppendedRequests(baselineQueue, (appendedRequests) => findLastRequestContaining(appendedRequests, expectedText) !== null, timeoutMs);
}

/**
 * Creates a config whose server cannot be reached, so recorded requests stay in the native request queue for inspection.
 * It starts from the example config, which uses manual sessions, unless another base config is given.
 */
function createOfflineQueueConfig(baseConfig: CountlyConfig = createCountlyConfig()) {
    return baseConfig.setServerURL(OFFLINE_QUEUE_SERVER_URL).setRequestTimeoutDuration(1).disableSDKBehaviorSettingsUpdates();
}

/**
 * Creates an offline config and sets the event threshold to 1, so each recorded event moves into the request queue at once.
 */
function createRequestQueueEventConfig() {
    Countly.setEventSendThreshold(1);
    return createOfflineQueueConfig();
}

/**
 * Scenario: an empty device ID at init gives an SDK generated ID instead of the text "null".
 */
function createEmptyDeviceIdScenario() {
    return {
        id: "empty-device-id-generated",
        title: "Empty Device ID Is Generated",
        description: "Starts the SDK with an empty device ID and checks that the SDK generates its own ID instead of using the text 'null'.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createCountlyConfig().setDeviceID(""));
            const deviceId = await Countly.deviceId.getID();
            const deviceIdType = await Countly.deviceId.getType();

            assertCondition(typeof deviceId === "string" && deviceId.length > 0 && deviceId !== "null", `Expected an SDK generated device ID, received '${deviceId}'.`);
            assertCondition(deviceIdType === "SDK_GENERATED", `Expected device ID type SDK_GENERATED, received '${deviceIdType}'.`);

            return {
                summary: "An empty device ID at init gives an SDK generated device ID.",
                details: [`Device ID: ${deviceId}`, `Device ID type: ${deviceIdType}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: a push config with only the token type set no longer skips the start-up settings after it.
 */
function createPartialPushConfigScenario() {
    return {
        id: "partial-push-config-keeps-later-settings",
        title: "Partial Push Config Keeps Later Settings",
        description: "Sets only the push token type, then checks that a later start-up setting (global view segmentation) still reaches recorded views.",
        async run() {
            await haltBridgeForScenario();

            const config = createRequestQueueEventConfig()
                .setPushTokenType(Countly.messagingMode.DEVELOPMENT)
                .setGlobalViewSegmentation({ e2e_partial_push: "kept" });
            await Countly.initWithConfig(config);
            const baselineQueue = await getStableRequestQueue();

            await Countly.views.startAutoStoppedView("Partial Push Config View");

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const { eventPayload, request } = findLastEventPayload(appendedRequests, "[CLY]_view");
            const segmentation = eventPayload?.segmentation || eventPayload?.seg || {};

            assertCondition(request !== null, `Expected a view event request, received: ${appendedRequests.join(" | ")}`);
            assertCondition(segmentation.e2e_partial_push === "kept", `Expected the global view segmentation set after the push options, received '${JSON.stringify(segmentation)}'.`);

            return {
                summary: "A partial push config no longer skips the start-up settings after it.",
                details: [`View request: ${request?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: a single consent name at init is applied as a one-entry list.
 */
function createSingleConsentScenario() {
    return {
        id: "single-consent-name-at-init",
        title: "Single Consent Name At Init",
        description: "Requires consent and gives a single consent name instead of a list at init, then checks that the consented event is recorded and the app keeps running.",
        async run() {
            await haltBridgeForScenario();

            const config = createRequestQueueEventConfig().setRequiresConsent(true).giveConsent("events");
            await Countly.initWithConfig(config);
            const baselineQueue = await getStableRequestQueue();

            Countly.events.recordEvent("e2e_single_consent");

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const request = findLastRequestWithEventName(appendedRequests, "e2e_single_consent");

            assertCondition(request !== null, `Expected the consented event in the request queue, received: ${appendedRequests.join(" | ")}`);

            return {
                summary: "A single consent name at init is applied as a one-entry list.",
                details: [`Event request: ${request?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: direct and indirect attribution given as objects, at init and at runtime, reach the request queue.
 */
function createAttributionShapesScenario() {
    return {
        id: "attribution-object-shapes",
        title: "Attribution With Objects",
        description: "Records direct attribution with campaign data as an object and indirect attribution as an object, at init and at runtime, and checks both reach the request queue.",
        async run() {
            await haltBridgeForScenario();

            const config = createOfflineQueueConfig()
                .recordDirectAttribution("countly", { cid: "e2e-init-cid", cuid: "e2e-init-cuid" })
                .recordIndirectAttribution({ adid: "e2e-init-adid" });
            await Countly.initWithConfig(config);
            const baselineQueue = await getStableRequestQueue();

            Countly.recordDirectAttribution("countly", { cid: "e2e-runtime-cid", cuid: "e2e-runtime-cuid" });
            Countly.recordIndirectAttribution({ adid: "e2e-runtime-adid", count: 3 });

            const finalQueue = await waitForRequestGrowth(baselineQueue, 2);
            const allRequests = finalQueue;
            const initDirect = findLastRequestContaining(allRequests, "e2e-init-cid");
            const initIndirect = findLastRequestContaining(allRequests, "e2e-init-adid");
            const runtimeDirect = findLastRequestContaining(allRequests, "e2e-runtime-cid");
            const runtimeIndirect = findLastRequestContaining(allRequests, "e2e-runtime-adid");

            assertCondition(initDirect !== null, `Expected the init direct attribution in the queue, received: ${allRequests.join(" | ")}`);
            assertCondition(initIndirect !== null, `Expected the init indirect attribution in the queue, received: ${allRequests.join(" | ")}`);
            assertCondition(runtimeDirect !== null, `Expected the runtime direct attribution in the queue, received: ${allRequests.join(" | ")}`);
            assertCondition(runtimeIndirect !== null, `Expected the runtime indirect attribution in the queue, received: ${allRequests.join(" | ")}`);

            return {
                summary: "Attribution data given as objects is sent instead of crashing the app.",
                details: [
                    `Init direct: ${initDirect?.entry || ""}`,
                    `Init indirect: ${initIndirect?.entry || ""}`,
                    `Runtime direct: ${runtimeDirect?.entry || ""}`,
                    `Runtime indirect: ${runtimeIndirect?.entry || ""}`,
                ],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: calls before init and wrong-type inputs are refused with a message instead of crashing the app.
 */
function createCallsBeforeInitScenario() {
    return {
        id: "calls-before-init-are-refused",
        title: "Calls Before Init And Wrong Inputs",
        description: "Calls recordMetrics before init and passes wrong-type inputs, and checks the calls are refused with a message instead of crashing the app.",
        async run() {
            await haltBridgeForScenario();

            const metricsMessage = Countly.recordMetrics({ e2e_metric: "early" });
            const thresholdMessage = Countly.setEventSendThreshold(10.5);

            await Countly.initWithConfig(createCountlyConfig());
            const consentMessage = Countly.giveConsent(undefined as unknown as string[]);
            const incrementMessage = await Countly.userData.incrementBy("e2e_score", 3e9);

            assertCondition(metricsMessage === "'init' must be called before 'recordMetrics'", `Expected recordMetrics to be refused before init, received '${metricsMessage}'.`);
            assertCondition(typeof thresholdMessage === "string" && thresholdMessage.includes("whole number"), `Expected a decimal event threshold to be refused, received '${thresholdMessage}'.`);
            assertCondition(typeof consentMessage === "string", `Expected giveConsent without a list to be refused, received '${consentMessage}'.`);
            assertCondition(typeof incrementMessage === "string" && incrementMessage.includes("whole number"), `Expected an out-of-range increment to be refused, received '${incrementMessage}'.`);

            return {
                summary: "Early and wrong-type calls are refused with a message and the app keeps running.",
                details: [`recordMetrics: ${metricsMessage}`, `setEventSendThreshold: ${thresholdMessage}`, `giveConsent: ${consentMessage}`, `incrementBy: ${incrementMessage}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: isInitialized answers false before init and true after it.
 */
function createIsInitializedScenario() {
    return {
        id: "is-initialized-before-and-after-init",
        title: "isInitialized Before And After Init",
        description: "Asks isInitialized before init, as an app does to decide whether to init, then again after init, and checks the answers.",
        async run() {
            await haltBridgeForScenario();

            const beforeInit = await Countly.isInitialized();
            await Countly.initWithConfig(createCountlyConfig());
            const afterInit = await Countly.isInitialized();

            assertCondition(beforeInit === false, `Expected isInitialized to be false before init, received '${beforeInit}'.`);
            assertCondition(afterInit === true, `Expected isInitialized to be true after init, received '${afterInit}'.`);

            return {
                summary: "isInitialized is false before init and true after it.",
                details: [`Before init: ${beforeInit}`, `After init: ${afterInit}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: profile math refuses decimals, keeps whole numbers, and numeric profile values keep their digits.
 */
function createUserProfileNumbersScenario() {
    return {
        id: "user-profile-numbers",
        title: "User Profile Numbers",
        description: "Refuses a decimal increment, sends a whole-number increment, and checks that a numeric phone number is sent without exponent notation.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig());
            const baselineQueue = await getStableRequestQueue();

            const decimalMessage = await Countly.userData.incrementBy("e2e_score", 2.5);
            await Countly.userDataBulk.incrementBy("e2e_score", 3);
            await Countly.userDataBulk.setUserProperties({ phone: 5551234567 } as any);
            await Countly.userDataBulk.save();

            // iOS sends the named fields and the custom changes as two user_details requests, Android as one.
            await waitForRequestContaining(baselineQueue, "e2e_score", 5000);
            const finalQueue = await waitForRequestContaining(baselineQueue, "5551234567", 5000);
            const userDetailsRequests = parseQueueRequests(takeAppendedEntries(baselineQueue, finalQueue)).filter((request) => request.params.user_details);
            const userDetailsList = userDetailsRequests.map((request) => safeParseJson(request.params.user_details) || {});
            const increment = userDetailsList.map((details) => details?.custom?.e2e_score?.$inc).find((value) => value !== undefined);
            const phone = userDetailsList.map((details) => details?.phone).find((value) => value !== undefined);

            assertCondition(typeof decimalMessage === "string" && decimalMessage.includes("whole number"), `Expected the decimal increment to be refused, received '${decimalMessage}'.`);
            assertCondition(Number(increment) === 3, `Expected $inc 3 for e2e_score, received '${userDetailsRequests.map((request) => request.params.user_details).join(" | ")}'.`);
            assertCondition(String(phone) === "5551234567", `Expected phone '5551234567', received '${phone}'.`);

            return {
                summary: "Profile math keeps whole numbers and numeric phone numbers keep their digits.",
                details: userDetailsRequests.map((request) => `User details request: ${request.entry}`),
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: logException accepts an Error object and a null segment value.
 */
function createExceptionObjectScenario() {
    return {
        id: "log-exception-error-object",
        title: "logException With An Error Object",
        description: "Logs an Error object with a null segment value and checks that a crash with the error's message reaches the request queue.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().enableCrashReporting());
            const baselineQueue = await getStableRequestQueue();

            const result = Countly.logException(new Error("e2e error object"), true, { e2e_null: null, e2e_text: "kept" });

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const crashRequest = findLastRequestContaining(appendedRequests, "e2e error object");

            assertCondition(result === undefined, `Expected logException to accept an Error object, received '${result}'.`);
            assertCondition(crashRequest !== null, `Expected a crash request with the error message, received: ${appendedRequests.join(" | ")}`);

            return {
                summary: "An Error object is reported as a crash.",
                details: [`Crash request: ${crashRequest?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: the JS crash title names the function and file the error came from.
 */
function createJsCrashTitleScenario() {
    return {
        id: "js-crash-title-names-function",
        title: "JS Crash Title Names The Function",
        description: "Passes an error to the JS crash handler and checks that the recorded crash title includes the function and file it came from.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().enableCrashReporting());
            const baselineQueue = await getStableRequestQueue();

            function e2eCrashOrigin() {
                return new Error("e2e handled js crash");
            }
            const globalHandler = (global as any).ErrorUtils?.getGlobalHandler?.();
            assertCondition(typeof globalHandler === "function", "Expected a global JS error handler.");
            globalHandler(e2eCrashOrigin(), false);

            const finalQueue = await waitForRequestGrowth(baselineQueue, 1);
            const appendedRequests = takeAppendedEntries(baselineQueue, finalQueue);
            const crashRequest = findLastRequestContaining(appendedRequests, "e2e handled js crash");
            const crashPayload = safeParseJson(crashRequest?.params.crash || "") || {};
            // Android puts the JS title on the first line of the crash stack, iOS in the crash type.
            const crashText = `${crashPayload._name || ""} ${crashPayload._type || ""} ${crashPayload._error || ""}`;

            assertCondition(crashRequest !== null, `Expected a crash request for the JS error, received: ${appendedRequests.join(" | ")}`);
            assertCondition(/e2eCrashOrigin@[\w.-]+\)/.test(crashText), `Expected the crash title to name 'e2eCrashOrigin@<bundle file>', received '${crashText.slice(0, 300)}'.`);

            return {
                summary: "The JS crash title includes the function and file of the error.",
                details: [`Crash name: ${crashPayload._name || ""}`, `Crash type: ${crashPayload._type || ""}`, `Crash stack: ${String(crashPayload._error || "").split("\n")[0]}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: metrics consent given and withdrawn after init is honoured.
 */
function createMetricsConsentScenario() {
    return {
        id: "metrics-consent-at-runtime",
        title: "Metrics Consent At Runtime",
        description: "Requires consent, gives metrics consent after init and checks that a metrics request is recorded, then withdraws it and checks that the next one is not.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setRequiresConsent(true));
            Countly.giveConsent(["metrics"]);
            const baselineQueue = await getStableRequestQueue();

            Countly.recordMetrics({ e2e_metric: "consented" });
            const afterConsentQueue = await waitForRequestGrowth(baselineQueue, 1);
            const consentedRequest = findLastRequestContaining(takeAppendedEntries(baselineQueue, afterConsentQueue), "consented");

            Countly.removeConsent(["metrics"]);
            const beforeWithdrawnQueue = await getStableRequestQueue();
            Countly.recordMetrics({ e2e_metric: "withdrawn" });
            const afterWithdrawnQueue = await getStableRequestQueue();
            const withdrawnRequest = findLastRequestContaining(takeAppendedEntries(beforeWithdrawnQueue, afterWithdrawnQueue), "withdrawn");

            assertCondition(consentedRequest !== null, `Expected a metrics request after giving metrics consent, received: ${afterConsentQueue.join(" | ")}`);
            assertCondition(withdrawnRequest === null, `Expected no metrics request after withdrawing metrics consent, received: ${withdrawnRequest?.entry}`);

            return {
                summary: "Metrics consent given and withdrawn after init is honoured.",
                details: [`Consented metrics request: ${consentedRequest?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Returns the consent states of the last consent request among the entries, or null when there is none.
 */
function findLastConsentState(entries: string[]): Record<string, boolean> | null {
    const request = findLastRequestWithField(entries, "consent");
    return request ? safeParseJson(request.params.consent) : null;
}

/**
 * Scenario: feedback given by its own name stays when the star rating consent is removed.
 */
function createStarRatingRemovalScenario() {
    return {
        id: "star-rating-removal-keeps-feedback",
        title: "Star Rating Removal Keeps Feedback",
        description: "Requires consent and gives an empty list at init, which sends that nothing is given. Then gives \"star-rating\", \"feedback\" and \"events\", and removes \"star-rating\" and \"events\": the consent request still says that feedback is given. Removing \"feedback\" then takes it away.",
        async run() {
            await haltBridgeForScenario();

            const { starRating, feedback, events } = Countly.CountlyFeatureNames;
            await Countly.initWithConfig(createOfflineQueueConfig().setRequiresConsent(true).giveConsent([]));
            const initQueue = await getStableRequestQueue();
            const initState = findLastConsentState(initQueue);

            assertCondition(initState !== null && initState.feedback === false, `Expected a consent request with nothing given at init, received: ${initQueue.join(" | ")}`);

            Countly.giveConsent([starRating, feedback, events]);
            const givenQueue = await waitForRequestGrowth(initQueue, 1);
            Countly.removeConsent([starRating, events]);
            const removedQueue = await waitForRequestGrowth(givenQueue, 1);
            const removedState = findLastConsentState(takeAppendedEntries(givenQueue, removedQueue));

            assertCondition(removedState !== null && removedState.events === false && removedState.feedback === true, `Expected only "events" and "star-rating" to be removed, received: ${JSON.stringify(removedState)}`);

            Countly.removeConsent(feedback);
            const lastState = findLastConsentState(takeAppendedEntries(removedQueue, await waitForRequestGrowth(removedQueue, 1)));

            assertCondition(lastState !== null && lastState.feedback === false, `Expected removing "feedback" to send it as false, received: ${JSON.stringify(lastState)}`);

            return {
                summary: "\"feedback\" stayed given while \"star-rating\" was removed.",
                details: [`Consent after removing star rating: ${JSON.stringify(removedState)}`, `Consent after removing feedback: ${JSON.stringify(lastState)}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: the star rating consent can still be removed after a JavaScript reload.
 */
function createStarRatingConsentAfterReloadScenario() {
    return {
        id: "star-rating-consent-after-reload",
        title: "Star Rating Consent After Reload",
        description: "Requires consent, gives \"sessions\" at init and \"star-rating\" afterwards, then starts the native part again as a JavaScript reload does. Removing \"star-rating\" still takes it away, as feedback on iOS.",
        async run() {
            await haltBridgeForScenario();

            // The iOS star rating dialog follows the feedback consent.
            const starRatingState = Platform.OS === "ios" ? "feedback" : "star-rating";
            const { sessions, starRating } = Countly.CountlyFeatureNames;
            await Countly.initWithConfig(createOfflineQueueConfig().setRequiresConsent(true).giveConsent(sessions));
            const initQueue = await getStableRequestQueue();
            Countly.giveConsent(starRating);
            const givenQueue = await waitForRequestGrowth(initQueue, 1);
            const givenState = findLastConsentState(takeAppendedEntries(initQueue, givenQueue));

            assertCondition(givenState !== null && givenState[starRatingState] === true, `Expected "${starRatingState}" to be given, received: ${JSON.stringify(givenState)}`);

            // Countly.initWithConfig refuses a second start until a reload, so the native module is called directly.
            await NativeModules.CountlyReactNative.init([JSON.stringify({ serverURL: OFFLINE_QUEUE_SERVER_URL, appKey: COUNTLY_APP_KEY, shouldRequireConsent: true, consents: [sessions] })]);
            const reloadedQueue = await getStableRequestQueue();
            Countly.removeConsent(starRating);
            const removedState = findLastConsentState(takeAppendedEntries(reloadedQueue, await waitForRequestGrowth(reloadedQueue, 1)));

            assertCondition(removedState !== null && removedState[starRatingState] === false, `Expected removing "star-rating" to send "${starRatingState}" as false, received: ${JSON.stringify(removedState)}`);

            return {
                summary: `"star-rating" took "${starRatingState}" away after the second start.`,
                details: [`Consent after giving: ${JSON.stringify(givenState)}`, `Consent after removing: ${JSON.stringify(removedState)}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: the star rating consent and a name that is not a feature, given before init.
 */
function createStarRatingConsentScenario() {
    return {
        id: "star-rating-consent-before-init",
        title: "Star Rating Consent Before Init",
        description: "Requires consent and gives \"star-rating\", \"clicks\" and the wrong name \"event\" at init, then checks the consent request: \"event\" is left out, \"clicks\" is given on Android only, and star rating is given, as feedback on iOS. Removing \"star-rating\" takes it away again.",
        async run() {
            await haltBridgeForScenario();

            // The iOS star rating dialog follows the feedback consent.
            const starRatingState = Platform.OS === "ios" ? "feedback" : "star-rating";
            await Countly.initWithConfig(createOfflineQueueConfig().setRequiresConsent(true).giveConsent([Countly.CountlyFeatureNames.starRating, "clicks", "event"]));
            const initQueue = await getStableRequestQueue();
            const givenState = findLastConsentState(initQueue);

            assertCondition(givenState !== null, `Expected a consent request at init, received: ${initQueue.join(" | ")}`);
            assertCondition(givenState !== null && !("event" in givenState), `Expected "event" to be left out of the consent request, received: ${JSON.stringify(givenState)}`);
            assertCondition(givenState !== null && (givenState.clicks === true) === (Platform.OS === "android"), `Expected "clicks" to be given on Android only, received: ${JSON.stringify(givenState)}`);
            assertCondition(givenState !== null && givenState[starRatingState] === true, `Expected "${starRatingState}" to be given, received: ${JSON.stringify(givenState)}`);

            Countly.removeConsent(Countly.CountlyFeatureNames.starRating);
            const afterRemoveQueue = await waitForRequestGrowth(initQueue, 1);
            const removedState = findLastConsentState(takeAppendedEntries(initQueue, afterRemoveQueue));

            assertCondition(removedState !== null && removedState[starRatingState] === false, `Expected removing "star-rating" to send "${starRatingState}" as false, received: ${JSON.stringify(removedState)}`);

            return {
                summary: `"event" was left out, and "star-rating" gave and removed "${starRatingState}".`,
                details: [`Consent at init: ${JSON.stringify(givenState)}`, `Consent after removing: ${JSON.stringify(removedState)}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario (Android): a handed over push token is queued without calling askForNotificationPermission first.
 */
function createPushTokenWithoutPermissionCallScenario() {
    return {
        id: "push-token-without-permission-call",
        title: "Push Token Without Permission Call (Android)",
        description: "Hands over a push token without calling askForNotificationPermission first and checks that the token request is queued.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig());
            if (Platform.OS !== "android") {
                return {
                    summary: "Android only: on iOS the SDK sends a handed over token only after the user allows notifications.",
                    details: [],
                };
            }
            const baselineQueue = await getStableRequestQueue();

            const result = Countly.sendPushToken({ token: "e2e-handed-over-token" });

            if (!PUSH_NOTIFICATIONS_AVAILABLE) {
                // The no-push package ignores push tokens, so nothing may reach the queue in the time a token would.
                await sleep(12000);
                const queue = await getStableRequestQueue();
                const tokenRequest = findLastRequestContaining(takeAppendedEntries(baselineQueue, queue), "e2e-handed-over-token");
                assertCondition(tokenRequest === null, `Expected the no-push package to ignore the token, received: ${tokenRequest?.entry || ""}`);
                return {
                    summary: "The no-push package ignores a handed over push token.",
                    details: [],
                };
            }

            // The Android SDK queues token requests 10 seconds after it receives the token.
            const finalQueue = await waitForRequestContaining(baselineQueue, "e2e-handed-over-token", 15000);
            const tokenRequest = findLastRequestContaining(takeAppendedEntries(baselineQueue, finalQueue), "e2e-handed-over-token");

            assertCondition(result === undefined, `Expected sendPushToken to accept the token, received '${result}'.`);
            assertCondition(tokenRequest !== null, `Expected a token request with the handed over token, received: ${finalQueue.join(" | ")}`);

            return {
                summary: "A handed over push token is queued without calling askForNotificationPermission first.",
                details: [`Token request: ${tokenRequest?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Creates an offline config with automatic sessions, so the session timer queues its session updates for inspection.
 */
function createAutomaticSessionOfflineConfig() {
    return createOfflineQueueConfig(new CountlyConfig(COUNTLY_SERVER_URL, COUNTLY_APP_KEY).setLoggingEnabled(true));
}

/**
 * Returns the session update requests among the given queue entries.
 */
function findSessionUpdateRequests(entries: string[]) {
    return parseQueueRequests(entries).filter((request) => isSessionUpdateRequest(request.params));
}

/**
 * Scenario: a session update timer delay of 2 seconds queues automatic session updates every 2 seconds instead of every 60.
 */
function createSessionUpdateTimerDelayScenario() {
    return {
        id: "session-update-timer-delay",
        title: "Session Update Timer Delay",
        description: "Starts automatic sessions with a session update timer delay of 2 seconds and checks that session updates of about 2 seconds are queued within 10 seconds.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createAutomaticSessionOfflineConfig().setUpdateSessionTimerDelay(2));
            const baselineQueue = await Countly.test.getRequestQueue();

            const finalQueue = await waitForAppendedRequests(baselineQueue, (appendedRequests) => findSessionUpdateRequests(appendedRequests).length >= 2, 10000);
            const sessionUpdates = findSessionUpdateRequests(takeAppendedEntries(baselineQueue, finalQueue));
            const durations = sessionUpdates.map((request) => Number(request.params.session_duration));

            assertCondition(sessionUpdates.length >= 2, `Expected at least 2 session updates within 10 seconds, received ${sessionUpdates.length}. Queue: ${finalQueue.join(" | ")}`);
            assertCondition(durations.every((duration) => duration >= 1 && duration <= 4), `Expected session durations of about 2 seconds, received [${durations.join(", ")}].`);

            return {
                summary: "Session updates are queued every 2 seconds with a session update timer delay of 2 seconds.",
                details: [`Session durations: ${durations.join(", ")}`, `Session updates: ${sessionUpdates.map((request) => request.entry).join(" | ")}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: a session update timer delay below 1 second is ignored, so session updates are not queued continuously.
 */
function createSessionUpdateTimerDelayBelowOneSecondScenario() {
    return {
        id: "session-update-timer-delay-below-one-second",
        title: "Session Update Timer Delay Below 1 Second",
        description: "Starts automatic sessions with a session update timer delay of 0 and checks that no session update is queued within 3 seconds.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createAutomaticSessionOfflineConfig().setUpdateSessionTimerDelay(0));
            const baselineQueue = await Countly.test.getRequestQueue();

            // Proving that nothing is queued takes the whole window; a delay that reached the timer would tick within 1 second.
            await sleep(3000);
            const finalQueue = await Countly.test.getRequestQueue();
            const sessionUpdates = findSessionUpdateRequests(takeAppendedEntries(baselineQueue, finalQueue));

            assertCondition(sessionUpdates.length === 0, `Expected no session update within 3 seconds, received ${sessionUpdates.length}: ${sessionUpdates.map((request) => request.entry).join(" | ")}`);

            return {
                summary: "A session update timer delay of 0 is ignored: no session update was queued within 3 seconds.",
                details: [`Request queue size: ${finalQueue.length}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Returns the user_details payloads of the given queue entries.
 */
function findUserDetailsPayloads(entries: string[]) {
    return parseQueueRequests(entries)
        .filter((request) => request.params.user_details)
        .map((request) => safeParseJson(request.params.user_details) || {});
}

/**
 * Scenario: the event queue size set at init decides when recorded events move into a request.
 */
function createEventQueueSizeConfigScenario() {
    return {
        id: "config-event-queue-size-to-send",
        title: "Config: Event Queue Size To Send",
        description: "Sets the event queue size to send to 1 at init and checks that one recorded event moves into the request queue at once.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setEventQueueSizeToSend(1));
            const baselineQueue = await getStableRequestQueue();

            Countly.events.recordEvent("e2e_event_queue_size");

            const finalQueue = await waitForRequestContaining(baselineQueue, "e2e_event_queue_size", 5000);
            const request = findLastRequestWithEventName(takeAppendedEntries(baselineQueue, finalQueue), "e2e_event_queue_size");

            assertCondition(request !== null, `Expected the event in the request queue after one recorded event, received: ${finalQueue.join(" | ")}`);

            return {
                summary: "With an event queue size to send of 1, one recorded event moves into the request queue at once.",
                details: [`Event request: ${request?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: the max request queue size set at init limits the stored requests, and the oldest ones are dropped.
 */
function createMaxRequestQueueSizeConfigScenario() {
    return {
        id: "config-max-request-queue-size",
        title: "Config: Max Request Queue Size",
        description: "Sets the max request queue size to 3 at init, queues 6 requests and checks that at most 3 stay, the newest among them.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setEventQueueSizeToSend(1).setMaxRequestQueueSize(3));
            const baselineQueue = await getStableRequestQueue();

            for (let index = 1; index <= 6; index += 1) {
                Countly.events.recordEvent(`e2e_queue_limit_${index}`);
            }

            await waitForRequestContaining(baselineQueue, "e2e_queue_limit_6", 5000);
            const finalQueue = await getStableRequestQueue();
            const newestRequest = findLastRequestWithEventName(finalQueue, "e2e_queue_limit_6");
            const oldestRequest = findLastRequestWithEventName(finalQueue, "e2e_queue_limit_1");

            assertCondition(newestRequest !== null, `Expected the newest request in the queue, received: ${finalQueue.join(" | ")}`);
            assertCondition(finalQueue.length <= 3, `Expected at most 3 stored requests, received ${finalQueue.length}: ${finalQueue.join(" | ")}`);
            assertCondition(oldestRequest === null, `Expected the oldest request to be dropped, received: ${oldestRequest?.entry || ""}`);

            return {
                summary: "With a max request queue size of 3, the queue keeps at most 3 requests and drops the oldest ones.",
                details: [`Request queue size: ${finalQueue.length}`, `Newest request: ${newestRequest?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: giving all consents at init lets a consented feature work while consent is required.
 */
function createGiveAllConsentsConfigScenario() {
    return {
        id: "config-give-all-consents",
        title: "Config: Give All Consents",
        description: "Requires consent and gives all consents at init, then checks that a recorded event reaches the request queue.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setEventQueueSizeToSend(1).setRequiresConsent(true).giveAllConsents());
            const baselineQueue = await getStableRequestQueue();

            Countly.events.recordEvent("e2e_all_consents");

            const finalQueue = await waitForRequestContaining(baselineQueue, "e2e_all_consents", 5000);
            const request = findLastRequestWithEventName(takeAppendedEntries(baselineQueue, finalQueue), "e2e_all_consents");

            assertCondition(request !== null, `Expected the event in the request queue with all consents given, received: ${finalQueue.join(" | ")}`);

            return {
                summary: "All consents given at init let a recorded event through while consent is required.",
                details: [`Event request: ${request?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: temporary device ID mode at init, and the device ID that takes precedence over it.
 */
function createTemporaryDeviceIdModeConfigScenario() {
    return {
        id: "config-temporary-device-id-mode",
        title: "Config: Temporary Device ID Mode",
        description: "Starts the SDK in temporary device ID mode and checks the device ID type, then starts it with a device ID as well and checks that the device ID is used.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().enableTemporaryDeviceIDMode());
            const temporaryType = await Countly.deviceId.getType();

            assertCondition(temporaryType === "TEMPORARY_ID", `Expected device ID type TEMPORARY_ID, received '${temporaryType}'.`);

            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setDeviceID("e2e-config-device").enableTemporaryDeviceIDMode());
            const deviceId = await Countly.deviceId.getID();
            const deviceIdType = await Countly.deviceId.getType();

            assertCondition(deviceId === "e2e-config-device", `Expected the device ID 'e2e-config-device', received '${deviceId}'.`);
            assertCondition(deviceIdType === "DEVELOPER_SUPPLIED", `Expected device ID type DEVELOPER_SUPPLIED, received '${deviceIdType}'.`);

            return {
                summary: "The SDK starts in temporary device ID mode, unless a device ID is set too.",
                details: [`Type in temporary mode: ${temporaryType}`, `Device ID with both set: ${deviceId} (${deviceIdType})`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: user properties given at init are saved and queued right after init.
 */
function createUserPropertiesConfigScenario() {
    return {
        id: "config-user-properties",
        title: "Config: User Properties",
        description: "Gives named and custom user properties at init and checks that the request queue holds them after init, without a save call.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setUserProperties({ name: "Config User", org: "Countly QA", phone: 5551234567, e2e_plan: "pro", e2e_logins: 3 }));

            // iOS sends the named fields and the custom properties as two user_details requests, Android as one.
            await waitForRequestContaining([], "Config User", 5000);
            const finalQueue = await waitForRequestContaining([], "e2e_plan", 5000);
            const userDetailsList = findUserDetailsPayloads(finalQueue);
            const valueOf = (read: (details: Record<string, any>) => unknown) => userDetailsList.map(read).find((value) => value !== undefined);
            const name = valueOf((details) => details.name);
            const organization = valueOf((details) => details.organization);
            const phone = valueOf((details) => details.phone);
            const plan = valueOf((details) => details.custom?.e2e_plan);
            const logins = valueOf((details) => details.custom?.e2e_logins);

            assertCondition(name === "Config User", `Expected user_details.name 'Config User', received '${name}'. Queue: ${finalQueue.join(" | ")}`);
            assertCondition(organization === "Countly QA", `Expected user_details.organization 'Countly QA', received '${organization}'.`);
            assertCondition(String(phone) === "5551234567", `Expected user_details.phone '5551234567', received '${phone}'.`);
            assertCondition(plan === "pro", `Expected the custom property e2e_plan 'pro', received '${plan}'.`);
            assertCondition(Number(logins) === 3, `Expected the custom property e2e_logins 3, received '${logins}'.`);

            return {
                summary: "User properties given at init are queued right after init.",
                details: [`User details requests: ${userDetailsList.map((details) => JSON.stringify(details)).join(" | ")}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: a metric override given at init is part of the metrics a session begins with.
 */
function createMetricOverrideConfigScenario() {
    return {
        id: "config-metric-override",
        title: "Config: Metric Override",
        description: "Overrides one device metric and adds a custom one at init, begins a session and checks the metrics of the begin_session request.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setMetricOverride({ _carrier: "E2E Carrier", e2e_metric: "custom" }));
            const baselineQueue = await getStableRequestQueue();

            Countly.sessions.beginSession();

            const finalQueue = await waitForAppendedRequests(baselineQueue, (appendedRequests) => parseQueueRequests(appendedRequests).some((request) => request.params.begin_session === "1"), 5000);
            const beginRequest = parseQueueRequests(takeAppendedEntries(baselineQueue, finalQueue)).find((request) => request.params.begin_session === "1") || null;
            const metrics = safeParseJson(beginRequest?.params.metrics || "") || {};

            assertCondition(beginRequest !== null, `Expected a begin_session request, received: ${finalQueue.join(" | ")}`);
            assertCondition(metrics._carrier === "E2E Carrier", `Expected the overridden metric _carrier 'E2E Carrier', received '${metrics._carrier}'. Metrics: ${beginRequest?.params.metrics || ""}`);
            assertCondition(metrics.e2e_metric === "custom", `Expected the custom metric e2e_metric 'custom', received '${metrics.e2e_metric}'.`);

            return {
                summary: "The begin_session metrics hold the overridden and the custom metric given at init.",
                details: [`Metrics: ${beginRequest?.params.metrics || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: crash segmentation given at init is added to a recorded exception, next to the segments of the call.
 */
function createCustomCrashSegmentationConfigScenario() {
    return {
        id: "config-custom-crash-segmentation",
        title: "Config: Custom Crash Segmentation",
        description: "Gives crash segmentation at init, logs an exception with its own segment and checks that the crash holds both.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().enableCrashReporting().setCustomCrashSegmentation({ e2e_build: "beta", e2e_attempt: 2 }));
            const baselineQueue = await getStableRequestQueue();

            Countly.logException(new Error("e2e crash segmentation"), true, { e2e_call: "kept" });

            const finalQueue = await waitForRequestContaining(baselineQueue, "e2e crash segmentation", 5000);
            const crashRequest = findLastRequestContaining(takeAppendedEntries(baselineQueue, finalQueue), "e2e crash segmentation");
            const custom = (safeParseJson(crashRequest?.params.crash || "") || {})._custom || {};

            assertCondition(crashRequest !== null, `Expected a crash request, received: ${finalQueue.join(" | ")}`);
            assertCondition(custom.e2e_build === "beta", `Expected the crash segment e2e_build 'beta', received '${custom.e2e_build}'. Segments: ${JSON.stringify(custom)}`);
            assertCondition(Number(custom.e2e_attempt) === 2, `Expected the crash segment e2e_attempt 2, received '${custom.e2e_attempt}'.`);
            assertCondition(custom.e2e_call === "kept", `Expected the segment of the call e2e_call 'kept', received '${custom.e2e_call}'.`);

            return {
                summary: "A recorded exception holds the crash segmentation given at init and the segments of the call.",
                details: [`Crash segments: ${JSON.stringify(custom)}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: location disabled at init sends an empty location and none of the location values given at init.
 */
function createDisableLocationConfigScenario() {
    return {
        id: "config-disable-location",
        title: "Config: Disable Location",
        description: "Sets a location and disables location at init, begins a session and checks that the requests carry an empty location and no city.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setLocation("TR", "Istanbul", "41.0082,28.9784", "10.2.33.12").disableLocation());

            Countly.sessions.beginSession();

            // Android queues the empty location at init, iOS sends it with the begin_session request.
            const hasLocation = (request: ParsedQueueRequest) => Object.prototype.hasOwnProperty.call(request.params, "location");
            const finalQueue = await waitForAppendedRequests([], (requests) => parseQueueRequests(requests).some((request) => request.params.begin_session === "1"), 5000);
            const requests = parseQueueRequests(finalQueue);
            const locationRequests = requests.filter(hasLocation);
            const cityRequest = findLastRequestContaining(finalQueue, "Istanbul");

            assertCondition(locationRequests.length >= 1, `Expected a request with an empty location, received: ${finalQueue.join(" | ")}`);
            assertCondition(locationRequests.every((request) => request.params.location === ""), `Expected every location to be empty, received: ${locationRequests.map((request) => request.entry).join(" | ")}`);
            assertCondition(cityRequest === null, `Expected no request with the city given at init, received: ${cityRequest?.entry || ""}`);

            return {
                summary: "With location disabled at init, the requests carry an empty location and not the location given at init.",
                details: locationRequests.map((request) => `Location request: ${request.entry}`),
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario (Android): orientation tracking turned off at init records no orientation event when a session begins.
 */
function createTrackOrientationChangesConfigScenario() {
    return {
        id: "config-track-orientation-changes",
        title: "Config: Track Orientation Changes (Android)",
        description: "Begins a session with orientation tracking on and checks that an orientation event is recorded, then turns it off at init and checks that none is.",
        async run() {
            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setEventQueueSizeToSend(1));
            if (Platform.OS !== "android") {
                return {
                    summary: "Android only: iOS records the orientation again only after it changes, so one app run cannot show the difference.",
                    details: [],
                };
            }
            const trackedBaselineQueue = await getStableRequestQueue();
            Countly.sessions.beginSession();
            const trackedQueue = await waitForRequestContaining(trackedBaselineQueue, "[CLY]_orientation", 5000);
            const trackedRequest = findLastRequestWithEventName(takeAppendedEntries(trackedBaselineQueue, trackedQueue), "[CLY]_orientation");

            assertCondition(trackedRequest !== null, `Expected an orientation event with orientation tracking on, received: ${trackedQueue.join(" | ")}`);

            await haltBridgeForScenario();

            await Countly.initWithConfig(createOfflineQueueConfig().setEventQueueSizeToSend(1).setTrackOrientationChanges(false));
            Countly.sessions.beginSession();
            await waitForAppendedRequests([], (requests) => parseQueueRequests(requests).some((request) => request.params.begin_session === "1"), 5000);
            const untrackedQueue = await getStableRequestQueue();
            const untrackedRequest = findLastRequestWithEventName(untrackedQueue, "[CLY]_orientation");

            assertCondition(parseQueueRequests(untrackedQueue).some((request) => request.params.begin_session === "1"), `Expected a begin_session request, received: ${untrackedQueue.join(" | ")}`);
            assertCondition(untrackedRequest === null, `Expected no orientation event with orientation tracking off, received: ${untrackedRequest?.entry || ""}`);

            return {
                summary: "An orientation event is recorded when a session begins, and none with orientation tracking turned off at init.",
                details: [`Orientation request with tracking on: ${trackedRequest?.entry || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: automatic remote config triggers download the values after init, and the global callback gets the result.
 */
function createRemoteConfigAutomaticTriggersConfigScenario() {
    return {
        id: "config-remote-config-automatic-triggers",
        title: "Config: Remote Config Automatic Triggers",
        description: "Enables automatic remote config triggers and registers a global callback at init, then checks that a remote config request is sent and that the callback gets its result.",
        async run() {
            await haltBridgeForScenario();
            await enableRequestCapture();

            const results: { requestResult: string; error: string | null; fullValueUpdate: boolean; downloadedValues: Record<string, unknown> }[] = [];
            const config = createCountlyConfig()
                .enableRemoteConfigAutomaticTriggers()
                .remoteConfigRegisterGlobalCallback((requestResult, error, fullValueUpdate, downloadedValues) => {
                    results.push({ requestResult, error, fullValueUpdate, downloadedValues });
                });
            const baselineCapturedRequests = await getStableCapturedRequests();
            await Countly.initWithConfig(config);

            const isRemoteConfigRequest = (request: { requestData?: string }) => (request.requestData || "").includes("method=rc");
            const finalCapturedRequests = await waitForCapturedRequest(baselineCapturedRequests, isRemoteConfigRequest);
            const remoteConfigRequest = findLastCapturedRequest(takeAppendedEntries(baselineCapturedRequests, finalCapturedRequests), isRemoteConfigRequest);

            const startedAt = Date.now();
            while (results.length === 0 && Date.now() - startedAt < 10000) {
                await sleep(500);
            }
            const result = results[0];

            assertCondition(remoteConfigRequest !== null, "Expected init to send a remote config request with automatic triggers enabled, but none was captured.");
            assertCondition(result !== undefined, "Expected the global callback to be called after the automatic download, but it was not called within 10 seconds.");
            assertCondition(result.requestResult === "SUCCESS", `Expected the request result 'SUCCESS', received '${result.requestResult}' with error '${result.error}'.`);
            assertCondition(result.error === null, `Expected no error, received '${result.error}'.`);
            assertCondition(result.fullValueUpdate === true, `Expected a full value update, received '${result.fullValueUpdate}'.`);
            assertCondition(result.downloadedValues !== null && typeof result.downloadedValues === "object", `Expected the downloaded values as an object, received '${JSON.stringify(result.downloadedValues)}'.`);

            return {
                summary: "Init downloaded the remote config values by itself, and the global callback got the result.",
                details: [`Remote config request: ${JSON.stringify(remoteConfigRequest)}`, `Callback calls: ${results.length}`, `First result: ${JSON.stringify(result)}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario: a remote config download asks the server to enroll the user in A/B tests only when the config enables it.
 */
function createEnrollABOnRCDownloadConfigScenario() {
    return {
        id: "config-enroll-ab-on-rc-download",
        title: "Config: A/B Enrollment On Remote Config Download",
        description: "Updates remote config without and with the enrollment option, and checks that only the second request asks the server to enroll the user.",
        async run() {
            const isRemoteConfigRequest = (request: { requestData?: string }) => (request.requestData || "").includes("method=rc");
            const asksToEnroll = (request: { requestData?: string } | null) => /(^|&)oi=1(&|$)/.test(request?.requestData || "");
            const captureDownload = async (config: CountlyConfig) => {
                await haltBridgeForScenario();
                await enableRequestCapture();
                await Countly.initWithConfig(config);
                const baselineCapturedRequests = await getStableCapturedRequests();

                await Countly.remoteConfig.update();

                const finalCapturedRequests = await waitForCapturedRequest(baselineCapturedRequests, isRemoteConfigRequest);
                return findLastCapturedRequest(takeAppendedEntries(baselineCapturedRequests, finalCapturedRequests), isRemoteConfigRequest);
            };

            const defaultRequest = await captureDownload(createCountlyConfig());
            const enrollingRequest = await captureDownload(createCountlyConfig().enrollABOnRCDownload());

            assertCondition(defaultRequest !== null, "Expected a remote config request without the enrollment option, but none was captured.");
            assertCondition(!asksToEnroll(defaultRequest), `Expected no 'oi=1' without the enrollment option, received: ${defaultRequest?.requestData || ""}`);
            assertCondition(enrollingRequest !== null, "Expected a remote config request with the enrollment option, but none was captured.");
            assertCondition(asksToEnroll(enrollingRequest), `Expected 'oi=1' with the enrollment option, received: ${enrollingRequest?.requestData || ""}`);

            return {
                summary: "A remote config download asks for A/B test enrollment only with the enrollment option.",
                details: [`Request without the option: ${defaultRequest?.requestData || ""}`, `Request with the option: ${enrollingRequest?.requestData || ""}`],
            };
        },
    } satisfies IntegrationScenario;
}

/**
 * Scenario (iOS): the direct requests of init are sent as POST, with their data in the body and not in the URL.
 */
function createPostRequestsScenario() {
    return {
        id: "requests-are-post",
        title: "Requests Are POST (iOS)",
        description: "Captures the direct requests that init sends and checks that each one is a POST without data in its URL.",
        async run() {
            await haltBridgeForScenario();
            await enableRequestCapture();

            const baselineCapturedRequests = await getStableCapturedRequests();
            await Countly.initWithConfig(createCountlyConfig());

            const isServerConfigRequest = (request: { requestData?: string }) => (request.requestData || "").includes("method=sc");
            const finalCapturedRequests = await waitForCapturedRequest(baselineCapturedRequests, isServerConfigRequest);
            if (Platform.OS !== "ios") {
                return {
                    summary: "iOS only: the Android request capture does not see the HTTP method.",
                    details: [],
                };
            }
            const capturedRequests = takeAppendedEntries(baselineCapturedRequests, finalCapturedRequests).map(parseCapturedRequest).filter((request) => request !== null);
            const otherRequests = capturedRequests.filter((request) => request?.httpMethod !== "POST" || (request?.url || "").includes("?"));

            assertCondition(capturedRequests.length >= 1, "Expected init to send a direct request, but none was captured.");
            assertCondition(otherRequests.length === 0, `Expected every request to be a POST without data in its URL, received: ${otherRequests.map((request) => JSON.stringify(request)).join(" | ")}`);

            return {
                summary: "Every direct request of init is a POST with its data in the body.",
                details: capturedRequests.map((request) => `${request?.httpMethod} ${request?.url}`),
            };
        },
    } satisfies IntegrationScenario;
}

const integrationScenarios = [
    createManualSessionScenario(),
    createViewScenario(),
    createEventScenario(),
    createEventFlushBeforeCachedUserPropertyScenario(),
    createCachedUserPropertyFlushOnEventScenario(),
    createConsentEventScenario(),
    createDeviceIdMergeScenario(),
    createUserDetailsScenario(),
    createMetricsScenario(),
    createServerConfigDirectScenario(),
    createRemoteConfigDirectScenario(),
    createEmptyDeviceIdScenario(),
    createPartialPushConfigScenario(),
    createSingleConsentScenario(),
    createAttributionShapesScenario(),
    createCallsBeforeInitScenario(),
    createIsInitializedScenario(),
    createUserProfileNumbersScenario(),
    createExceptionObjectScenario(),
    createJsCrashTitleScenario(),
    createMetricsConsentScenario(),
    createStarRatingConsentScenario(),
    createStarRatingRemovalScenario(),
    createStarRatingConsentAfterReloadScenario(),
    createPushTokenWithoutPermissionCallScenario(),
    createSessionUpdateTimerDelayScenario(),
    createSessionUpdateTimerDelayBelowOneSecondScenario(),
    createEventQueueSizeConfigScenario(),
    createMaxRequestQueueSizeConfigScenario(),
    createGiveAllConsentsConfigScenario(),
    createTemporaryDeviceIdModeConfigScenario(),
    createUserPropertiesConfigScenario(),
    createMetricOverrideConfigScenario(),
    createCustomCrashSegmentationConfigScenario(),
    createDisableLocationConfigScenario(),
    createTrackOrientationChangesConfigScenario(),
    createRemoteConfigAutomaticTriggersConfigScenario(),
    createEnrollABOnRCDownloadConfigScenario(),
    createPostRequestsScenario(),
];

export type { IntegrationScenario, IntegrationScenarioResult };
export default integrationScenarios;