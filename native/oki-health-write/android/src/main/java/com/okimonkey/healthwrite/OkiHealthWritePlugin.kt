package com.okimonkey.healthwrite

import android.util.Log
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/** Writes finished OkiFit workouts to Health Connect as an exercise session plus active calories. */
@CapacitorPlugin(name = "OkiHealthWrite")
class OkiHealthWritePlugin : Plugin() {
    private val scope = CoroutineScope(
        SupervisorJob() + Dispatchers.Main.immediate +
            CoroutineExceptionHandler { _, t -> Log.e(TAG, "health write failed", t) },
    )
    private val contract = PermissionController.createRequestPermissionResultContract()
    private val permissions = setOf(
        HealthPermission.getWritePermission(ExerciseSessionRecord::class),
        HealthPermission.getWritePermission(ActiveCaloriesBurnedRecord::class),
    )

    private fun available() = HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
    private fun client() = HealthConnectClient.getOrCreate(context)

    override fun handleOnDestroy() { scope.cancel(); super.handleOnDestroy() }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", available()))
    }

    @PluginMethod
    fun requestWorkoutAccess(call: PluginCall) {
        if (!available()) { call.resolve(JSObject().put("granted", false)); return }
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                if (granted.containsAll(permissions)) { call.resolve(JSObject().put("granted", true)); return@launch }
                startActivityForResult(call, contract.createIntent(context, permissions), "onPermissionResult")
            } catch (e: Exception) { call.reject(e.message ?: "Health Connect unavailable") }
        }
    }

    @ActivityCallback
    private fun onPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val granted = contract.parseResult(result.resultCode, result.data)
        call.resolve(JSObject().put("granted", granted.contains(HealthPermission.getWritePermission(ExerciseSessionRecord::class))))
    }

    @PluginMethod
    fun saveWorkout(call: PluginCall) {
        if (!available()) { call.resolve(JSObject().put("saved", false)); return }
        val id = call.getString("id").orEmpty()
        val start = parse(call.getString("startDate"))
        val end = parse(call.getString("endDate"))
        if (id.isEmpty() || start == null || end == null || !end.isAfter(start)) { call.reject("Invalid workout"); return }
        val kcal = (call.getDouble("kcal") ?: 0.0).coerceIn(0.0, 5000.0)
        val title = (call.getString("title") ?: "OkiFit workout").take(80)
        val type = exerciseType(call.getString("activity") ?: "strength")
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                val sessionPerm = HealthPermission.getWritePermission(ExerciseSessionRecord::class)
                if (!granted.contains(sessionPerm)) { call.resolve(JSObject().put("saved", false)); return@launch }
                val zone = ZoneId.systemDefault().rules
                val startOffset = zone.getOffset(start)
                val endOffset = zone.getOffset(end)
                // clientRecordId makes a retry update the same records instead of adding duplicates.
                val records = mutableListOf<Record>(
                    ExerciseSessionRecord(
                        startTime = start, startZoneOffset = startOffset,
                        endTime = end, endZoneOffset = endOffset,
                        metadata = Metadata.manualEntry(clientRecordId = "okifit-session-$id"),
                        exerciseType = type, title = title,
                    ),
                )
                if (kcal > 0 && granted.contains(HealthPermission.getWritePermission(ActiveCaloriesBurnedRecord::class))) {
                    records.add(
                        ActiveCaloriesBurnedRecord(
                            startTime = start, startZoneOffset = startOffset,
                            endTime = end, endZoneOffset = endOffset,
                            energy = Energy.kilocalories(kcal),
                            metadata = Metadata.manualEntry(clientRecordId = "okifit-kcal-$id"),
                        ),
                    )
                }
                client().insertRecords(records)
                call.resolve(JSObject().put("saved", true))
            } catch (e: Exception) { call.reject(e.message ?: "Could not save workout") }
        }
    }

    private fun parse(value: String?): Instant? = try { value?.let { Instant.parse(it) } } catch (e: Exception) { null }

    private fun exerciseType(value: String): Int = when (value) {
        "hiit" -> ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING
        "running" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
        "walking" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
        "cycling" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
        "yoga" -> ExerciseSessionRecord.EXERCISE_TYPE_YOGA
        "flexibility" -> ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING
        "core" -> ExerciseSessionRecord.EXERCISE_TYPE_CALISTHENICS
        "cardio" -> ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
        else -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
    }

    companion object { private const val TAG = "OkiHealthWrite" }
}
