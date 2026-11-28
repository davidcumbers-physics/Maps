import { LIMITS, type Velocity } from '../lib/motion'
import type { SensorSnapshot } from '../lib/types'

type Props = {
  sensors: SensorSnapshot
  velocity: Velocity
  speedFraction: number
  onSpeed: (fraction: number) => void
}

export function SensorPanel({
  sensors,
  velocity,
  speedFraction,
  onSpeed,
}: Props) {
  const battery = sensors.battery
  return (
    <section className="sensor-panel" aria-label="Telemetry">
      <h2>Telemetry</h2>

      <div className="meter-grid">
        <Meter
          label="Battery"
          value={
            battery
              ? `${Math.round(battery.percent)}% · ${battery.state}`
              : '—'
          }
          bar={battery?.percent ?? 0}
          tone={
            battery && battery.percent < 20
              ? 'warn'
              : battery?.state === 'charging'
                ? 'good'
                : 'neutral'
          }
        />
        <Meter
          label="ToF range"
          value={
            sensors.tofMeters != null
              ? `${sensors.tofMeters.toFixed(2)} m`
              : '—'
          }
          bar={
            sensors.tofMeters != null
              ? Math.min(100, (sensors.tofMeters / 2) * 100)
              : 0
          }
        />
        <Meter
          label="Ambient light"
          value={
            sensors.lightLux != null
              ? `${Math.round(sensors.lightLux)}`
              : '—'
          }
          bar={
            sensors.lightLux != null
              ? Math.min(100, (sensors.lightLux / 500) * 100)
              : 0
          }
        />
      </div>

      <div className="velocity-readout">
        <h3>Command</h3>
        <dl>
          <div>
            <dt>vx</dt>
            <dd>{velocity.vx.toFixed(2)} m/s</dd>
          </div>
          <div>
            <dt>vy</dt>
            <dd>{velocity.vy.toFixed(2)} m/s</dd>
          </div>
          <div>
            <dt>vθ</dt>
            <dd>{velocity.vtheta.toFixed(2)} rad/s</dd>
          </div>
        </dl>
        <p className="axis-note">
          Mapped to Scout <code>/cmd_vel</code>: forward→linear.y,
          strafe→−linear.x, yaw→angular.z. Caps {LIMITS.forwardMps}/
          {LIMITS.lateralMps}/{LIMITS.yawRps}.
        </p>
      </div>

      <label className="speed-slider">
        <span>Speed {Math.round(speedFraction * 100)}%</span>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={speedFraction}
          onChange={(e) => onSpeed(Number(e.target.value))}
        />
      </label>

      {sensors.imu && (
        <div className="imu-readout">
          <h3>IMU</h3>
          <p>
            a [{sensors.imu.ax.toFixed(2)}, {sensors.imu.ay.toFixed(2)},{' '}
            {sensors.imu.az.toFixed(2)}] · ω [
            {sensors.imu.gx.toFixed(2)}, {sensors.imu.gy.toFixed(2)},{' '}
            {sensors.imu.gz.toFixed(2)}]
          </p>
        </div>
      )}
    </section>
  )
}

function Meter({
  label,
  value,
  bar,
  tone = 'neutral',
}: {
  label: string
  value: string
  bar: number
  tone?: 'neutral' | 'good' | 'warn'
}) {
  return (
    <div className={`meter tone-${tone}`}>
      <div className="meter-top">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="meter-track" aria-hidden>
        <div className="meter-fill" style={{ width: `${bar}%` }} />
      </div>
    </div>
  )
}
