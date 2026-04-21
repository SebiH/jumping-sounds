"use client"

import { useState, useCallback, useRef, useEffect } from "react"

export interface JumpData {
  id: number
  height: number // in centimeters
  airTime: number // in milliseconds
  peakAcceleration: number // max G-force during takeoff
  timestamp: number
}

interface JumpDetectionState {
  isInAir: boolean
  takeoffTime: number | null
  peakAcceleration: number
}

const GRAVITY = 9.81
const FREEFALL_THRESHOLD = 0.4 // Below this G-force, consider it freefall
const LANDING_THRESHOLD = 1.3 // Above this G-force, consider it landing
const MIN_AIRTIME_MS = 80 // Minimum air time to count as a jump
const MAX_AIRTIME_MS = 2000 // Maximum reasonable air time
const STEP_THRESHOLD = 1.25 // G-force spike (without freefall) that indicates a footstep
const MIN_STEP_INTERVAL_MS = 300 // Minimum time between detected steps
const JUMP_COOLDOWN_MS = 600 // Ignore step detection this long after a jump landing

export interface StepData {
  id: number
  timestamp: number
}

export function useJumpDetection() {
  const [jumps, setJumps] = useState<JumpData[]>([])
  const [currentJump, setCurrentJump] = useState<JumpDetectionState>({
    isInAir: false,
    takeoffTime: null,
    peakAcceleration: 0,
  })
  const [isDetecting, setIsDetecting] = useState(false)
  const [lastJump, setLastJump] = useState<JumpData | null>(null)
  const [lastStep, setLastStep] = useState<StepData | null>(null)

  const jumpIdRef = useRef(0)
  const stepIdRef = useRef(0)
  const lastStepTimeRef = useRef(0)
  const lastJumpTimeRef = useRef(0)
  const stateRef = useRef<JumpDetectionState>(currentJump)
  
  useEffect(() => {
    stateRef.current = currentJump
  }, [currentJump])

  const calculateJumpHeight = (airTimeMs: number): number => {
    // Using physics: h = (1/2) * g * (t/2)^2
    // We divide air time by 2 because the jump consists of going up and coming down
    // Height is for the upward portion only
    const halfTimeSeconds = airTimeMs / 1000 / 2
    const heightMeters = 0.5 * GRAVITY * Math.pow(halfTimeSeconds, 2)
    return Math.round(heightMeters * 100) // Convert to cm
  }

  const processAccelerometerData = useCallback(
    (x: number, y: number, z: number) => {
      if (!isDetecting) return

      // Calculate total acceleration magnitude
      const magnitude = Math.sqrt(x * x + y * y + z * z)
      const gForce = magnitude / GRAVITY

      const state = stateRef.current
      const now = Date.now()

      if (!state.isInAir) {
        // Looking for takeoff - detect freefall
        if (gForce < FREEFALL_THRESHOLD) {
          setCurrentJump({
            isInAir: true,
            takeoffTime: now,
            peakAcceleration: gForce,
          })
        } else if (
          gForce > STEP_THRESHOLD &&
          now - lastStepTimeRef.current > MIN_STEP_INTERVAL_MS &&
          now - lastJumpTimeRef.current > JUMP_COOLDOWN_MS
        ) {
          // Step detected: G-force spike with no freefall phase
          lastStepTimeRef.current = now
          setLastStep({ id: ++stepIdRef.current, timestamp: now })
        }
      } else {
        // In the air - looking for landing
        if (state.takeoffTime) {
          const airTime = now - state.takeoffTime

          // Check for landing (high G-force impact)
          if (gForce > LANDING_THRESHOLD && airTime > MIN_AIRTIME_MS) {
            if (airTime < MAX_AIRTIME_MS) {
              const height = calculateJumpHeight(airTime)
              const newJump: JumpData = {
                id: ++jumpIdRef.current,
                height,
                airTime,
                peakAcceleration: Math.max(state.peakAcceleration, gForce),
                timestamp: now,
              }
              setJumps((prev) => [newJump, ...prev].slice(0, 20)) // Keep last 20 jumps
              setLastJump(newJump)
            }

            lastJumpTimeRef.current = now

            // Reset state
            setCurrentJump({
              isInAir: false,
              takeoffTime: null,
              peakAcceleration: 0,
            })
          } else if (airTime > MAX_AIRTIME_MS) {
            // Timeout - reset without recording
            setCurrentJump({
              isInAir: false,
              takeoffTime: null,
              peakAcceleration: 0,
            })
          } else {
            // Still in air - track peak acceleration
            setCurrentJump((prev) => ({
              ...prev,
              peakAcceleration: Math.min(prev.peakAcceleration, gForce),
            }))
          }
        }
      }
    },
    [isDetecting]
  )

  const startDetection = useCallback(() => {
    setIsDetecting(true)
    setCurrentJump({
      isInAir: false,
      takeoffTime: null,
      peakAcceleration: 0,
    })
  }, [])

  const stopDetection = useCallback(() => {
    setIsDetecting(false)
    setCurrentJump({
      isInAir: false,
      takeoffTime: null,
      peakAcceleration: 0,
    })
  }, [])

  const clearJumps = useCallback(() => {
    setJumps([])
    setLastJump(null)
    jumpIdRef.current = 0
  }, [])

  const stats = {
    totalJumps: jumps.length,
    bestHeight: jumps.length > 0 ? Math.max(...jumps.map((j) => j.height)) : 0,
    averageHeight:
      jumps.length > 0
        ? Math.round(jumps.reduce((sum, j) => sum + j.height, 0) / jumps.length)
        : 0,
    bestAirTime: jumps.length > 0 ? Math.max(...jumps.map((j) => j.airTime)) : 0,
  }

  return {
    jumps,
    lastJump,
    lastStep,
    currentJump,
    isDetecting,
    stats,
    processAccelerometerData,
    startDetection,
    stopDetection,
    clearJumps,
  }
}
