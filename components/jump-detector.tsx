"use client"

import { useEffect, useRef, useState } from "react"
import { useJumpDetection, type JumpData } from "@/hooks/use-jump-detection"
import { useAnimalSounds, type AnimalType } from "@/hooks/use-animal-sounds"
import { Button } from "@/components/ui/button"
import { ArrowUp, Trash2, Trophy, Clock, TrendingUp, Activity, Volume2, VolumeX } from "lucide-react"

interface JumpDetectorProps {
  accelerometer: { x: number; y: number; z: number }
  isRecording: boolean
}

export function JumpDetector({ accelerometer, isRecording }: JumpDetectorProps) {
  const {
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
  } = useJumpDetection()

  const { playAnimalSound, playWalkingSound, setEnabled, initAudio, startKeepAlive, stopKeepAlive, isKeepAliveActive, selectedAnimal, setSelectedAnimal, soundMode, setSoundMode } = useAnimalSounds()
  const [soundEnabled, setSoundEnabled] = useState(true)
  const lastJumpIdRef = useRef<number | null>(null)
  const lastStepIdRef = useRef<number | null>(null)

  // Start/stop audio keepalive when recording changes
  useEffect(() => {
    if (isRecording && soundEnabled) {
      initAudio()
      startKeepAlive()
    } else {
      stopKeepAlive()
    }
  }, [isRecording, soundEnabled, initAudio, startKeepAlive, stopKeepAlive])

  // Process accelerometer data when it changes
  useEffect(() => {
    if (isRecording && isDetecting) {
      processAccelerometerData(accelerometer.x, accelerometer.y, accelerometer.z)
    }
  }, [accelerometer, isRecording, isDetecting, processAccelerometerData])

  // Auto-start/stop detection when recording state changes
  useEffect(() => {
    if (isRecording && !isDetecting) {
      startDetection()
    } else if (!isRecording && isDetecting) {
      stopDetection()
    }
  }, [isRecording, isDetecting, startDetection, stopDetection])

  // Play animal sound when a new jump is detected
  useEffect(() => {
    if (lastJump && lastJump.id !== lastJumpIdRef.current) {
      lastJumpIdRef.current = lastJump.id
      playAnimalSound(lastJump.height)
    }
  }, [lastJump, playAnimalSound])

  // Play soft walking sound on each detected step
  useEffect(() => {
    if (lastStep && lastStep.id !== lastStepIdRef.current) {
      lastStepIdRef.current = lastStep.id
      playWalkingSound()
    }
  }, [lastStep, playWalkingSound])

  // Toggle sound
  const toggleSound = () => {
    const newState = !soundEnabled
    setSoundEnabled(newState)
    setEnabled(newState)
    // Initialize audio context on user interaction
    if (newState) {
      initAudio()
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-full ${
              currentJump.isInAir
                ? "animate-pulse bg-amber-500/20"
                : isDetecting
                  ? "bg-emerald-500/20"
                  : "bg-secondary"
            }`}
          >
            <ArrowUp
              className={`h-5 w-5 transition-transform ${
                currentJump.isInAir
                  ? "text-amber-500 -translate-y-1"
                  : isDetecting
                    ? "text-emerald-500"
                    : "text-muted-foreground"
              }`}
            />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Jump Detection</h3>
            <p className="text-sm text-muted-foreground">
              {currentJump.isInAir
                ? "In the air!"
                : isDetecting
                  ? "Waiting for jump..."
                  : "Start recording to detect jumps"}
            </p>
            {isKeepAliveActive && (
              <p className="text-xs text-emerald-500">Audio keepalive active</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSound}
            className={`gap-1.5 ${soundEnabled ? "text-emerald-500" : "text-muted-foreground"}`}
            title={soundEnabled ? "Mute sounds" : "Enable sounds"}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          {jumps.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearJumps} className="gap-1.5 text-muted-foreground">
              <Trash2 className="h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Animal Sound Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Sound:</span>
        {(["frog", "duck", "dog", "cat", "random"] as AnimalType[]).map((animal) => (
          <Button
            key={animal}
            variant={selectedAnimal === animal ? "default" : "outline"}
            size="sm"
            onClick={() => {
              initAudio()
              setSelectedAnimal(animal)
            }}
            className="capitalize"
          >
            {animal === "frog" && "Frog"}
            {animal === "duck" && "Duck"}
            {animal === "dog" && "Dog"}
            {animal === "cat" && "Cat"}
            {animal === "random" && "Random Mix"}
          </Button>
        ))}
      </div>

      {/* Sound Mode Toggle */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Style:</span>
        <Button
          variant={soundMode === "cartoon" ? "default" : "outline"}
          size="sm"
          onClick={() => { initAudio(); setSoundMode("cartoon") }}
        >
          Cartoon
        </Button>
        <Button
          variant={soundMode === "realistic" ? "default" : "outline"}
          size="sm"
          onClick={() => { initAudio(); setSoundMode("realistic") }}
        >
          Realistic
        </Button>
      </div>

      {/* Last Jump Display */}
      {lastJump && (
        <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-6">
          <div className="absolute -right-4 -top-4 text-[120px] font-bold leading-none text-emerald-500/10">
            {lastJump.height}
          </div>
          <div className="relative">
            <p className="text-sm font-medium text-emerald-500">Last Jump</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-5xl font-bold text-foreground">{lastJump.height}</span>
              <span className="text-xl text-muted-foreground">cm</span>
            </div>
            <div className="mt-3 flex gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {lastJump.airTime} ms air time
              </span>
              <span className="flex items-center gap-1">
                <Activity className="h-3.5 w-3.5" />
                {lastJump.peakAcceleration.toFixed(1)}G peak
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      {stats.totalJumps > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            icon={<TrendingUp className="h-4 w-4" />}
            label="Total Jumps"
            value={stats.totalJumps.toString()}
          />
          <StatCard
            icon={<Trophy className="h-4 w-4 text-amber-500" />}
            label="Best Height"
            value={`${stats.bestHeight} cm`}
            highlight
          />
          <StatCard
            icon={<ArrowUp className="h-4 w-4" />}
            label="Avg Height"
            value={`${stats.averageHeight} cm`}
          />
          <StatCard
            icon={<Clock className="h-4 w-4" />}
            label="Best Air Time"
            value={`${stats.bestAirTime} ms`}
          />
        </div>
      )}

      {/* Jump History */}
      {jumps.length > 0 && (
        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h4 className="text-sm font-medium text-foreground">Jump History</h4>
          </div>
          <div className="max-h-[240px] overflow-y-auto">
            {jumps.map((jump, index) => (
              <JumpHistoryItem
                key={jump.id}
                jump={jump}
                isBest={jump.height === stats.bestHeight}
                rank={index + 1}
              />
            ))}
          </div>
        </div>
      )}

      {/* Test Sound Buttons */}
      <div className="rounded-lg border border-border bg-card p-4">
        <h4 className="mb-3 text-sm font-medium text-foreground">Test Sounds ({selectedAnimal === "random" ? "Random" : selectedAnimal.charAt(0).toUpperCase() + selectedAnimal.slice(1)})</h4>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              initAudio()
              playAnimalSound(3)
            }}
          >
            Tiny (3cm)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              initAudio()
              playAnimalSound(10)
            }}
          >
            Small (10cm)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              initAudio()
              playAnimalSound(20)
            }}
          >
            Medium (20cm)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              initAudio()
              playAnimalSound(35)
            }}
          >
            Large (35cm)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              initAudio()
              playAnimalSound(50)
            }}
          >
            Huge (50cm)
          </Button>
        </div>
      </div>

      {/* Empty State */}
      {jumps.length === 0 && isDetecting && (
        <div className="rounded-lg border border-dashed border-border bg-card/50 p-8 text-center">
          <ArrowUp className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            Hold your phone and jump! The sensor will detect your jumps and calculate the height.
          </p>
          <p className="mt-1 text-xs text-muted-foreground/70">
            For best results, hold your phone firmly against your body.
          </p>
        </div>
      )}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  highlight = false,
}: {
  icon: React.ReactNode
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-lg border p-3 ${
        highlight ? "border-amber-500/30 bg-amber-500/5" : "border-border bg-card"
      }`}
    >
      <div className="flex items-center gap-1.5 text-muted-foreground">{icon}</div>
      <p className="mt-1.5 text-lg font-semibold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function JumpHistoryItem({
  jump,
  isBest,
  rank,
}: {
  jump: JumpData
  isBest: boolean
  rank: number
}) {
  const timeAgo = getTimeAgo(jump.timestamp)

  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
          isBest ? "bg-amber-500/20 text-amber-500" : "bg-secondary text-muted-foreground"
        }`}
      >
        {isBest ? <Trophy className="h-4 w-4" /> : rank}
      </div>
      <div className="flex-1">
        <div className="flex items-baseline gap-1">
          <span className="font-semibold text-foreground">{jump.height}</span>
          <span className="text-sm text-muted-foreground">cm</span>
        </div>
        <p className="text-xs text-muted-foreground">{timeAgo}</p>
      </div>
      <div className="text-right text-sm text-muted-foreground">
        <div>{jump.airTime} ms</div>
        <div className="text-xs">{jump.peakAcceleration.toFixed(1)}G</div>
      </div>
    </div>
  )
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 5) return "Just now"
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.floor(minutes / 60)}h ago`
}
