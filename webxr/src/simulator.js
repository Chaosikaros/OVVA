export const preset = Object.freeze({runtime:'IWER', version:'2.9.2', preset:'Meta Quest 3'});

export function installSimulator({XRDevice, metaQuest3}) {
  if (window.ovvaSimulator) return window.ovvaSimulator;
  const device = new XRDevice(metaQuest3, {stereoEnabled:true});
  device.installRuntime({forceInstall:true});
  // IWER 2.9.2 ignores framebufferScaleFactor. Change its visible canvas backing
  // buffer without changing the canvas's CSS size or the physical headset path.
  function scalePreview(canvas, scale) {
    if (device.appCanvas !== canvas) return false;
    const width = Math.max(2, 2*Math.round(innerWidth*scale/2));
    const height = Math.max(1, Math.round(innerHeight*scale));
    if (canvas.style.width !== '100vw') canvas.style.width = '100vw';
    if (canvas.style.height !== '100vh') canvas.style.height = '100vh';
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    return true;
  }
  return window.ovvaSimulator = {device, scalePreview, info:preset};
}
