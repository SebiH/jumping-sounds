"use client"

import { useCallback, useRef, useState, useEffect } from "react"

export function useWakeLock() {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const [isLocked, setIsLocked] = useState(false)
  const [isSupported, setIsSupported] = useState(false)

  useEffect(() => {
    setIsSupported("wakeLock" in navigator)
  }, [])

  const requestWakeLock = useCallback(async () => {
    if (!("wakeLock" in navigator)) {
      console.warn("[v0] Wake Lock API not supported")
      return false
    }

    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen")
      setIsLocked(true)

      wakeLockRef.current.addEventListener("release", () => {
        setIsLocked(false)
      })

      return true
    } catch (err) {
      console.warn("[v0] Wake lock request failed:", err)
      return false
    }
  }, [])

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release()
        wakeLockRef.current = null
        setIsLocked(false)
      } catch (err) {
        console.warn("[v0] Wake lock release failed:", err)
      }
    }
  }, [])

  // Re-acquire wake lock when page becomes visible again
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "visible" && isLocked && !wakeLockRef.current) {
        await requestWakeLock()
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [isLocked, requestWakeLock])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release()
      }
    }
  }, [])

  return {
    isSupported,
    isLocked,
    requestWakeLock,
    releaseWakeLock,
  }
}
