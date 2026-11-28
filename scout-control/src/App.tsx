import { useState } from 'react'
import { ConnectScreen } from './components/ConnectScreen'
import { ControlDeck } from './components/ControlDeck'
import { useRobotSession } from './hooks/useRobotSession'
import type { SessionConfig } from './lib/types'

export default function App() {
  const [config, setConfig] = useState<SessionConfig | null>(null)
  const session = useRobotSession(config)

  if (!config) {
    return <ConnectScreen onConnect={setConfig} />
  }

  return (
    <ControlDeck
      session={session}
      onDisconnect={() => {
        session.disconnect()
        setConfig(null)
      }}
    />
  )
}
