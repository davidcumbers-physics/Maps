type Props = {
  url: string | null
  modeLabel: string
}

export function CameraView({ url, modeLabel }: Props) {
  return (
    <section className="camera-view" aria-label="Camera">
      <div className="camera-frame">
        {url ? (
          <img src={url} alt="Scout camera feed" />
        ) : (
          <div className="camera-empty">
            <p>No camera frames yet</p>
            <span>
              Live mode needs a CompressedImage topic (e.g. from{' '}
              <code>moorebot-scout camera-bridge</code>).
            </span>
          </div>
        )}
        <div className="camera-badge">{modeLabel}</div>
      </div>
    </section>
  )
}
