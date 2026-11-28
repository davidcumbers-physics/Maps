import { useCallback, useEffect, useRef, useState } from 'react'
import { DemoRobot } from '../lib/demo'
import { ZERO_VELOCITY, type Velocity } from '../lib/motion'
import {
  buildRosbridgeUrl,
  emptySensors,
  RosbridgeClient,
} from '../lib/rosbridge'
import type {
  ConnectionState,
  RobotSession,
  SensorSnapshot,
  SessionConfig,
} from '../lib/types'

export function useRobotSession(config: SessionConfig | null): RobotSession {
  const [state, setState] = useState<ConnectionState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [velocity, setVelocityState] = useState<Velocity>(ZERO_VELOCITY)
  const [sensors, setSensors] = useState<SensorSnapshot>(emptySensors())
  const [cameraUrl, setCameraUrl] = useState<string | null>(null)

  const clientRef = useRef<RosbridgeClient | DemoRobot | null>(null)

  useEffect(() => {
    if (!config) {
      setState('idle')
      setError(null)
      setVelocityState(ZERO_VELOCITY)
      setSensors(emptySensors())
      setCameraUrl(null)
      return
    }

    let active = true
    setVelocityState(ZERO_VELOCITY)
    setError(null)

    if (config.mode === 'demo') {
      setState('connected')
      const demo = new DemoRobot({
        onSensors: (s) => {
          if (active) setSensors(s)
        },
        onCamera: (url) => {
          if (active) setCameraUrl(url)
        },
      })
      clientRef.current = demo
      demo.start()
      return () => {
        active = false
        demo.disconnect()
        clientRef.current = null
      }
    }

    setState('connecting')
    const client = new RosbridgeClient(
      buildRosbridgeUrl(config.host, config.port),
      config.cameraTopic,
      {
        onStatus: (status, detail) => {
          if (!active) return
          setState(status)
          setError(detail ?? null)
        },
        onSensors: (s) => {
          if (active) setSensors(s)
        },
        onCamera: (url) => {
          if (active) setCameraUrl(url)
        },
      },
    )
    clientRef.current = client
    client.connect()

    return () => {
      active = false
      client.disconnect()
      clientRef.current = null
    }
  }, [config])

  const setVelocity = useCallback((v: Velocity) => {
    setVelocityState(v)
    clientRef.current?.setVelocity(v)
  }, [])

  const stop = useCallback(() => {
    setVelocityState(ZERO_VELOCITY)
    clientRef.current?.stop()
  }, [])

  const disconnect = useCallback(() => {
    clientRef.current?.disconnect()
    clientRef.current = null
    setState('disconnected')
  }, [])

  return {
    mode: config?.mode ?? 'demo',
    state,
    error,
    velocity,
    sensors,
    cameraUrl,
    setVelocity,
    stop,
    disconnect,
  }
}
