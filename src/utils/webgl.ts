/** True when the browser can create a WebGL2 context, which three.js requires. */
export function isWebGLAvailable(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    // Browsers cap the number of live contexts, so hand this one back
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
