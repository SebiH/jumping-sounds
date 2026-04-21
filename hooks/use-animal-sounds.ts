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
  const silentOscRef = useRef<OscillatorNode | null>(null)
  const isUnlockedRef = useRef(false)
  const [isKeepAliveActive, setIsKeepAliveActive] = useState(false)
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalType>("frog")
  const [isAudioReady, setIsAudioReady] = useState(false)
  const [soundMode, setSoundMode] = useState<"cartoon" | "realistic">("cartoon")

  // Initialize and unlock AudioContext for iOS.
  // Must be called synchronously within a user gesture (touchstart / click).
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioContextRef.current = new AudioContextClass()
    }

    const ctx = audioContextRef.current
    if (ctx.state === "closed") return ctx

    // Call resume() synchronously inside the gesture — do NOT await first.
    if (ctx.state === "suspended") {
      ctx.resume()
    }

    if (!isUnlockedRef.current) {
      // Short silent buffer played during the gesture to satisfy iOS's
      // "audio must start in a user gesture" requirement.
      const silentBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate)
      const source = ctx.createBufferSource()
      source.buffer = silentBuffer
      source.connect(ctx.destination)
      source.start()

      // Permanent nearly-silent oscillator: an actively-running audio node
      // prevents iOS from auto-suspending the context between jumps.
      // ctx.resume() called from setInterval/sensor callbacks is silently
      // ignored by iOS, so we keep the context alive instead of trying to
      // wake it up. gain=0.001 (not 0) so iOS doesn't optimize the node away.
      if (!silentOscRef.current) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.frequency.value = 1      // 1 Hz, well below audible range
        gain.gain.value = 0.001      // Inaudible but non-zero
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        silentOscRef.current = osc
      }

      isUnlockedRef.current = true
      setIsAudioReady(true)
    }

    return ctx
  }, [])

  // Interval-based poke as a secondary safety net (e.g. after phone call
  // interruption where iOS closes the context). Primary prevention is the
  // silent oscillator started in initAudio.
  const playKeepalive = useCallback(() => {
    const ctx = audioContextRef.current
    if (!ctx || ctx.state === "closed") return
    if (ctx.state === "suspended") ctx.resume()
  }, [])

  const startKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) return
    initAudio()
    keepAliveIntervalRef.current = setInterval(() => playKeepalive(), 2000)
    setIsKeepAliveActive(true)
  }, [initAudio, playKeepalive])

  const stopKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current)
      keepAliveIntervalRef.current = null
    }
    setIsKeepAliveActive(false)
  }, [])

  // Unlock on the very first user gesture anywhere on the page so that
  // sounds work even if the user taps "Start Recording" before any sound button.
  useEffect(() => {
    const unlockOnGesture = () => {
      if (!isUnlockedRef.current) initAudio()
    }
    document.addEventListener("touchstart", unlockOnGesture, { once: true, passive: true })
    document.addEventListener("click", unlockOnGesture, { once: true })
    return () => {
      document.removeEventListener("touchstart", unlockOnGesture)
      document.removeEventListener("click", unlockOnGesture)
    }
  }, [initAudio])

  useEffect(() => {
    return () => {
      if (keepAliveIntervalRef.current) clearInterval(keepAliveIntervalRef.current)
      if (silentOscRef.current) {
        try { silentOscRef.current.stop() } catch { /* already stopped */ }
        silentOscRef.current = null
      }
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

  // --- Realistic jump sounds ---

  // FROG realistic: deep ribbit with noisy "r" onset, odd-harmonic voice, tremolo
  const playFrogSoundRealistic = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch * 0.65

    // Noisy "r" consonant attack
    const attackLen = Math.ceil(ctx.sampleRate * 0.05)
    const attackBuf = ctx.createBuffer(1, attackLen, ctx.sampleRate)
    const attackData = attackBuf.getChannelData(0)
    for (let i = 0; i < attackLen; i++) attackData[i] = Math.random() * 2 - 1
    const attackSrc = ctx.createBufferSource()
    attackSrc.buffer = attackBuf
    const attackFilter = ctx.createBiquadFilter()
    attackFilter.type = "bandpass"
    attackFilter.frequency.value = Math.max(freq * 2, 400)
    attackFilter.Q.value = 2
    const attackGain = ctx.createGain()
    attackGain.gain.setValueAtTime(volume * 0.5, startTime)
    attackGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.05)
    attackSrc.connect(attackFilter)
    attackFilter.connect(attackGain)
    attackGain.connect(ctx.destination)

    // Tonal body — rich odd harmonics (frog larynx characteristic)
    const osc = ctx.createOscillator()
    const real = new Float32Array([0, 1, 0.05, 0.6, 0.03, 0.3, 0.02, 0.15, 0.01])
    const imag = new Float32Array(real.length).fill(0)
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    const bodyFilter = ctx.createBiquadFilter()
    bodyFilter.type = "lowshelf"
    bodyFilter.frequency.value = freq * 0.8
    bodyFilter.gain.value = 10

    const f1 = ctx.createBiquadFilter()
    f1.type = "bandpass"
    f1.frequency.setValueAtTime(Math.max(freq * 2.2, 350), startTime)
    f1.Q.value = 5

    const f2 = ctx.createBiquadFilter()
    f2.type = "bandpass"
    f2.frequency.setValueAtTime(Math.max(freq * 4.5, 800), startTime)
    f2.Q.value = 7

    // ~28 Hz tremolo characteristic of real frog calls
    const tremoloLFO = ctx.createOscillator()
    const tremoloDepth = ctx.createGain()
    tremoloLFO.frequency.value = 28
    tremoloDepth.gain.value = 0.3
    const tremoloBase = ctx.createGain()
    tremoloBase.gain.value = 0.7
    tremoloLFO.connect(tremoloDepth)
    tremoloDepth.connect(tremoloBase.gain)

    const oscGain = ctx.createGain()
    const masterGain = ctx.createGain()
    masterGain.gain.value = 2.8

    osc.connect(bodyFilter)
    bodyFilter.connect(f1)
    f1.connect(f2)
    f2.connect(oscGain)
    oscGain.connect(tremoloBase)
    tremoloBase.connect(masterGain)
    masterGain.connect(ctx.destination)

    osc.frequency.setValueAtTime(freq * 1.15, startTime)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, startTime + params.duration * 0.4)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, startTime + params.duration)

    oscGain.gain.setValueAtTime(0, startTime)
    oscGain.gain.linearRampToValueAtTime(volume, startTime + 0.018)
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    osc.start(startTime)
    osc.stop(startTime + params.duration + 0.05)
    tremoloLFO.start(startTime)
    tremoloLFO.stop(startTime + params.duration + 0.05)
    attackSrc.start(startTime)
    attackSrc.stop(startTime + 0.06)
  }, [])

  // DUCK realistic: sawtooth with high-Q bandpass sweeping down — the defining quack character
  const playDuckSoundRealistic = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    const osc = ctx.createOscillator()
    osc.type = "sawtooth"

    // Moving bandpass is what makes a quack sound like a quack
    const quackBP = ctx.createBiquadFilter()
    quackBP.type = "bandpass"
    quackBP.Q.value = 10
    quackBP.frequency.setValueAtTime(freq * 5.5, startTime)
    quackBP.frequency.exponentialRampToValueAtTime(freq * 1.8, startTime + params.duration * 0.55)
    quackBP.frequency.linearRampToValueAtTime(freq * 1.4, startTime + params.duration)

    const nasalPeak = ctx.createBiquadFilter()
    nasalPeak.type = "peaking"
    nasalPeak.frequency.setValueAtTime(freq * 3, startTime)
    nasalPeak.Q.value = 3
    nasalPeak.gain.value = 8

    const hp = ctx.createBiquadFilter()
    hp.type = "highpass"
    hp.frequency.value = freq * 0.6

    const oscGain = ctx.createGain()
    const masterGain = ctx.createGain()
    masterGain.gain.value = 2.3

    osc.connect(hp)
    hp.connect(quackBP)
    quackBP.connect(nasalPeak)
    nasalPeak.connect(oscGain)
    oscGain.connect(masterGain)
    masterGain.connect(ctx.destination)

    osc.frequency.setValueAtTime(freq * 0.75, startTime)
    osc.frequency.linearRampToValueAtTime(freq * 1.45, startTime + params.duration * 0.1)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, startTime + params.duration)

    oscGain.gain.setValueAtTime(0, startTime)
    oscGain.gain.linearRampToValueAtTime(volume, startTime + 0.01)
    oscGain.gain.setValueAtTime(volume * 0.85, startTime + params.duration * 0.25)
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    // Breathiness layer
    const noiseLen = Math.ceil(ctx.sampleRate * Math.min(params.duration, 0.3))
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noiseBuf
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.frequency.value = 2500
    nf.Q.value = 1.2
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(volume * 0.18, startTime)
    ng.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration * 0.4)
    noiseSrc.connect(nf)
    nf.connect(ng)
    ng.connect(ctx.destination)

    osc.start(startTime)
    osc.stop(startTime + params.duration + 0.05)
    noiseSrc.start(startTime)
    noiseSrc.stop(startTime + Math.min(params.duration, 0.35))
  }, [])

  // DOG realistic: explosive onset, rich harmonics, large noise burst
  const playDogSoundRealistic = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch * 0.85

    const osc = ctx.createOscillator()
    const real = new Float32Array([0, 1, 0.9, 0.75, 0.55, 0.4, 0.3, 0.22, 0.15, 0.1, 0.06])
    const imag = new Float32Array(real.length).fill(0)
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    const barkPeak = ctx.createBiquadFilter()
    barkPeak.type = "peaking"
    barkPeak.frequency.setValueAtTime(freq * 2.5, startTime)
    barkPeak.Q.value = 4
    barkPeak.gain.value = 14

    const chestShelf = ctx.createBiquadFilter()
    chestShelf.type = "lowshelf"
    chestShelf.frequency.value = 160
    chestShelf.gain.value = 10

    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = freq * 9

    const oscGain = ctx.createGain()
    const masterGain = ctx.createGain()
    masterGain.gain.value = 2.2

    osc.connect(barkPeak)
    barkPeak.connect(chestShelf)
    chestShelf.connect(lp)
    lp.connect(oscGain)
    oscGain.connect(masterGain)
    masterGain.connect(ctx.destination)

    // Woof pitch: high onset, sharp drop
    osc.frequency.setValueAtTime(freq * 2.0, startTime)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.9, startTime + params.duration * 0.2)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, startTime + params.duration)

    oscGain.gain.setValueAtTime(0, startTime)
    oscGain.gain.linearRampToValueAtTime(volume * 1.2, startTime + 0.006)
    oscGain.gain.setValueAtTime(volume * 0.75, startTime + params.duration * 0.3)
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    // Large noise burst at bark onset
    const noiseLen = Math.ceil(ctx.sampleRate * Math.min(params.duration * 0.45, 0.25))
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noiseBuf
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.frequency.value = freq * 3.5
    nf.Q.value = 1.5
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(volume * 0.4, startTime)
    ng.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration * 0.35)
    noiseSrc.connect(nf)
    nf.connect(ng)
    ng.connect(ctx.destination)

    osc.start(startTime)
    osc.stop(startTime + params.duration + 0.05)
    noiseSrc.start(startTime)
    noiseSrc.stop(startTime + Math.min(params.duration * 0.5, 0.3))
  }, [])

  // CAT realistic: formant sweep (ee→ow) + 7 Hz vibrato
  const playCatSoundRealistic = useCallback((ctx: AudioContext, startTime: number, params: { baseFreq: number; duration: number; pitch: number }, volume: number) => {
    const freq = params.baseFreq * params.pitch

    const osc = ctx.createOscillator()
    const real = new Float32Array([0, 1, 0.22, 0.08, 0.04, 0.02])
    const imag = new Float32Array(real.length).fill(0)
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    // Formant 1: "ee" high → "ow" lower (the meow vowel change)
    const f1 = ctx.createBiquadFilter()
    f1.type = "bandpass"
    f1.Q.value = 6
    f1.frequency.setValueAtTime(freq * 5.5, startTime)
    f1.frequency.linearRampToValueAtTime(freq * 2.2, startTime + params.duration * 0.65)
    f1.frequency.exponentialRampToValueAtTime(freq * 1.6, startTime + params.duration)

    const f2 = ctx.createBiquadFilter()
    f2.type = "bandpass"
    f2.Q.value = 4
    f2.frequency.setValueAtTime(freq * 9, startTime)
    f2.frequency.linearRampToValueAtTime(freq * 3.5, startTime + params.duration * 0.65)

    const nasalPeak = ctx.createBiquadFilter()
    nasalPeak.type = "peaking"
    nasalPeak.frequency.setValueAtTime(freq * 4, startTime)
    nasalPeak.Q.value = 4
    nasalPeak.gain.value = 5

    // 7 Hz vibrato — characteristic of cat vocalisations
    const vibratoLFO = ctx.createOscillator()
    const vibratoDepth = ctx.createGain()
    vibratoLFO.frequency.value = 7
    vibratoDepth.gain.value = freq * 0.07
    vibratoLFO.connect(vibratoDepth)
    vibratoDepth.connect(osc.frequency)

    const oscGain = ctx.createGain()
    const masterGain = ctx.createGain()
    masterGain.gain.value = 2.5

    osc.connect(f1)
    f1.connect(f2)
    f2.connect(nasalPeak)
    nasalPeak.connect(oscGain)
    oscGain.connect(masterGain)
    masterGain.connect(ctx.destination)

    osc.frequency.setValueAtTime(freq * 0.82, startTime)
    osc.frequency.linearRampToValueAtTime(freq * 1.3, startTime + params.duration * 0.28)
    osc.frequency.linearRampToValueAtTime(freq * 1.1, startTime + params.duration * 0.6)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, startTime + params.duration)

    // Envelope: quiet "m" lip-closure onset, swells open, fades
    oscGain.gain.setValueAtTime(0, startTime)
    oscGain.gain.linearRampToValueAtTime(volume * 0.28, startTime + params.duration * 0.07)
    oscGain.gain.linearRampToValueAtTime(volume, startTime + params.duration * 0.28)
    oscGain.gain.linearRampToValueAtTime(volume * 0.65, startTime + params.duration * 0.7)
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + params.duration)

    osc.start(startTime)
    osc.stop(startTime + params.duration + 0.05)
    vibratoLFO.start(startTime)
    vibratoLFO.stop(startTime + params.duration + 0.05)
  }, [])

  // --- Walking sounds (soft, short, rounded — no sharp transients) ---

  // FROG walk: a tiny soft "bup" — gentle sine blip with a mild body resonance
  const playFrogWalk = useCallback((ctx: AudioContext) => {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = "sine"
    filter.type = "bandpass"
    filter.frequency.value = 260
    filter.Q.value = 2.5

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)

    const t = ctx.currentTime
    osc.frequency.setValueAtTime(310, t)
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.07)

    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.35, t + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)

    osc.start(t)
    osc.stop(t + 0.11)
  }, [])

  // DUCK walk: a muffled closed-beak "uh" — low sawtooth through a gentle lowpass
  const playDuckWalk = useCallback((ctx: AudioContext) => {
    const osc = ctx.createOscillator()
    const lp = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = "sawtooth"
    lp.type = "lowpass"
    lp.frequency.value = 500
    lp.Q.value = 1

    osc.connect(lp)
    lp.connect(gain)
    gain.connect(ctx.destination)

    const t = ctx.currentTime
    osc.frequency.setValueAtTime(220, t)
    osc.frequency.linearRampToValueAtTime(240, t + 0.03)
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.09)

    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.28, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1)

    osc.start(t)
    osc.stop(t + 0.12)
  }, [])

  // DOG walk: a gentle low "wuf" — soft fundamental with just one harmonic, no noise burst
  const playDogWalk = useCallback((ctx: AudioContext) => {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    // Soft two-harmonic wave (much gentler than the bark)
    const real = new Float32Array([0, 1, 0.25])
    const imag = new Float32Array(real.length).fill(0)
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag))

    filter.type = "lowpass"
    filter.frequency.value = 600
    filter.Q.value = 0.8

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)

    const t = ctx.currentTime
    osc.frequency.setValueAtTime(200, t)
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.1)

    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.3, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11)

    osc.start(t)
    osc.stop(t + 0.13)
  }, [])

  // CAT walk: a tiny "prrt" chirp — quick sine trill between two close pitches
  const playCatWalk = useCallback((ctx: AudioContext) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "sine"
    osc.connect(gain)
    gain.connect(ctx.destination)

    const t = ctx.currentTime
    // Quick trill: up then down
    osc.frequency.setValueAtTime(420, t)
    osc.frequency.linearRampToValueAtTime(560, t + 0.025)
    osc.frequency.linearRampToValueAtTime(440, t + 0.055)
    osc.frequency.exponentialRampToValueAtTime(350, t + 0.09)

    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.3, t + 0.015)
    gain.gain.linearRampToValueAtTime(0.25, t + 0.055)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1)

    osc.start(t)
    osc.stop(t + 0.12)
  }, [])

  // --- Realistic walking sounds ---

  // FROG walk realistic: noisy "thp" thud + tiny resonant blip
  const playFrogWalkRealistic = useCallback((ctx: AudioContext) => {
    const t = ctx.currentTime

    const noiseLen = Math.ceil(ctx.sampleRate * 0.04)
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noiseBuf
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.frequency.value = 500
    nf.Q.value = 2
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(0.2, t)
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
    noiseSrc.connect(nf)
    nf.connect(ng)
    ng.connect(ctx.destination)

    const osc = ctx.createOscillator()
    const rr = new Float32Array([0, 1, 0.05, 0.4, 0.02, 0.2])
    osc.setPeriodicWave(ctx.createPeriodicWave(rr, new Float32Array(rr.length).fill(0)))
    const f1 = ctx.createBiquadFilter()
    f1.type = "bandpass"
    f1.frequency.value = 350
    f1.Q.value = 4
    const gain = ctx.createGain()
    osc.connect(f1)
    f1.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.setValueAtTime(280, t)
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.07)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.28, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08)

    osc.start(t); osc.stop(t + 0.1)
    noiseSrc.start(t); noiseSrc.stop(t + 0.05)
  }, [])

  // DUCK walk realistic: muted sawtooth with descending bandpass sweep
  const playDuckWalkRealistic = useCallback((ctx: AudioContext) => {
    const t = ctx.currentTime

    const osc = ctx.createOscillator()
    osc.type = "sawtooth"
    const bp = ctx.createBiquadFilter()
    bp.type = "bandpass"
    bp.Q.value = 8
    bp.frequency.setValueAtTime(1400, t)
    bp.frequency.exponentialRampToValueAtTime(600, t + 0.07)
    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 1000
    const gain = ctx.createGain()
    osc.connect(bp)
    bp.connect(lp)
    lp.connect(gain)
    gain.connect(ctx.destination)

    osc.frequency.setValueAtTime(230, t)
    osc.frequency.linearRampToValueAtTime(280, t + 0.015)
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.08)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.25, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)

    osc.start(t); osc.stop(t + 0.11)
  }, [])

  // DOG walk realistic: soft filtered-noise pant with gentle tonal undertone
  const playDogWalkRealistic = useCallback((ctx: AudioContext) => {
    const t = ctx.currentTime

    const noiseLen = Math.ceil(ctx.sampleRate * 0.09)
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noiseBuf
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.frequency.value = 800
    nf.Q.value = 1.2
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(0, t)
    ng.gain.linearRampToValueAtTime(0.22, t + 0.02)
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
    noiseSrc.connect(nf)
    nf.connect(ng)
    ng.connect(ctx.destination)

    const osc = ctx.createOscillator()
    const rr = new Float32Array([0, 1, 0.5])
    osc.setPeriodicWave(ctx.createPeriodicWave(rr, new Float32Array(rr.length).fill(0)))
    const lpf = ctx.createBiquadFilter()
    lpf.type = "lowpass"
    lpf.frequency.value = 500
    const gain = ctx.createGain()
    osc.connect(lpf)
    lpf.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.setValueAtTime(180, t)
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.18, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)

    osc.start(t); osc.stop(t + 0.11)
    noiseSrc.start(t); noiseSrc.stop(t + 0.1)
  }, [])

  // CAT walk realistic: tiny "mrr" with 7 Hz vibrato and formant shift
  const playCatWalkRealistic = useCallback((ctx: AudioContext) => {
    const t = ctx.currentTime

    const osc = ctx.createOscillator()
    osc.type = "sine"

    const vibLFO = ctx.createOscillator()
    const vibDepth = ctx.createGain()
    vibLFO.frequency.value = 7
    vibDepth.gain.value = 22
    vibLFO.connect(vibDepth)
    vibDepth.connect(osc.frequency)

    const f1 = ctx.createBiquadFilter()
    f1.type = "bandpass"
    f1.Q.value = 5
    f1.frequency.setValueAtTime(2200, t)
    f1.frequency.linearRampToValueAtTime(1200, t + 0.07)

    const gain = ctx.createGain()
    osc.connect(f1)
    f1.connect(gain)
    gain.connect(ctx.destination)

    osc.frequency.setValueAtTime(440, t)
    osc.frequency.linearRampToValueAtTime(520, t + 0.02)
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.08)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.28, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)

    osc.start(t); osc.stop(t + 0.11)
    vibLFO.start(t); vibLFO.stop(t + 0.11)
  }, [])

  const playWalkingSound = useCallback((animal?: AnimalType) => {
    if (!isEnabledRef.current) return

    const ctx = audioContextRef.current
    if (!ctx || ctx.state === "closed") return

    if (ctx.state === "suspended") {
      ctx.resume().then(() => playWalkingSound(animal))
      return
    }

    let animalToPlay = animal || selectedAnimal
    if (animalToPlay === "random") {
      const animals: Exclude<AnimalType, "random">[] = ["frog", "duck", "dog", "cat"]
      animalToPlay = animals[Math.floor(Math.random() * animals.length)]
    }

    const fns = soundMode === "realistic"
      ? { frog: playFrogWalkRealistic, duck: playDuckWalkRealistic, dog: playDogWalkRealistic, cat: playCatWalkRealistic }
      : { frog: playFrogWalk, duck: playDuckWalk, dog: playDogWalk, cat: playCatWalk }
    fns[animalToPlay](ctx)
  }, [soundMode, selectedAnimal, playFrogWalk, playDuckWalk, playDogWalk, playCatWalk, playFrogWalkRealistic, playDuckWalkRealistic, playDogWalkRealistic, playCatWalkRealistic])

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

    const soundFns = soundMode === "realistic"
      ? { frog: playFrogSoundRealistic, duck: playDuckSoundRealistic, dog: playDogSoundRealistic, cat: playCatSoundRealistic }
      : { frog: playFrogSound, duck: playDuckSound, dog: playDogSound, cat: playCatSound }
    const playSoundFn = soundFns[animalToPlay]

    for (let i = 0; i < params.sounds; i++) {
      const soundDelay = i * (params.duration * 0.7 + Math.random() * 0.05)
      const soundVolume = baseVolume * (i === 0 ? 1 : 0.85 + Math.random() * 0.15)
      playSoundFn(ctx, now + soundDelay, params, soundVolume)
    }
  }, [initAudio, soundMode, selectedAnimal, playFrogSound, playDuckSound, playDogSound, playCatSound, playFrogSoundRealistic, playDuckSoundRealistic, playDogSoundRealistic, playCatSoundRealistic])

  const setEnabled = useCallback((enabled: boolean) => {
    isEnabledRef.current = enabled
  }, [])

  return {
    playAnimalSound,
    playWalkingSound,
    setEnabled,
    initAudio,
    startKeepAlive,
    stopKeepAlive,
    isKeepAliveActive,
    isAudioReady,
    selectedAnimal,
    setSelectedAnimal,
    soundMode,
    setSoundMode,
  }
}
