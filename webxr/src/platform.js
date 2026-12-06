// The browser's own XR runtime gets first choice, including tethered PC VR.
// Only fall back to stereo emulation on a desktop with keyboard-style controls.
export async function chooseEntry({secure, xr, desktop, webgl}) {
  if (!secure) return 'practice';
  try {
    if (await xr?.isSessionSupported('immersive-vr')) return 'native';
  } catch {
    // Respect blocked spatial tracking. Do not replace the browser's runtime.
    return 'practice';
  }
  return desktop && webgl ? 'simulation' : 'practice';
}
