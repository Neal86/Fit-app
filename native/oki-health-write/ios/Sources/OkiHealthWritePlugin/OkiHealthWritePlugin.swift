import Foundation
import Capacitor
import HealthKit

/// Writes finished OkiFit workouts to Apple Health as an HKWorkout with its active energy.
@objc(OkiHealthWritePlugin)
public class OkiHealthWritePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OkiHealthWritePlugin"
    public let jsName = "OkiHealthWrite"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestWorkoutAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWorkout", returnType: CAPPluginReturnPromise)
    ]

    private let store = HKHealthStore()
    private var energyType: HKQuantityType { HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)! }
    private var shareTypes: Set<HKSampleType> { [HKObjectType.workoutType(), energyType] }

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc func requestWorkoutAccess(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.resolve(["granted": false]); return }
        store.requestAuthorization(toShare: shareTypes, read: nil) { [weak self] _, error in
            guard let self = self else { return }
            if let error = error { call.reject(error.localizedDescription); return }
            call.resolve(["granted": self.store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized])
        }
    }

    @objc func saveWorkout(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.resolve(["saved": false]); return }
        guard let id = call.getString("id"), !id.isEmpty,
              let start = Self.parse(call.getString("startDate")),
              let end = Self.parse(call.getString("endDate")), end > start else {
            call.reject("Invalid workout"); return
        }
        let kcal = max(0, min(5000, call.getDouble("kcal") ?? 0))
        let title = String((call.getString("title") ?? "OkiFit workout").prefix(80))
        let activity = Self.activityType(call.getString("activity") ?? "strength")

        // Ask once if needed; HealthKit only shows the sheet for types not decided yet.
        store.requestAuthorization(toShare: shareTypes, read: nil) { [weak self] _, authError in
            guard let self = self else { return }
            if let authError = authError { call.reject(authError.localizedDescription); return }
            guard self.store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized else {
                call.resolve(["saved": false]); return
            }
            let config = HKWorkoutConfiguration()
            config.activityType = activity
            let builder = HKWorkoutBuilder(healthStore: self.store, configuration: config, device: .local())
            builder.beginCollection(withStart: start) { began, beginError in
                guard began else { call.reject(beginError?.localizedDescription ?? "Could not start workout"); return }
                let metadata: [String: Any] = [
                    HKMetadataKeyExternalUUID: id,
                    HKMetadataKeyWorkoutBrandName: "OkiFit",
                    "OkiFitTitle": title
                ]
                builder.addMetadata(metadata) { _, _ in
                    var samples: [HKSample] = []
                    if kcal > 0, self.store.authorizationStatus(for: self.energyType) == .sharingAuthorized {
                        samples.append(HKQuantitySample(type: self.energyType, quantity: HKQuantity(unit: .kilocalorie(), doubleValue: kcal), start: start, end: end))
                    }
                    builder.add(samples) { _, _ in
                        builder.endCollection(withEnd: end) { ended, endError in
                            guard ended else { call.reject(endError?.localizedDescription ?? "Could not end workout"); return }
                            builder.finishWorkout { workout, finishError in
                                if let finishError = finishError { call.reject(finishError.localizedDescription); return }
                                call.resolve(["saved": workout != nil])
                            }
                        }
                    }
                }
            }
        }
    }

    private static func parse(_ value: String?) -> Date? {
        guard let value = value else { return nil }
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: value) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: value)
    }

    private static func activityType(_ value: String) -> HKWorkoutActivityType {
        switch value {
        case "hiit": return .highIntensityIntervalTraining
        case "running": return .running
        case "walking": return .walking
        case "cycling": return .cycling
        case "yoga": return .yoga
        case "flexibility": return .flexibility
        case "core": return .coreTraining
        case "cardio": return .mixedCardio
        default: return .traditionalStrengthTraining
        }
    }
}
