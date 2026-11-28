import type { DriveInput } from '../lib/types'

type Props = {
  input: DriveInput
  onPad: (patch: Partial<DriveInput>) => void
  onStop: () => void
}

export function DrivePad({ input, onPad, onStop }: Props) {
  return (
    <section className="drive-pad" aria-label="Drive controls">
      <div className="pad-cluster">
        <PadButton
          label="Q"
          sub="yaw L"
          active={input.turnLeft}
          onChange={(down) => onPad({ turnLeft: down })}
        />
        <PadButton
          label="W"
          sub="fwd"
          active={input.forward}
          onChange={(down) => onPad({ forward: down })}
        />
        <PadButton
          label="E"
          sub="yaw R"
          active={input.turnRight}
          onChange={(down) => onPad({ turnRight: down })}
        />
        <PadButton
          label="A"
          sub="left"
          active={input.left}
          onChange={(down) => onPad({ left: down })}
        />
        <PadButton
          label="S"
          sub="back"
          active={input.back}
          onChange={(down) => onPad({ back: down })}
        />
        <PadButton
          label="D"
          sub="right"
          active={input.right}
          onChange={(down) => onPad({ right: down })}
        />
      </div>
      <button type="button" className="stop-btn" onClick={onStop}>
        STOP
      </button>
    </section>
  )
}

function PadButton({
  label,
  sub,
  active,
  onChange,
}: {
  label: string
  sub: string
  active: boolean
  onChange: (down: boolean) => void
}) {
  return (
    <button
      type="button"
      className={`pad-btn ${active ? 'active' : ''}`}
      aria-pressed={active}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onChange(true)
      }}
      onPointerUp={() => onChange(false)}
      onPointerCancel={() => onChange(false)}
      onLostPointerCapture={() => onChange(false)}
    >
      <span>{label}</span>
      <small>{sub}</small>
    </button>
  )
}
