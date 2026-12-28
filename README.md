[![Codacy Badge](https://api.codacy.com/project/badge/Grade/2d691b48780b440d915a0cfa059474b1)](https://app.codacy.com/gh/Countly/countly-sdk-react-native-bridge?utm_source=github.com&utm_medium=referral&utm_content=Countly/countly-sdk-react-native-bridge&utm_campaign=Badge_Grade)

# Countly React Native Bridge SDK
This repository contains the Countly React Native Bridge SDK, which can be integrated into React Native mobile applications. The Countly React Native Bridge SDK is intended to be used with [Countly Lite](https://countly.com/lite) or [Countly Enterprise](https://count.ly/product).

## What is Countly?
[Countly](https://count.ly) is a product analytics solution and innovation enabler that helps teams track product performance and customer journey and behavior across [mobile](https://count.ly/mobile-analytics), [web](https://count.ly/web-analytics),
and [desktop](https://count.ly/desktop-analytics) applications. [Ensuring privacy by design](https://count.ly/privacy-by-design), Countly allows you to innovate and enhance your products to provide personalized and customized customer experiences, and meet key business and revenue goals.

Track, measure, and take action - all without leaving Countly.

* **Questions or feature requests?** [Join the Countly Community on Discord](https://discord.gg/countly)
* **Looking for the Countly Server?** [Countly Lite repository](https://github.com/Countly/countly-server)
* **Looking for other Countly SDKs?** [An overview of all Countly SDKs for mobile, web and desktop](https://support.count.ly/hc/en-us/articles/360037236571-Downloading-and-Installing-SDKs#officially-supported-sdks)

## Integrating Countly SDK in your projects

For a detailed description on how to use this SDK [check out our documentation](https://support.count.ly/hc/en-us/articles/360037813231-React-Native-Bridge-).

For information about how to add the SDK to your project, please check [this section of the documentation](https://support.count.ly/hc/en-us/articles/360037813231-React-Native-Bridge-#adding-the-sdk-to-the-project).

You can find minimal SDK integration information for your project in [this section of the documentation](https://support.count.ly/hc/en-us/articles/360037813231-React-Native-Bridge-#minimal-setup).

For an example integration of this SDK, you can have a look at the [example app](https://github.com/Countly/countly-sdk-react-native-bridge/tree/master/example).

This SDK supports the following features:
* [Analytics](https://support.count.ly/hc/en-us/articles/4431589003545-Analytics)
* [Push Notifications](https://support.count.ly/hc/en-us/articles/4405405459225-Push-Notifications)
* [User Profiles](https://support.count.ly/hc/en-us/articles/4403281285913-User-Profiles)
* [Crash Reports](https://support.count.ly/hc/en-us/articles/4404213566105-Crashes-Errors)
* [A/B Testing](https://support.count.ly/hc/en-us/articles/4416496362393-A-B-Testing-)
* [Performance Monitoring](https://support.count.ly/hc/en-us/articles/4734457847705-Performance)
* [Feedback Widgets](https://support.count.ly/hc/en-us/articles/4652903481753-Feedback-Surveys-NPS-and-Ratings-)

### Session Replay

Session Replay (experimental) records what the screens of the app show as boxes, colors and text, never as pictures of the screen, together with touches. Typed text is never recorded. The SDK behavior settings on your server decide which recordings are made. Add its native library to the app:

* Android, in `android/gradle.properties`: `countlySessionReplay=true`
* iOS, in `ios/Podfile`, inside the app's target, followed by `pod install`:

```ruby
pod 'CountlyReactNative/SessionReplay', :path => '../node_modules/countly-sdk-react-native-bridge'
```

Turn it on and give its consent, which is needed also when consent is not required:

```JS
config.sessionReplay.enable(); // add .enableTextMasking() to record placeholders in place of every text
config.giveConsent([Countly.CountlyFeatureNames.sessionReplay /* and the others the app asks for */]);
```

When consent is required, the taps a Behaviour study records also need the "clicks" consent.

After init, `Countly.sessionReplay.stop()` and `Countly.sessionReplay.start()` pause and resume it, and `Countly.sessionReplay.sendRecording("payment_declined")` sends the last seconds of the screen as a recording.

Hide a part of a screen. With the new architecture this needs React Native 0.74 or newer:

```JSX
import { SessionReplayMask, SessionReplayBlock } from "countly-sdk-react-native-bridge/SessionReplayViews";

const Card = () => (
    <View>
        {/* its texts become placeholders */}
        <SessionReplayMask><Text>{cardNumber}</Text></SessionReplayMask>
        {/* it becomes one empty box */}
        <SessionReplayBlock><Avatar /></SessionReplayBlock>
    </View>
);
```

A `Modal` opens in a window of its own, so put `SessionReplayMask` or `SessionReplayBlock` inside the `Modal`, not around it.

In iOS apps with React Native's old architecture, texts are recorded as empty boxes.

## Acknowledgements

From 2014 to 2020 it was maintained by Trinisoft Technologies developers (trinisofttechnologies@gmail.com).

## Security
Security is very important to us. If you discover any issue regarding security, please disclose the information responsibly by sending an email to security@count.ly and **not by creating a GitHub issue**.

## Badges
If you like Countly, [why not use one of our badges](https://count.ly/brand-assets) and give a link back to us so others know about this wonderful platform?

<a href="https://count.ly/f/badge" rel="nofollow"><img style="width:145px;height:60px" src="https://count.ly/badges/dark.svg?v2" alt="Countly - Product Analytics" /></a>

```JS
<a href="https://count.ly/f/badge" rel="nofollow"><img style="width:145px;height:60px" src="https://count.ly/badges/dark.svg" alt="Countly - Product Analytics" /></a>
```

<a href="https://count.ly/f/badge" rel="nofollow"><img style="width:145px;height:60px" src="https://count.ly/badges/light.svg?v2" alt="Countly - Product Analytics" /></a>

```JS
<a href="https://count.ly/f/badge" rel="nofollow"><img style="width:145px;height:60px" src="https://count.ly/badges/light.svg" alt="Countly - Product Analytics" /></a>
```

## How can I help you with your efforts?
Glad you asked! For community support, feature requests, and engaging with the Countly Community, please join us at [our Discord Server](https://discord.gg/countly). We're excited to have you there!

Also, we are on [Twitter](https://twitter.com/gocountly) and [LinkedIn](https://www.linkedin.com/company/countly) if you would like to keep up with Countly related updates.
