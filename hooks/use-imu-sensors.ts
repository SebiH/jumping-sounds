"use client"

import { useState, useEffect, useCallback, useRef } from "react"

export interface SensorData {
  accelerometer: { x: number; y: number; z: number }
  gyroscope: { x: number; y: number; z: number }
  orientation: { alpha: number; beta: number; gamma: number }
  timestamp: number
}

export interface SensorHistory {
  accelerometer: Array<{ time: number; x: number; y: number; z: number }>
  gyroscope: Array<{ time: number; x: number; y: number; z: number }>
}

const MAX_HISTORY = 100

export function useIMUSensors() {
  const [isSupported, setIsSupported] = useState(true)
  const [isActive, setIsActive] = useState(false)
  const [permissionStatus, setPermissionStatus] = useState<"prompt" | "granted" | "denied">("prompt")
  const [currentData, setCurrentData] = useState<SensorData>({
    accelerometer: { x: 0, y: 0, z: 0 },
    gyroscope: { x: 0, y: 0, z: 0 },
    orientation: { alpha: 0, beta: 0, gamma: 0 },
    timestamp: Date.now(),
  })
  const [history, setHistory] = useState<SensorHistory>({
    accelerometer: [],
    gyroscope: [],
  })

  const startTimeRef = useRef<number>(Date.now())

  useEffect(() => {
    const hasMotion = typeof window !== "undefined" && "DeviceMotionEvent" in window
    const hasOrientation = typeof window !== "undefined" && "DeviceOrientationEvent" in window
    setIsSupported(hasMotion || hasOrientation)
  }, [])

  const handleMotion = useCallback((event: DeviceMotionEvent) => {
    const now = Date.now()
    const relativeTime = (now - startTimeRef.current) / 1000

    const acc = event.accelerationIncludingGravity || { x: 0, y: 0, z: 0 }
    const rot = event.rotationRate || { alpha: 0, beta: 0, gamma: 0 }

    const accelerometer = {
      x: acc.x ?? 0,
      y: acc.y ?? 0,
      z: acc.z ?? 0,
    }

    const gyroscope = {
      x: rot.alpha ?? 0,
      y: rot.beta ?? 0,
      z: rot.gamma ?? 0,
    }

    setCurrentData((prev) => ({
      ...prev,
      accelerometer,
      gyroscope,
      timestamp: now,
    }))

    setHistory((prev) => ({
      accelerometer: [
        ...prev.accelerometer.slice(-MAX_HISTORY + 1),
        { time: relativeTime, ...accelerometer },
      ],
      gyroscope: [
        ...prev.gyroscope.slice(-MAX_HISTORY + 1),
        { time: relativeTime, ...gyroscope },
      ],
    }))
  }, [])

  const handleOrientation = useCallback((event: DeviceOrientationEvent) => {
    setCurrentData((prev) => ({
      ...prev,
      orientation: {
        alpha: event.alpha ?? 0,
        beta: event.beta ?? 0,
        gamma: event.gamma ?? 0,
      },
      timestamp: Date.now(),
    }))
  }, [])

  const requestPermission = useCallback(async () => {
    try {
      // iOS 13+ requires explicit permission request
      if (
        typeof DeviceMotionEvent !== "undefined" &&
        typeof (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission === "function"
      ) {
        const motionPermission = await (DeviceMotionEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission()
        if (motionPermission !== "granted") {
          setPermissionStatus("denied")
          return false
        }
      }

      if (
        typeof DeviceOrientationEvent !== "undefined" &&
        typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission === "function"
      ) {
        const orientationPermission = await (DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission()
        if (orientationPermission !== "granted") {
          setPermissionStatus("denied")
          return false
        }
      }

      setPermissionStatus("granted")
      return true
    } catch {
      // Non-iOS devices don't need permission
      setPermissionStatus("granted")
      return true
    }
  }, [])

  const startSensors = useCallback(async () => {
    const hasPermission = await requestPermission()
    if (!hasPermission) return

    startTimeRef.current = Date.now()
    setHistory({ accelerometer: [], gyroscope: [] })

    window.addEventListener("devicemotion", handleMotion)
    window.addEventListener("deviceorientation", handleOrientation)
    setIsActive(true)
  }, [requestPermission, handleMotion, handleOrientation])

  const stopSensors = useCallback(() => {
    window.removeEventListener("devicemotion", handleMotion)
    window.removeEventListener("deviceorientation", handleOrientation)
    setIsActive(false)
  }, [handleMotion, handleOrientation])

  useEffect(() => {
    return () => {
      window.removeEventListener("devicemotion", handleMotion)
      window.removeEventListener("deviceorientation", handleOrientation)
    }
  }, [handleMotion, handleOrientation])

  return {
    isSupported,
    isActive,
    permissionStatus,
    currentData,
    history,
    startSensors,
    stopSensors,
  }
}
