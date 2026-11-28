import type { Velocity } from './motion'

export type ConnectionMode = 'demo' | 'rosbridge'

export type ConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'disconnected'

export type BatteryStatus = {
  state: 'charging' | 'discharging' | 'full' | 'unknown'
  percent: number
  externalPower: boolean
}

export type SensorSnapshot = {
  battery: BatteryStatus | null
  tofMeters: number | null
  lightLux: number | null
  imu: {
    ax: number
    ay: number
    az: number
    gx: number
    gy: number
    gz: number
  } | null
  updatedAt: number
}

export type SessionConfig = {
  mode: ConnectionMode
  /** rosbridge host, e.g. 10.42.0.1 */
  host: string
  /** rosbridge port, default 9090 */
  port: number
  /** Optional compressed-image topic for live camera */
  cameraTopic: string
}

export type DriveInput = {
  forward: boolean
  back: boolean
  left: boolean
  right: boolean
  turnLeft: boolean
  turnRight: boolean
}

export type RobotSession = {
  mode: ConnectionMode
  state: ConnectionState
  error: string | null
  velocity: Velocity
  sensors: SensorSnapshot
  cameraUrl: string | null
  setVelocity: (v: Velocity) => void
  stop: () => void
  disconnect: () => void
}
