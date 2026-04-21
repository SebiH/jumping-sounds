"use client"

import { useCallback, useRef, useEffect, useState } from "react"

export type AnimalType = "frog" | "duck" | "dog" | "cat" | "random"

type JumpSize = "tiny" | "small" | "medium" | "large" | "huge"

function getJumpSize(heightCm: number): JumpSize {
  if (heightCm < 5) return "tiny"
  if (heightCm < 15) return "small"
  if (heightCm < 25) return "medium"
  if (heightCm < 40) return "large"
  return "huge"
}

// Sound parameters for each animal at different jump sizes
const SOUND_PARAMS = {
  frog: {
    tiny: { baseFreq: 350, sounds: 1, duration: 0.12, pitch: 1.3 },
    small: { baseFreq: 280, sounds: 2, duration: 0.15, pitch: 1.1 },
    medium: { baseFreq: 220, sounds: 2, duration: 0.2, pitch: 1.0 },
    large: { baseFreq: 150, sounds: 3, duration: 0.25, pitch: 0.85 },
    huge: { baseFreq: 100, sounds: 4, duration: 0.35, pitch: 0.7 },
  },
  duck: {
    tiny: { baseFreq: 400, sounds: 1, duration: 0.1, pitch: 1.4 },
    small: { baseFreq: 350, sounds: 2, duration: 0.12, pitch: 1.2 },
    medium: { baseFreq: 300, sounds: 2, duration: 0.15, pitch: 1.0 },
    large: { baseFreq: 250, sounds: 3, duration: 0.18, pitch: 0.9 },
    huge: { baseFreq: 200, sounds: 4, duration: 0.22, pitch: 0.8 },
  },
  dog: {
    tiny: { baseFreq: 500, sounds: 1, duration: 0.08, pitch: 1.5 },
    small: { baseFreq: 400, sounds: 1, duration: 0.15, pitch: 1.2 },
    medium: { baseFreq: 300, sounds: 2, duration: 0.25, pitch: 1.0 },
    large: { baseFreq: 200, sounds: 2, duration: 0.35, pitch: 0.8 },
    huge: { baseFreq: 120, sounds: 3, duration: 0.5, pitch: 0.6 },
  },
  cat: {
    tiny: { baseFreq: 600, sounds: 1, duration: 0.15, pitch: 1.3 },
    small: { baseFreq: 500, sounds: 1, duration: 0.25, pitch: 1.1 },
    medium: { baseFreq: 400, sounds: 1, duration: 0.4, pitch: 1.0 },
    large: { baseFreq: 350, sounds: 2, duration: 0.5, pitch: 0.9 },
    huge: { baseFreq: 300, sounds: 2, duration: 0.7, pitch: 0.8 },
  },
}

export function useAnimalSounds() {
  const audioContextRef = useRef<AudioContext | null>(null)
  const isEnabledRef = useRef(true)
  const keepAliveIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const isUnlockedRef = useRef(false)
  const [isKeepAliveActive, setIsKeepAliveActive] = useState(false)
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalType>("frog")
  const [isAudioReady, setIsAudioReady] = useState(false)

  // Initialize and unlock AudioContext for iOS
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioContextRef.current = new AudioContextClass()
    }
    
    const ctx = audioContextRef.current
    
    // Resume if suspended (required on iOS)
    if (ctx.state === "suspended") {
      ctx.resume()
    }
    
    // iOS requires playing a sound during user gesture to "unlock" audio
    if (!isUnlockedRef.current && ctx.state === "running") {
      // Play a silent buffer to unlock iOS audio
      const silentBuffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      const source = ctx.createBufferSource()
      source.buffer = silentBuffer
      source.connect(ctx.destination)
      source.start(0)
      source.stop(0.001)
      isUnlockedRef.current = true
      setIsAudioReady(true)
    }
    
    return ctx
  }, [])

  const playKeepalive = useCallback(() => {
    const ctx = audioContextRef.current
    if (!ctx || ctx.state === "closed") return
    if (ctx.state === "suspended") ctx.resume()

    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()
    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)
    oscillator.frequency.setValueAtTime(20, ctx.currentTime)
    gainNode.gain.setValueAtTime(0.001, ctx.currentTime)
    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.1)
  }, [])

  const startKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) return
    initAudio()
    keepAliveIntervalRef.current = setInterval(() => playKeepalive(), 5000)
    playKeepalive()
    setIsKeepAliveActive(true)
  }, [initAudio, playKeepalive])

  const stopKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current)
      keepAliveIntervalRef.current = null
    }
    setIsKeepAliveActive(false)
  }, [])

  useEffect(() => {
    return () => {
      if (keepAliveIntervalRef.current) clearInterval(keepAliveIntervalRef.current)
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [])

  // FROG: ribbit with formants and tremolo
  const playFrogSound = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    const voiceOsc = ctx.createOscillator()
    const voiceGain = ctx.createGain()

    const real = new Float32Array([0, 1, 0.5, 0.3, 0.2, 0.1, 0.05])
    const imag = new Float32Array(real.length).fill(0)
    voiceOsc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    const formant1 = ctx.createBiquadFilter()
    formant1.type = "bandpass"
    formant1.frequency.setValueAtTime(freq * 2.5, startTime)
    formant1.Q.setValueAtTime(5, startTime)

    const formant2 = ctx.createBiquadFilter()
    formant2.type = "bandpass"
    formant2.frequency.setValueAtTime(freq * 4, startTime)
    formant2.Q.setValueAtTime(8, startTime)

    const bodyResonance = ctx.createBiquadFilter()
    bodyResonance.type = "lowshelf"
    bodyResonance.frequency.setValueAtTime(200, startTime)
    bodyResonance.gain.setValueAtTime(12, startTime)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(3, startTime)

    const ampMod = ctx.createOscillator()
    const ampModGain = ctx.createGain()
    ampMod.frequency.setValueAtTime(25 + Math.random() * 10, startTime)
    ampModGain.gain.setValueAtTime(0.4, startTime)

    const modulator = ctx.createGain()
    modulator.gain.setValueAtTime(1, startTime)

    ampMod.connect(ampModGain)
    ampModGain.connect(modulator.gain)

    voiceOsc.connect(voiceGain)
    voiceGain.connect(formant1)
    formant1.connect(formant2)
    formant2.connect(bodyResonance)
    bodyResonance.connect(modulator)
    modulator.connect(masterGain)
    masterGain.connect(ctx.destination)

    voiceOsc.frequency.setValueAtTime(freq * 1.2, startTime)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.8, startTime + params.duration * 0.3)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.6, startTime + params.duration)

    voiceGain.gain.setValueAtTime(0, startTime)
    voiceGain.gain.linearRampToValueAtTime(volume, startTime + 0.015)
    voiceGain.gain.setValueAtTime(volume * 0.9, startTime + params.duration * 0.2)
    voiceGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    voiceOsc.start(startTime)
    voiceOsc.stop(startTime + params.duration + 0.05)
    ampMod.start(startTime)
    ampMod.stop(startTime + params.duration + 0.05)
  }, [])

  // DUCK: nasal quack with characteristic pitch bend
  const playDuckSound = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    // Main voice - nasal sawtooth
    const voiceOsc = ctx.createOscillator()
    voiceOsc.type = "sawtooth"

    const voiceGain = ctx.createGain()

    // Nasal formant - key to duck sound
    const nasalFormant = ctx.createBiquadFilter()
    nasalFormant.type = "bandpass"
    nasalFormant.frequency.setValueAtTime(freq * 3, startTime)
    nasalFormant.Q.setValueAtTime(12, startTime)

    // Second formant for "quack" character
    const quackFormant = ctx.createBiquadFilter()
    quackFormant.type = "peaking"
    quackFormant.frequency.setValueAtTime(freq * 5, startTime)
    quackFormant.Q.setValueAtTime(3, startTime)
    quackFormant.gain.setValueAtTime(8, startTime)

    // High cut for less harshness
    const lowpass = ctx.createBiquadFilter()
    lowpass.type = "lowpass"
    lowpass.frequency.setValueAtTime(2000, startTime)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(2.5, startTime)

    voiceOsc.connect(voiceGain)
    voiceGain.connect(nasalFormant)
    nasalFormant.connect(quackFormant)
    quackFormant.connect(lowpass)
    lowpass.connect(masterGain)
    masterGain.connect(ctx.destination)

    // Characteristic quack pitch: quick rise then fall
    voiceOsc.frequency.setValueAtTime(freq * 0.9, startTime)
    voiceOsc.frequency.linearRampToValueAtTime(freq * 1.3, startTime + params.duration * 0.15)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.7, startTime + params.duration)

    // Sharp attack, quick decay
    voiceGain.gain.setValueAtTime(0, startTime)
    voiceGain.gain.linearRampToValueAtTime(volume, startTime + 0.01)
    voiceGain.gain.setValueAtTime(volume * 0.8, startTime + params.duration * 0.3)
    voiceGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    voiceOsc.start(startTime)
    voiceOsc.stop(startTime + params.duration + 0.05)
  }, [])

  // DOG: bark with noise burst and tonal elements
  const playDogSound = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    // Tonal component - growly voice
    const voiceOsc = ctx.createOscillator()
    const real = new Float32Array([0, 1, 0.8, 0.6, 0.4, 0.3, 0.2, 0.15, 0.1])
    const imag = new Float32Array(real.length).fill(0)
    voiceOsc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    const voiceGain = ctx.createGain()

    // Noise component for breathiness
    const bufferSize = ctx.sampleRate * params.duration
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const noiseData = noiseBuffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * 0.3
    }
    const noiseSource = ctx.createBufferSource()
    noiseSource.buffer = noiseBuffer

    const noiseGain = ctx.createGain()
    const noiseFilter = ctx.createBiquadFilter()
    noiseFilter.type = "bandpass"
    noiseFilter.frequency.setValueAtTime(freq * 4, startTime)
    noiseFilter.Q.setValueAtTime(2, startTime)

    // Bark resonance
    const barkFormant = ctx.createBiquadFilter()
    barkFormant.type = "peaking"
    barkFormant.frequency.setValueAtTime(freq * 2, startTime)
    barkFormant.Q.setValueAtTime(4, startTime)
    barkFormant.gain.setValueAtTime(10, startTime)

    // Low boost for chest resonance
    const chestResonance = ctx.createBiquadFilter()
    chestResonance.type = "lowshelf"
    chestResonance.frequency.setValueAtTime(150, startTime)
    chestResonance.gain.setValueAtTime(8, startTime)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(2.5, startTime)

    // Voice chain
    voiceOsc.connect(voiceGain)
    voiceGain.connect(barkFormant)

    // Noise chain
    noiseSource.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(barkFormant)

    barkFormant.connect(chestResonance)
    chestResonance.connect(masterGain)
    masterGain.connect(ctx.destination)

    // Bark pitch: starts high, drops
    voiceOsc.frequency.setValueAtTime(freq * 1.5, startTime)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.8, startTime + params.duration * 0.5)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.6, startTime + params.duration)

    // Explosive attack
    voiceGain.gain.setValueAtTime(0, startTime)
    voiceGain.gain.linearRampToValueAtTime(volume, startTime + 0.008)
    voiceGain.gain.setValueAtTime(volume * 0.7, startTime + params.duration * 0.4)
    voiceGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    noiseGain.gain.setValueAtTime(0, startTime)
    noiseGain.gain.linearRampToValueAtTime(volume * 0.5, startTime + 0.005)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration * 0.3)

    voiceOsc.start(startTime)
    voiceOsc.stop(startTime + params.duration + 0.05)
    noiseSource.start(startTime)
    noiseSource.stop(startTime + params.duration + 0.05)
  }, [])

  // CAT: meow with characteristic pitch sweep and formants
  const playCatSound = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    // Main voice - smooth sine-ish with harmonics
    const voiceOsc = ctx.createOscillator()
    const real = new Float32Array([0, 1, 0.3, 0.15, 0.08, 0.04])
    const imag = new Float32Array(real.length).fill(0)
    voiceOsc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    const voiceGain = ctx.createGain()

    // Meow formants - vowel-like quality
    const formant1 = ctx.createBiquadFilter()
    formant1.type = "bandpass"
    formant1.Q.setValueAtTime(8, startTime)

    const formant2 = ctx.createBiquadFilter()
    formant2.type = "bandpass"
    formant2.Q.setValueAtTime(6, startTime)

    // Animate formants for "meow" vowel change (eh -> ow)
    formant1.frequency.setValueAtTime(freq * 4, startTime)
    formant1.frequency.linearRampToValueAtTime(freq * 2, startTime + params.duration * 0.7)

    formant2.frequency.setValueAtTime(freq * 6, startTime)
    formant2.frequency.linearRampToValueAtTime(freq * 3, startTime + params.duration * 0.7)

    // Slight nasality
    const nasalResonance = ctx.createBiquadFilter()
    nasalResonance.type = "peaking"
    nasalResonance.frequency.setValueAtTime(freq * 5, startTime)
    nasalResonance.Q.setValueAtTime(5, startTime)
    nasalResonance.gain.setValueAtTime(4, startTime)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(2.5, startTime)

    voiceOsc.connect(voiceGain)
    voiceGain.connect(formant1)
    formant1.connect(formant2)
    formant2.connect(nasalResonance)
    nasalResonance.connect(masterGain)
    masterGain.connect(ctx.destination)

    // Meow pitch contour: rise then fall
    voiceOsc.frequency.setValueAtTime(freq * 0.8, startTime)
    voiceOsc.frequency.linearRampToValueAtTime(freq * 1.3, startTime + params.duration * 0.3)
    voiceOsc.frequency.linearRampToValueAtTime(freq * 1.1, startTime + params.duration * 0.6)
    voiceOsc.frequency.exponentialRampToValueAtTime(freq * 0.7, startTime + params.duration)

    // Smooth envelope
    voiceGain.gain.setValueAtTime(0, startTime)
    voiceGain.gain.linearRampToValueAtTime(volume * 0.7, startTime + params.duration * 0.15)
    voiceGain.gain.linearRampToValueAtTime(volume, startTime + params.duration * 0.35)
    voiceGain.gain.linearRampToValueAtTime(volume * 0.6, startTime + params.duration * 0.7)
    voiceGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    voiceOsc.start(startTime)
    voiceOsc.stop(startTime + params.duration + 0.05)
  }, [])

  const playAnimalSound = useCallback((heightCm: number, animal?: AnimalType) => {
    if (!isEnabledRef.current) return

    const ctx = audioContextRef.current
    if (!ctx || ctx.state === "closed") return
    
    // Try to resume if suspended (iOS can suspend at any time)
    if (ctx.state === "suspended") {
      ctx.resume().then(() => {
        // Retry playing after resume
        playAnimalSound(heightCm, animal)
      })
      return
    }

    // Determine which animal to use
    let animalToPlay = animal || selectedAnimal
    if (animalToPlay === "random") {
      const animals: Exclude<AnimalType, "random">[] = ["frog", "duck", "dog", "cat"]
      animalToPlay = animals[Math.floor(Math.random() * animals.length)]
    }

    const jumpSize = getJumpSize(heightCm)
    const params = SOUND_PARAMS[animalToPlay][jumpSize]
    const baseVolume = Math.min(0.8 + (heightCm / 50) * 0.7, 1.5)

    const now = ctx.currentTime

    const playSoundFn = {
      frog: playFrogSound,
      duck: playDuckSound,
      dog: playDogSound,
      cat: playCatSound,
    }[animalToPlay]

    for (let i = 0; i < params.sounds; i++) {
      const soundDelay = i * (params.duration * 0.7 + Math.random() * 0.05)
      const soundVolume = baseVolume * (i === 0 ? 1 : 0.85 + Math.random() * 0.15)
      playSoundFn(ctx, now + soundDelay, params, soundVolume)
    }
  }, [initAudio, selectedAnimal, playFrogSound, playDuckSound, playDogSound, playCatSound])

  const setEnabled = useCallback((enabled: boolean) => {
    isEnabledRef.current = enabled
  }, [])

  return {
    playAnimalSound,
    setEnabled,
    initAudio,
    startKeepAlive,
    stopKeepAlive,
    isKeepAliveActive,
    isAudioReady,
    selectedAnimal,
    setSelectedAnimal,
  }
}
