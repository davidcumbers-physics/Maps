import { useEffect, useRef, useState } from 'react'
import { scaleSpeed, ZERO_VELOCITY, type Velocity } from '../lib/motion'
import type { DriveInput } from '../lib/types'

const EMPTY: DriveInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  turnLeft: false,
  turnRight: false,
}

export function useDriveInput(
  enabled: boolean,
  speedFraction: number,
  onVelocity: (v: Velocity) => void,
  onStop: () => void,
) {
  const [input, setInput] = useState<DriveInput>(EMPTY)
  const inputRef = useRef(input)
  const speedRef = useRef(speedFraction)

  useEffect(() => {
    inputRef.current = input
  }, [input])

  useEffect(() => {
    speedRef.current = speedFraction
  }, [speedFraction])

  useEffect(() => {
    if (!enabled) {
      setInput(EMPTY)
      onStop()
      return
    }

    const apply = (next: DriveInput) => {
      setInput(next)
      onVelocity(inputToVelocity(next, speedRef.current))
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (!isDriveKey(key) && e.key !== ' ') return
      e.preventDefault()
      if (e.key === ' ') {
        apply(EMPTY)
        onStop()
        return
      }
      const patch = keyToPatch(key, true)
      if (!patch) return
      apply({ ...inputRef.current, ...patch })
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      const patch = keyToPatch(key, false)
      if (!patch) return
      e.preventDefault()
      apply({ ...inputRef.current, ...patch })
    }

    const onBlur = () => {
      apply(EMPTY)
      onStop()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [enabled, onStop, onVelocity])

  useEffect(() => {
    if (!enabled) return
    onVelocity(inputToVelocity(inputRef.current, speedFraction))
  }, [enabled, speedFraction, onVelocity])

  const setPad = (patch: Partial<DriveInput>) => {
    if (!enabled) return
    const next = { ...inputRef.current, ...patch }
    setInput(next)
    onVelocity(inputToVelocity(next, speedRef.current))
  }

  return { input, setPad }
}

function inputToVelocity(input: DriveInput, speedFraction: number): Velocity {
  const speeds = scaleSpeed(speedFraction)
  const vx = (input.forward ? 1 : 0) + (input.back ? -1 : 0)
  const vy = (input.left ? 1 : 0) + (input.right ? -1 : 0)
  const vtheta = (input.turnLeft ? 1 : 0) + (input.turnRight ? -1 : 0)
  if (vx === 0 && vy === 0 && vtheta === 0) return ZERO_VELOCITY
  return {
    vx: vx * speeds.vx,
    vy: vy * speeds.vy,
    vtheta: vtheta * speeds.vtheta,
  }
}

function isDriveKey(key: string) {
  return ['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
    key,
  )
}

function keyToPatch(key: string, down: boolean): Partial<DriveInput> | null {
  switch (key) {
    case 'w':
    case 'arrowup':
      return { forward: down }
    case 's':
    case 'arrowdown':
      return { back: down }
    case 'a':
      return { left: down }
    case 'd':
      return { right: down }
    case 'q':
    case 'arrowleft':
      return { turnLeft: down }
    case 'e':
    case 'arrowright':
      return { turnRight: down }
    default:
      return null
  }
}
