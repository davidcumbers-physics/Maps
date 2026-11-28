import { ZERO_VELOCITY, type Velocity } from './motion'
import { emptySensors } from './rosbridge'
import type { SensorSnapshot } from './types'

type DemoHandlers = {
  onSensors: (sensors: SensorSnapshot) => void
  onCamera: (objectUrl: string | null) => void
}

/** Simulated Scout for trying the UI without hardware. */
export class DemoRobot {
  private velocity = ZERO_VELOCITY
  private heading = 0
  private x = 0
  private y = 0
  private timer: number | null = null
  private cameraUrl: string | null = null
  private sensors = emptySensors()
  private handlers: DemoHandlers

  constructor(handlers: DemoHandlers) {
    this.handlers = handlers
  }

  start() {
    this.sensors = {
      battery: { state: 'discharging', percent: 78, externalPower: false },
      tofMeters: 0.62,
      lightLux: 240,
      imu: { ax: 0, ay: 0, az: 9.81, gx: 0, gy: 0, gz: 0 },
      updatedAt: Date.now(),
    }
    this.handlers.onSensors(this.sensors)
    this.renderCamera()
    this.timer = window.setInterval(() => this.tick(), 50)
  }

  setVelocity(v: Velocity) {
    this.velocity = v
  }

  stop() {
    this.velocity = ZERO_VELOCITY
  }

  disconnect() {
    if (this.timer != null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    if (this.cameraUrl) {
      URL.revokeObjectURL(this.cameraUrl)
      this.cameraUrl = null
      this.handlers.onCamera(null)
    }
  }

  private tick() {
    const dt = 0.05
    this.heading += this.velocity.vtheta * dt
    const c = Math.cos(this.heading)
    const s = Math.sin(this.heading)
    this.x += (this.velocity.vx * c - this.velocity.vy * s) * dt
    this.y += (this.velocity.vx * s + this.velocity.vy * c) * dt

    const moving =
      Math.abs(this.velocity.vx) +
        Math.abs(this.velocity.vy) +
        Math.abs(this.velocity.vtheta) >
      0.001

    const battery = this.sensors.battery
    const percent = battery
      ? Math.max(5, battery.percent - (moving ? 0.002 : 0.0004))
      : 78

    this.sensors = {
      battery: {
        state: percent > 99 ? 'full' : 'discharging',
        percent: Math.round(percent * 10) / 10,
        externalPower: false,
      },
      tofMeters: Math.max(
        0.05,
        0.55 + 0.25 * Math.sin(Date.now() / 1400) + Math.abs(this.velocity.vx) * 0.2,
      ),
      lightLux: 180 + 80 * Math.sin(Date.now() / 3200),
      imu: {
        ax: this.velocity.vx * 0.4 + (Math.random() - 0.5) * 0.02,
        ay: this.velocity.vy * 0.4 + (Math.random() - 0.5) * 0.02,
        az: 9.81 + (Math.random() - 0.5) * 0.03,
        gx: (Math.random() - 0.5) * 0.01,
        gy: (Math.random() - 0.5) * 0.01,
        gz: this.velocity.vtheta + (Math.random() - 0.5) * 0.02,
      },
      updatedAt: Date.now(),
    }
    this.handlers.onSensors(this.sensors)
    this.renderCamera()
  }

  private renderCamera() {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const g = ctx.createLinearGradient(0, 0, 640, 360)
    g.addColorStop(0, '#1b2a33')
    g.addColorStop(0.55, '#2f4a57')
    g.addColorStop(1, '#0f171c')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 640, 360)

    // Floor grid in robot frame
    ctx.save()
    ctx.translate(320, 220)
    ctx.rotate(-this.heading)
    ctx.strokeStyle = 'rgba(240,162,2,0.28)'
    ctx.lineWidth = 1
    for (let i = -8; i <= 8; i++) {
      const o = i * 36 - ((this.x * 40) % 36)
      ctx.beginPath()
      ctx.moveTo(-280, o)
      ctx.lineTo(280, o)
      ctx.stroke()
      const p = i * 36 - ((this.y * 40) % 36)
      ctx.beginPath()
      ctx.moveTo(p, -180)
      ctx.lineTo(p, 180)
      ctx.stroke()
    }
    ctx.restore()

    // Horizon vignette
    ctx.fillStyle = 'rgba(15,23,28,0.35)'
    ctx.fillRect(0, 0, 640, 90)

    ctx.fillStyle = '#f0a202'
    ctx.font = '600 18px Sora, sans-serif'
    ctx.fillText('DEMO CAMERA', 24, 36)
    ctx.fillStyle = 'rgba(232,240,244,0.75)'
    ctx.font = '500 13px IBM Plex Mono, monospace'
    ctx.fillText(
      `pose  x ${this.x.toFixed(2)}  y ${this.y.toFixed(2)}  θ ${((this.heading * 180) / Math.PI).toFixed(0)}°`,
      24,
      58,
    )

    // Scout body silhouette
    ctx.save()
    ctx.translate(320, 250)
    ctx.fillStyle = '#e8f0f4'
    roundRect(ctx, -28, -18, 56, 36, 8)
    ctx.fill()
    ctx.fillStyle = '#f0a202'
    roundRect(ctx, -10, -28, 20, 12, 4)
    ctx.fill()
    ctx.restore()

    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      if (this.cameraUrl) URL.revokeObjectURL(this.cameraUrl)
      this.cameraUrl = url
      this.handlers.onCamera(url)
    }, 'image/jpeg', 0.72)
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
