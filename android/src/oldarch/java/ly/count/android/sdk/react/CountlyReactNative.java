package ly.count.android.sdk.react;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Callback;

public class CountlyReactNative extends ReactContextBaseJavaModule {
    private final CountlyReactNativeImpl impl;

    CountlyReactNative(ReactApplicationContext reactContext) {
        super(reactContext);
        this.impl = new CountlyReactNativeImpl(reactContext);
    }

    @Override
    public String getName() {
        return CountlyReactNativeImpl.NAME;
    }

    @ReactMethod
    public void init(ReadableArray args, Promise promise) {
        this.impl.init(args, promise);
    }

    @ReactMethod
    public void setLoggingEnabled(ReadableArray args) {
        this.impl.setLoggingEnabled(args);
    }

    @ReactMethod
    public void isLoggingEnabled(final Promise promise) {
        this.impl.isLoggingEnabled(promise);
    }

    @ReactMethod
    public void isInitialized(Promise promise) {
        this.impl.isInitialized(promise);
    }

    @ReactMethod
    public void getCurrentDeviceId(Promise promise) {
        this.impl.getCurrentDeviceId(promise);
    }

    @ReactMethod
    public void getDeviceIDType(Promise promise) {
        this.impl.getDeviceIDType(promise);
    }

    @ReactMethod
    public void changeDeviceId(ReadableArray args) {
        this.impl.changeDeviceId(args);
    }

    @ReactMethod
    public void pinnedCertificates(ReadableArray args) {
        this.impl.pinnedCertificates(args);
    }

    @ReactMethod
    public void setLocation(ReadableArray args) {
        this.impl.setLocation(args);
    }

    @ReactMethod
    public void disableLocation() {
        this.impl.disableLocation();
    }

    @ReactMethod
    public void addCrashLog(ReadableArray args) {
        this.impl.addCrashLog(args);
    }

    @ReactMethod
    public void recordMetrics(ReadableArray args) {
        this.impl.recordMetrics(args);
    }

    @ReactMethod
    public void startSession() {
        this.impl.startSession();
    }

    @ReactMethod
    public void updateSession() {
        this.impl.updateSession();
    }

    @ReactMethod
    public void endSession() {
        this.impl.endSession();
    }

    @ReactMethod
    public void logException(ReadableArray args) {
        this.impl.logException(args);
    }

    @ReactMethod
    public void logJSException(String err, String message, String stack, boolean isFatal) {
        this.impl.logJSException(err, message, stack, isFatal);
    }

    @ReactMethod
    public void setCustomCrashSegments(ReadableArray args) {
        this.impl.setCustomCrashSegments(args);
    }

    @ReactMethod
    public void recordEvent(ReadableMap args) {
        this.impl.recordEvent(args);
    }

    @ReactMethod
    public void startEvent(ReadableArray args) {
        this.impl.startEvent(args);
    }

    @ReactMethod
    public void cancelEvent(ReadableArray args) {
        this.impl.cancelEvent(args);
    }

    @ReactMethod
    public void endEvent(ReadableMap args) {
        this.impl.endEvent(args);
    }

    @ReactMethod
    public void startAutoStoppedView(ReadableArray args, Promise promise) {
        this.impl.startAutoStoppedView(args, promise);
    }

    @ReactMethod
    public void startView(ReadableArray args, Promise promise) {
        this.impl.startView(args, promise);
    }

    @ReactMethod
    public void stopViewWithName(ReadableArray args) {
        this.impl.stopViewWithName(args);
    }

    @ReactMethod
    public void stopViewWithID(ReadableArray args) {
        this.impl.stopViewWithID(args);
    }

    @ReactMethod
    public void stopAllViews(ReadableArray args) {
        this.impl.stopAllViews(args);
    }

    @ReactMethod
    public void pauseViewWithID(ReadableArray args) {
        this.impl.pauseViewWithID(args);
    }

    @ReactMethod
    public void resumeViewWithID(ReadableArray args) {
        this.impl.resumeViewWithID(args);
    }

    @ReactMethod
    public void addSegmentationToViewWithID(ReadableArray args) {
        this.impl.addSegmentationToViewWithID(args);
    }

    @ReactMethod
    public void addSegmentationToViewWithName(ReadableArray args) {
        this.impl.addSegmentationToViewWithName(args);
    }

    @ReactMethod
    public void setGlobalViewSegmentation(ReadableArray args) {
        this.impl.setGlobalViewSegmentation(args);
    }

    @ReactMethod
    public void updateGlobalViewSegmentation(ReadableArray args) {
        this.impl.updateGlobalViewSegmentation(args);
    }

    @ReactMethod
    public void setUserData(ReadableArray args, Promise promise) {
        this.impl.setUserData(args, promise);
    }

    @ReactMethod
    public void sendPushToken(ReadableArray args) {
        this.impl.sendPushToken(args);
    }

    // public static void onNotification(Map<String, String> notification) {
    //     CountlyReactNativeImpl.onNotification(notification);
    // }

    @ReactMethod
    public void registerForNotification(ReadableArray args) {
        this.impl.registerForNotification(args);
    }

    /**
     * Starts delivering push notification taps to JS.
     *
     * @param args unused
     */
    @ReactMethod
    public void registerForNotificationOpened(ReadableArray args) {
        this.impl.registerForNotificationOpened(args);
    }

    @ReactMethod
    public void askForNotificationPermission(ReadableArray args) {
        this.impl.askForNotificationPermission(args);
    }

    @ReactMethod
    public void userData_setProperty(ReadableArray args, Promise promise) {
        this.impl.userData_setProperty(args, promise);
    }

    @ReactMethod
    public void userData_increment(ReadableArray args, Promise promise) {
        this.impl.userData_increment(args, promise);
    }

    @ReactMethod
    public void userData_incrementBy(ReadableArray args, Promise promise) {
        this.impl.userData_incrementBy(args, promise);
    }

    @ReactMethod
    public void userData_multiply(ReadableArray args, Promise promise) {
        this.impl.userData_multiply(args, promise);
    }

    @ReactMethod
    public void userData_saveMax(ReadableArray args, Promise promise) {
        this.impl.userData_saveMax(args, promise);
    }

    @ReactMethod
    public void userData_saveMin(ReadableArray args, Promise promise) {
        this.impl.userData_saveMin(args, promise);
    }

    @ReactMethod
    public void userData_setOnce(ReadableArray args, Promise promise) {
        this.impl.userData_setOnce(args, promise);
    }

    @ReactMethod
    public void userData_pushUniqueValue(ReadableArray args, Promise promise) {
        this.impl.userData_pushUniqueValue(args, promise);
    }

    @ReactMethod
    public void userData_pushValue(ReadableArray args, Promise promise) {
        this.impl.userData_pushValue(args, promise);
    }

    @ReactMethod
    public void userData_pullValue(ReadableArray args, Promise promise) {
        this.impl.userData_pullValue(args, promise);
    }

    @ReactMethod
    public void userDataBulk_setUserProperties(ReadableMap userData, Promise promise) {
        this.impl.userDataBulk_setUserProperties(userData, promise);
    }

    @ReactMethod
    public void userDataBulk_save(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_save(args, promise);
    }

    @ReactMethod
    public void userDataBulk_setProperty(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_setProperty(args, promise);
    }

    @ReactMethod
    public void userDataBulk_increment(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_increment(args, promise);
    }

    @ReactMethod
    public void userDataBulk_incrementBy(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_incrementBy(args, promise);
    }

    @ReactMethod
    public void userDataBulk_multiply(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_multiply(args, promise);
    }

    @ReactMethod
    public void userDataBulk_saveMax(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_saveMax(args, promise);
    }

    @ReactMethod
    public void userDataBulk_saveMin(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_saveMin(args, promise);
    }

    @ReactMethod
    public void userDataBulk_setOnce(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_setOnce(args, promise);
    }

    @ReactMethod
    public void userDataBulk_pushUniqueValue(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_pushUniqueValue(args, promise);
    }

    @ReactMethod
    public void userDataBulk_pushValue(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_pushValue(args, promise);
    }

    @ReactMethod
    public void userDataBulk_pullValue(ReadableArray args, Promise promise) {
        this.impl.userDataBulk_pullValue(args, promise);
    }

    @ReactMethod
    public void giveConsent(ReadableArray featureNames) {
        this.impl.giveConsent(featureNames);
    }

    
    @ReactMethod
    public void giveAllConsent() {
        this.impl.giveAllConsent();
    }

    @ReactMethod
    public void removeAllConsent() {
        this.impl.removeAllConsent();
    }

    @ReactMethod
    public void removeConsent(ReadableArray featureNames) {
        this.impl.removeConsent(featureNames);
    }

    @ReactMethod
    public void remoteConfigUpdate(ReadableArray args, final Callback myCallback) {
        this.impl.remoteConfigUpdate(args, myCallback);
    }

    @ReactMethod
    public void updateRemoteConfigForKeysOnly(ReadableArray args, final Callback myCallback) {
        this.impl.updateRemoteConfigForKeysOnly(args, myCallback);
    }

    @ReactMethod
    public void updateRemoteConfigExceptKeys(ReadableArray args, final Callback myCallback) {
        this.impl.updateRemoteConfigExceptKeys(args, myCallback);
    }

    @ReactMethod
    public void getRemoteConfigValueForKey(ReadableArray args, final Callback myCallback) {
        this.impl.getRemoteConfigValueForKey(args, myCallback);
    }

    @ReactMethod
    public void remoteConfigClearValues(Promise promise) {
        this.impl.remoteConfigClearValues(promise);
    }

    @ReactMethod
    public void showStarRating(ReadableArray args, final Callback callback) {
        this.impl.showStarRating(args, callback);
    }

    @ReactMethod
    public void presentRatingWidgetWithID(ReadableArray args) {
        this.impl.presentRatingWidgetWithID(args);
    }

    @ReactMethod
    public void presentNPS(ReadableArray args) {
        this.impl.presentNPS(args);
    }

    @ReactMethod
    public void presentSurvey(ReadableArray args) {
        this.impl.presentSurvey(args);
    }

    @ReactMethod
    public void presentRating(ReadableArray args) {
        this.impl.presentRating(args);
    }

    @ReactMethod
    public void getFeedbackWidgets(final Promise promise) {
        this.impl.getFeedbackWidgets(promise);
    }


    @ReactMethod
    public void getFeedbackWidgetData(ReadableArray args, final Promise promise) {
        this.impl.getFeedbackWidgetData(args, promise);
    }
    @ReactMethod
    public void reportFeedbackWidgetManually(ReadableArray args, final Promise promise) {
        this.impl.reportFeedbackWidgetManually(args, promise);
    }

    @ReactMethod
    public void getAvailableFeedbackWidgets(final Promise promise) {
        this.impl.getAvailableFeedbackWidgets(promise);
    }

    @ReactMethod
    public void presentFeedbackWidget(ReadableArray args, final Promise promise) {
        this.impl.presentFeedbackWidget(args, promise);
    }

    @ReactMethod
    public void replaceAllAppKeysInQueueWithCurrentAppKey() {
        this.impl.replaceAllAppKeysInQueueWithCurrentAppKey();
    }

    @ReactMethod
    public void removeDifferentAppKeysFromQueue() {
        this.impl.removeDifferentAppKeysFromQueue();
    }

    /**
     * Sends the requests to another server from now on.
     *
     * @param args the new server URL at index 0
     */
    @ReactMethod
    public void changeServerUrl(ReadableArray args) {
        this.impl.changeServerUrl(args);
    }

    /**
     * Reports to another app from now on.
     *
     * @param args the app key of the new app at index 0
     */
    @ReactMethod
    public void changeAppKey(ReadableArray args) {
        this.impl.changeAppKey(args);
    }

    /**
     * Deletes the stored requests and the recorded events that are not in a request yet.
     */
    @ReactMethod
    public void flushQueues() {
        this.impl.flushQueues();
    }

    /**
     * Packs the recorded events into a request and starts sending the stored requests now.
     */
    @ReactMethod
    public void attemptToSendStoredRequests() {
        this.impl.attemptToSendStoredRequests();
    }

    @ReactMethod
    public void setEventSendThreshold(ReadableArray args) {
        this.impl.setEventSendThreshold(args);
    }

    @ReactMethod
    public void addCustomNetworkRequestHeaders(ReadableArray args) {
        this.impl.addCustomNetworkRequestHeaders(args);
    }

    @ReactMethod
    public void startTrace(ReadableArray args) {
        this.impl.startTrace(args);
    }

    @ReactMethod
    public void cancelTrace(ReadableArray args) {
        this.impl.cancelTrace(args);
    }

    @ReactMethod
    public void clearAllTraces(ReadableArray args) {
        this.impl.clearAllTraces(args);
    }

    @ReactMethod
    public void endTrace(ReadableArray args) {
        this.impl.endTrace(args);
    }

    @ReactMethod
    public void recordNetworkTrace(ReadableArray args) {
        this.impl.recordNetworkTrace(args);
    }

    @ReactMethod
    public void recordIndirectAttribution(ReadableArray args) {
        this.impl.recordIndirectAttribution(args);
    }

    @ReactMethod
    public void recordDirectAttribution(ReadableArray args) {
        this.impl.recordDirectAttribution(args);
    }

    @ReactMethod
    public void appLoadingFinished() {
        this.impl.appLoadingFinished();
    }

    @ReactMethod
    public void enableRequestCapture(Promise promise) {
        this.impl.enableRequestCapture(promise);
    }

    @ReactMethod
    public void getCapturedRequests(Promise promise) {
        this.impl.getCapturedRequests(promise);
    }

    @ReactMethod
    public void getRequestQueue(Promise promise) {
        this.impl.getRequestQueue(promise);
    }

    @ReactMethod
    public void getEventQueue(Promise promise) {
        this.impl.getEventQueue(promise);
    }

    @ReactMethod
    public void halt(Promise promise) {
        this.impl.halt(promise);
    }

    @ReactMethod
    public void enterContentZone() {
        this.impl.enterContentZone();
    }

    @ReactMethod
    public void refreshContentZone() {
        this.impl.refreshContentZone();
    }

    @ReactMethod
    public void startSessionReplay() {
        this.impl.startSessionReplay();
    }

    @ReactMethod
    public void stopSessionReplay() {
        this.impl.stopSessionReplay();
    }

    @ReactMethod
    public void sendSessionReplayRecording(String reason, Promise promise) {
        this.impl.sendSessionReplayRecording(reason, promise);
    }

    @ReactMethod
    public void previewContent(ReadableArray args) {
        this.impl.previewContent(args);
    }

    @ReactMethod
    public void exitContentZone() {
        this.impl.exitContentZone();
    }

    @ReactMethod
    public void setID(String newDeviceID) {
        this.impl.setID(newDeviceID);
    }

    @ReactMethod
    public void setCustomMetrics(ReadableArray args) {
        this.impl.setCustomMetrics(args);
    }

    @ReactMethod
    public void addListener(String eventType) {
        this.impl.addListener(eventType);
    }

    @ReactMethod
    public void removeListeners(double id) {
        this.impl.removeListeners(id);
    }
}