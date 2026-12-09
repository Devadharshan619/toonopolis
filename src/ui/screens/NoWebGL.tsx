export function NoWebGL() {
  return (
    <main className="kolam-bg flex h-full items-center justify-center p-6 text-center">
      <div className="panel max-w-md p-6">
        <h1 className="font-display text-3xl font-extrabold text-marigold">TOONOPOLIS</h1>
        <p className="mt-3 font-display text-lg">உங்கள் உலாவியில் WebGL இயக்கப்படவில்லை.</p>
        <p className="mt-1 text-sm opacity-85">This browser or device does not have WebGL enabled, which the 3D city needs. Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration turned on.</p>
      </div>
    </main>
  )
}
