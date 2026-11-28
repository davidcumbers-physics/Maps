import { ZERO_VELOCITY, toCmdVel, type Velocity } from './motion'
import type { BatteryStatus, SensorSnapshot } from './types'

type RosMessage = Record<string, unknown>

type Handlers = {
  onStatus: (status: 'connecting' | 'connected' | 'error' | 'disconnected', detail?: string) => void
  onSensors: (sensors: SensorSnapshot) => void
  onCamera: (objectUrl: string | null) => void
}

const CMD_TOPIC = '/cmd_vel'
const CMD_TYPE = 'geometry_msgs/Twist'
const PUBLISH_HZ = 20

export class RosbridgeClient {
  private ws: WebSocket | null = null
  private publishTimer: number | null = null
  private current = ZERO_VELOCITY
  private lastCameraUrl: string | null = null
  private sensors: SensorSnapshot = emptySensors()
  private closed = false
  private url: string
  private cameraTopic: string
  private handlers: Handlers

  constructor(url: string, cameraTopic: string, handlers: Handlers) {
    this.url = url
    this.cameraTopic = cameraTopic
    this.handlers = handlers
  }

  connect() {
    this.closed = false
    this.handlers.onStatus('connecting')
    const ws = new WebSocket(this.url)
    this.ws = ws

    ws.onopen = () => {
      if (this.closed) return
      this.advertise(CMD_TOPIC, CMD_TYPE)
      this.subscribe('/SensorNode/tof', 'sensor_msgs/Range')
      this.subscribe('/SensorNode/light', 'sensor_msgs/Illuminance')
      this.subscribe('/SensorNode/imu', 'sensor_msgs/Imu')
      this.subscribe('/SensorNode/simple_battery_status', 'roller_eye/status')
      if (this.cameraTopic.trim()) {
        this.subscribe(this.cameraTopic, 'sensor_msgs/CompressedImage')
      }
      this.startPublisher()
      this.handlers.onStatus('connected')
    }

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          op?: string
          topic?: string
          msg?: RosMessage
        }
        if (msg.op === 'publish' && msg.topic && msg.msg) {
          this.handleTopic(msg.topic, msg.msg)
        }
      } catch {
        // ignore malformed frames
      }
    }

    ws.onerror = () => {
      this.handlers.onStatus(
        'error',
        'WebSocket error — is rosbridge running on the Scout network?',
      )
    }

    ws.onclose = () => {
      this.stopPublisher()
      if (!this.closed) {
        this.handlers.onStatus('disconnected', 'Connection closed')
      }
    }
  }

  setVelocity(v: Velocity) {
    this.current = v
  }

  stop() {
    this.current = ZERO_VELOCITY
    this.publishNow(ZERO_VELOCITY)
  }

  disconnect() {
    this.closed = true
    this.stop()
    this.stopPublisher()
    if (this.lastCameraUrl) {
      URL.revokeObjectURL(this.lastCameraUrl)
      this.lastCameraUrl = null
      this.handlers.onCamera(null)
    }
    this.ws?.close()
    this.ws = null
  }

  private startPublisher() {
    this.stopPublisher()
    this.publishTimer = window.setInterval(() => {
      this.publishNow(this.current)
    }, 1000 / PUBLISH_HZ)
  }

  private stopPublisher() {
    if (this.publishTimer != null) {
      window.clearInterval(this.publishTimer)
      this.publishTimer = null
    }
  }

  private publishNow(v: Velocity) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this.send({
      op: 'publish',
      topic: CMD_TOPIC,
      msg: toCmdVel(v),
    })
  }

  private advertise(topic: string, type: string) {
    this.send({ op: 'advertise', topic, type })
  }

  private subscribe(topic: string, type: string) {
    this.send({ op: 'subscribe', topic, type })
  }

  private send(payload: Record<string, unknown>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify(payload))
  }

  private handleTopic(topic: string, msg: RosMessage) {
    const next = { ...this.sensors, updatedAt: Date.now() }

    if (topic === '/SensorNode/tof') {
      const range = Number(msg.range)
      next.tofMeters = Number.isFinite(range) ? range : null
    } else if (topic === '/SensorNode/light') {
      const lux = Number(msg.illuminance)
      next.lightLux = Number.isFinite(lux) ? lux : null
    } else if (topic === '/SensorNode/imu') {
      const linear = msg.linear_acceleration as RosMessage | undefined
      const angular = msg.angular_velocity as RosMessage | undefined
      next.imu = {
        ax: Number(linear?.x) || 0,
        ay: Number(linear?.y) || 0,
        az: Number(linear?.z) || 0,
        gx: Number(angular?.x) || 0,
        gy: Number(angular?.y) || 0,
        gz: Number(angular?.z) || 0,
      }
    } else if (topic === '/SensorNode/simple_battery_status') {
      next.battery = decodeBattery(msg)
    } else if (topic === this.cameraTopic) {
      this.handleCompressedImage(msg)
      return
    }

    this.sensors = next
    this.handlers.onSensors(next)
  }

  private handleCompressedImage(msg: RosMessage) {
    const data = msg.data
    if (typeof data !== 'string' || !data) return
    try {
      const binary = atob(data)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const blob = new Blob([bytes], { type: 'image/jpeg' })
      const url = URL.createObjectURL(blob)
      if (this.lastCameraUrl) URL.revokeObjectURL(this.lastCameraUrl)
      this.lastCameraUrl = url
      this.handlers.onCamera(url)
    } catch {
      // ignore decode failures
    }
  }
}

function decodeBattery(msg: RosMessage): BatteryStatus {
  const status = msg.status
  const arr = Array.isArray(status) ? status.map(Number) : []
  const stateCode = arr[0]
  const percent = Number.isFinite(arr[1]) ? Math.max(0, Math.min(100, arr[1])) : 0
  const externalPower = Boolean(arr[2])
  const state =
    stateCode === 0
      ? 'charging'
      : stateCode === 1
        ? 'discharging'
        : stateCode === 2
          ? 'full'
          : 'unknown'
  return { state, percent, externalPower }
}

export function emptySensors(): SensorSnapshot {
  return {
    battery: null,
    tofMeters: null,
    lightLux: null,
    imu: null,
    updatedAt: Date.now(),
  }
}

export function buildRosbridgeUrl(host: string, port: number) {
  const cleaned = host.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return `ws://${cleaned}:${port}`
}
