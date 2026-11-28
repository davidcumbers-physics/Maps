import { useCallback, useState } from 'react'
import { useDriveInput } from '../hooks/useDriveInput'
import type { RobotSession } from '../lib/types'
import { CameraView } from './CameraView'
import { DrivePad } from './DrivePad'
import { SensorPanel } from './SensorPanel'

type Props = {
  session: RobotSession
  onDisconnect: () => void
}

export function ControlDeck({ session, onDisconnect }: Props) {
  const [speed, setSpeed] = useState(0.45)
  const enabled = session.state === 'connected'

  const setVelocity = useCallback(
    (v: Parameters<RobotSession['setVelocity']>[0]) => {
      session.setVelocity(v)
    },
    [session],
  )

  const stop = useCallback(() => {
    session.stop()
  }, [session])

  const { input, setPad } = useDriveInput(enabled, speed, setVelocity, stop)

  const statusLabel =
    session.state === 'connected'
      ? session.mode === 'demo'
        ? 'Demo linked'
        : 'Scout linked'
      : session.state === 'connecting'
        ? 'Connecting…'
        : session.state === 'error'
          ? 'Connection error'
          : 'Disconnected'

  return (
    <div className="control-deck">
      <header className="deck-header">
        <div>
          <p className="brand-mark compact">Moorebot</p>
          <h1>SCOUT</h1>
        </div>
        <div className="deck-status">
          <span className={`status-dot ${session.state}`} />
          <div>
            <strong>{statusLabel}</strong>
            {session.error && <p className="status-error">{session.error}</p>}
          </div>
          <button type="button" className="ghost-btn" onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      </header>

      <div className="deck-layout">
        <CameraView
          url={session.cameraUrl}
          modeLabel={session.mode === 'demo' ? 'SAMPLE FEED' : 'LIVE FEED'}
        />
        <div className="deck-side">
          <DrivePad input={input} onPad={setPad} onStop={stop} />
          <SensorPanel
            sensors={session.sensors}
            velocity={session.velocity}
            speedFraction={speed}
            onSpeed={setSpeed}
          />
        </div>
      </div>
    </div>
  )
}
