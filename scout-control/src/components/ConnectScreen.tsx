import { useState } from 'react'
import type { ConnectionMode, SessionConfig } from '../lib/types'

type Props = {
  onConnect: (config: SessionConfig) => void
}

export function ConnectScreen({ onConnect }: Props) {
  const [mode, setMode] = useState<ConnectionMode>('demo')
  const [host, setHost] = useState('10.42.0.1')
  const [port, setPort] = useState('9090')
  const [cameraTopic, setCameraTopic] = useState(
    '/moorebot_scout/camera/image/compressed',
  )

  return (
    <div className="connect-screen">
      <div className="connect-atmosphere" aria-hidden />
      <div className="connect-grid" aria-hidden />

      <header className="connect-brand">
        <p className="brand-mark">Moorebot</p>
        <h1 className="brand-title">SCOUT</h1>
        <p className="brand-tagline">
          Holonomic drive pad for your Scout — rosbridge on the robot network, or
          demo mode when the bot is offline.
        </p>
      </header>

      <div className="connect-panel">
        <div className="mode-toggle" role="tablist" aria-label="Connection mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'demo'}
            className={mode === 'demo' ? 'active' : ''}
            onClick={() => setMode('demo')}
          >
            Demo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'rosbridge'}
            className={mode === 'rosbridge' ? 'active' : ''}
            onClick={() => setMode('rosbridge')}
          >
            Live rosbridge
          </button>
        </div>

        {mode === 'rosbridge' ? (
          <div className="connect-fields">
            <label>
              Scout host
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="10.42.0.1"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <label>
              Port
              <input
                value={port}
                onChange={(e) => setPort(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="9090"
                inputMode="numeric"
              />
            </label>
            <label className="span-2">
              Camera topic (CompressedImage)
              <input
                value={cameraTopic}
                onChange={(e) => setCameraTopic(e.target.value)}
                spellCheck={false}
              />
            </label>
            <p className="hint span-2">
              Join the Scout Wi‑Fi (default master <code>10.42.0.1</code>), run
              rosbridge on port 9090, then connect from this page on the same LAN.
              For JPEG via the Rust driver, keep the camera-bridge topic above.
            </p>
          </div>
        ) : (
          <p className="hint demo-hint">
            Sample data only — simulated sensors, camera, and mecanum motion. No
            robot required.
          </p>
        )}

        <button
          type="button"
          className="primary-cta"
          onClick={() =>
            onConnect({
              mode,
              host: host.trim() || '10.42.0.1',
              port: Number(port) || 9090,
              cameraTopic: cameraTopic.trim(),
            })
          }
        >
          {mode === 'demo' ? 'Open demo deck' : 'Connect to Scout'}
        </button>
      </div>

      <ul className="connect-keys">
        <li>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> drive / strafe
        </li>
        <li>
          <kbd>Q</kbd>
          <kbd>E</kbd> yaw
        </li>
        <li>
          <kbd>Space</kbd> stop
        </li>
      </ul>
    </div>
  )
}
