// Draws the art over a square that covers the canvas, the right way up.
const CORNERS = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// Each point of the canvas shows the art from somewhere else. As `fallen` grows, that is
// further out (so the art shrinks into the centre) and further round (so it swirls, fastest
// nearest the centre, as matter circling a black hole does). Points very near the centre show
// nothing at all: a dark hole opens there and grows.
const BEND = `
precision mediump float;
uniform sampler2D art;
uniform float fallen;
varying vec2 at;
void main() {
  vec2 p = at - 0.5;
  float r = length(p);
  float angle = atan(p.y, p.x) + fallen * (1.0 + 10.0 * exp(-5.0 * r));
  float reach = r / (1.0 - 0.85 * fallen) + 0.02 * fallen * fallen / max(r, 0.002);
  vec2 from = 0.5 + reach * vec2(cos(angle), sin(angle));
  float inside = step(abs(from.x - 0.5), 0.5) * step(abs(from.y - 0.5), 0.5);
  gl_FragColor = texture2D(art, from) * inside;
}`

/**
 * The black hole the home page's gradient art falls into as its slide leaves, and pours back
 * out of as the slide returns. The art inside `halo` is redrawn on a canvas by the graphics
 * card, bent around its centre, and only while it is falling: at rest the picture shows as
 * it is. `fall(fallen)` takes how far it has fallen (0 as drawn, 1 gone). Until the picture
 * has loaded, and where the browser has no WebGL, the art twists and shrinks into its centre
 * instead.
 */
export function warp(halo: HTMLElement) {
  const picture = halo.querySelector('img')
  const canvas = document.createElement('canvas')
  let gl: WebGLRenderingContext | null = null
  let fallenAt: WebGLUniformLocation | null = null
  let ready = false
  let gone = false
  // What the canvas shows, so a still page is not drawn again; -1 for nothing.
  let last = -1

  const build = async () => {
    if (gone) return
    gl = canvas.getContext('webgl', { antialias: false, depth: false })
    const program = gl?.createProgram()
    if (gone || !picture || !gl || !program) return
    for (const [type, source] of [
      [gl.VERTEX_SHADER, CORNERS],
      [gl.FRAGMENT_SHADER, BEND],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    fallenAt = gl.getUniformLocation(program, 'fallen')
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    canvas.className = 'absolute inset-0 size-full'
    canvas.hidden = true
    canvas.addEventListener('webglcontextlost', () => (gone = true))
    halo.append(canvas)

    await picture.decode()
    if (gone) return
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    // The canvas is blended with the page as premultiplied colour, and the art is upright.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    ready = true
  }
  // Built while the browser has nothing else to do, so the page never waits for it. Until it is
  // ready the art twists instead. (Safari has no idle callbacks.)
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200))
  idle(() => void build().catch(() => {}))

  return {
    fall(fallen: number) {
      const bending = ready && !gone && fallen > 0
      canvas.hidden = !bending
      if (picture) picture.style.visibility = bending ? 'hidden' : ''
      halo.style.rotate = bending ? '' : `${0.3 * fallen}turn`
      halo.style.scale = bending ? '' : String(1 - 0.8 * fallen)
      if (!bending) {
        last = -1
        return
      }
      // The art is soft, and moving while it is bent, so one canvas pixel to each of the page's
      // pixels is enough, not one to each of the screen's: a phone's screen has up to nine
      // times as many, and its graphics card would draw them all every frame. Never sharper
      // than the picture itself either, which is what it draws from.
      const size = Math.min(halo.offsetWidth, picture!.naturalWidth)
      if (fallen === last && canvas.width === size) return
      last = fallen
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size
        gl!.viewport(0, 0, size, size)
      }
      gl!.uniform1f(fallenAt, fallen)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    },
    undo() {
      gone = true
      canvas.remove()
      picture?.style.removeProperty('visibility')
      for (const name of ['rotate', 'scale']) halo.style.removeProperty(name)
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
