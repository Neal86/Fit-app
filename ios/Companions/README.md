# Apple companions — source prepared; Xcode integration and device QA pending

SwiftUI/WidgetKit quick-launch widget and WatchConnectivity workout companion source. No Watch health metrics are collected. The phone remains authoritative: incoming set completion is checked against the current active session and next set, and opt-in is required. No background commands are queued. The watch requires a reachable iPhone.

A Mac is required to integrate, build, sign and test these targets. The Windows environment has no Xcode; targets are deliberately not embedded in the shipping Xcode project before Mac verification.

1. Open ios/App/App.xcodeproj after npm run build and npx cap sync ios.
2. Add StudioAppleActions.swift to the iPhone App target and use OkiFitBridgeController() instead of CAPBridgeViewController() in SceneDelegate.swift.
3. Add Widget Extension target OkiFitWidget, bundle ID com.okimonkey.okifit.widget, iOS 16+, use QuickWidget.swift instead of template, keep generated Info.plist and extension embedding.
4. Add Watch App target for the existing iOS app, bundle ID com.okimonkey.okifit.watchkitapp, watchOS 10+, use WatchApp.swift instead of template. Keep Xcode-generated companion metadata, embedding and signing. Verify the iPhone app contains the watch app in its Watch directory.
5. Assign existing Apple developer team to each target and build for simulator and paired physical devices. No HealthKit write permission: this companion is a workout control surface, not a health-data collector.
6. Test widget Today/Train/Food links, paired watch opt-in, set display, rest timer, completion acknowledgement, repeated/stale commands, unreachable phone, opt-out. Confirm phone record changes; queued reply alone is not success.
7. Do not mark iOS widget or Apple Watch released until native targets are integrated and tests pass.
