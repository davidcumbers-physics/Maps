/** Scout velocity limits from first-party motor controller. */
export const LIMITS = {
  forwardMps: 0.47,
  lateralMps: 0.2,
  yawRps: 2.9,
} as const

export type Velocity = {
  /** Forward (+) / backward (−), m/s */
  vx: number
  /** Left strafe (+) / right (−), m/s */
  vy: number
  /** Counter-clockwise (+) yaw, rad/s */
  vtheta: number
}

export const ZERO_VELOCITY: Velocity = { vx: 0, vy: 0, vtheta: 0 }

export function clampVelocity(v: Velocity): Velocity {
  return {
    vx: clamp(v.vx, -LIMITS.forwardMps, LIMITS.forwardMps),
    vy: clamp(v.vy, -LIMITS.lateralMps, LIMITS.lateralMps),
    vtheta: clamp(v.vtheta, -LIMITS.yawRps, LIMITS.yawRps),
  }
}

/**
 * Map standard [vx, vy, vtheta] into Scout `/cmd_vel` Twist axes.
 * Scout X points right; firmware swaps the linear axes.
 */
export function toCmdVel(v: Velocity) {
  const c = clampVelocity(v)
  return {
    linear: { x: -c.vy, y: c.vx, z: 0 },
    angular: { x: 0, y: 0, z: c.vtheta },
  }
}

export function scaleSpeed(fraction: number): Velocity {
  const f = clamp(fraction, 0.05, 1)
  return {
    vx: LIMITS.forwardMps * f,
    vy: LIMITS.lateralMps * f,
    vtheta: Math.min(2.0, LIMITS.yawRps) * f,
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
