"use client"

import { useEffect } from "react"
import { useIMUSensors } from "@/hooks/use-imu-sensors"
import { useWakeLock } from "@/hooks/use-wake-lock"
import { DeviceOrientation3D } from "./device-orientation-3d"
import { SensorChart } from "./sensor-chart"
import { SensorValues } from "./sensor-values"
import { JumpDetector } from "./jump-detector"
import { Button } from "@/components/ui/button"
import { Play, Square, Smartphone, AlertTriangle, Monitor, MonitorOff } from "lucide-react"

export function IMUDashboard() {
  const {
    isSupported,
    isActive,
    permissionStatus,
    currentData,
    history,
    startSensors,
    stopSensors,
  } = useIMUSensors()

  const {
    isSupported: isWakeLockSupported,
    isLocked: isWakeLockActive,
    requestWakeLock,
    releaseWakeLock,
  } = useWakeLock()

  // Auto-manage wake lock based on recording state
  useEffect(() => {
    if (isActive && isWakeLockSupported) {
      requestWakeLock()
    } else {
      releaseWakeLock()
    }
  }, [isActive, isWakeLockSupported, requestWakeLock, releaseWakeLock])

  if (!isSupported) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-card p-8 text-center">
        <AlertTriangle className="mb-4 h-12 w-12 text-amber-500" />
        <h2 className="mb-2 text-xl font-semibold text-foreground">Sensors Not Supported</h2>
        <p className="max-w-md text-muted-foreground">
          Your device or browser doesn&apos;t support the DeviceMotion or DeviceOrientation APIs.
          Please try accessing this page from a smartphone with a modern browser.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-full ${
              isActive ? "bg-emerald-500/20" : "bg-secondary"
            }`}
          >
            <Smartphone
              className={`h-5 w-5 ${isActive ? "text-emerald-500" : "text-muted-foreground"}`}
            />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">IMU Sensors</h2>
            <p className="text-sm text-muted-foreground">
              {isActive ? "Recording sensor data..." : "Ready to start"}
            </p>
            {isActive && (
              <div className="mt-1 flex items-center gap-1.5 text-xs">
                {isWakeLockActive ? (
                  <>
                    <Monitor className="h-3 w-3 text-emerald-500" />
                    <span className="text-emerald-500">Screen stays on</span>
                  </>
                ) : (
                  <>
                    <MonitorOff className="h-3 w-3 text-amber-500" />
                    <span className="text-amber-500">Screen may turn off</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {!isActive ? (
            <Button onClick={startSensors} className="gap-2">
              <Play className="h-4 w-4" />
              Start Recording
            </Button>
          ) : (
            <Button onClick={stopSensors} variant="destructive" className="gap-2">
              <Square className="h-4 w-4" />
              Stop
            </Button>
          )}
        </div>
      </div>

      {permissionStatus === "denied" && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4">
          <p className="text-sm text-amber-500">
            Sensor permission was denied. Please enable motion sensor access in your browser/device
            settings and reload the page.
          </p>
        </div>
      )}

      {/* 3D Orientation & Current Values */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">
            Device Orientation (3D)
          </h3>
          <div className="flex justify-center">
            <DeviceOrientation3D
              alpha={currentData.orientation.alpha}
              beta={currentData.orientation.beta}
              gamma={currentData.orientation.gamma}
            />
          </div>
        </div>

        <div className="space-y-4">
          <SensorValues
            title="Accelerometer"
            values={currentData.accelerometer}
            unit="m/s²"
          />
          <SensorValues
            title="Gyroscope (Rotation Rate)"
            values={currentData.gyroscope}
            unit="°/s"
          />
          <SensorValues
            title="Device Orientation"
            values={currentData.orientation}
            unit="°"
          />
        </div>
      </div>

      {/* Jump Detection */}
      <div className="rounded-lg border border-border bg-card p-4">
        <JumpDetector
          accelerometer={currentData.accelerometer}
          isRecording={isActive}
        />
      </div>

      {/* Real-time Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <SensorChart
            data={history.accelerometer}
            title="Accelerometer (with gravity)"
            unit="m/s²"
          />
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <SensorChart
            data={history.gyroscope}
            title="Gyroscope (Rotation Rate)"
            unit="°/s"
          />
        </div>
      </div>

      {/* Info */}
      <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">About IMU Sensors</p>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>
            <strong>Accelerometer:</strong> Measures acceleration forces including gravity (X, Y, Z
            axes in m/s²)
          </li>
          <li>
            <strong>Gyroscope:</strong> Measures rotation rate around each axis (degrees per second)
          </li>
          <li>
            <strong>Orientation:</strong> Alpha (compass direction), Beta (front/back tilt), Gamma
            (left/right tilt)
          </li>
        </ul>
      </div>
    </div>
  )
}
