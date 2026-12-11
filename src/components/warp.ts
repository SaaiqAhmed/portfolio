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
 * it is. `bend(fallen)` takes how far it has fallen (0 as drawn, 1 gone) and says whether it
 * drew it; it cannot until the picture has loaded, nor where the browser has no WebGL.
 */
export function warp(halo: HTMLElement) {
  const picture = halo.querySelector('img')
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { antialias: false })
  let ready = false
  let gone = false
  // What the canvas shows, so a still page is not drawn again; -1 for nothing.
  let last = -1

  const program = gl?.createProgram()
  if (picture && gl && program) {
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
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    canvas.className = 'absolute inset-0 size-full'
    canvas.hidden = true
    canvas.addEventListener('webglcontextlost', () => (gone = true))
    halo.append(canvas)

    // Ready once the picture has loaded, and only if the shaders built.
    picture
      .decode()
      .then(() => {
        if (gone || !gl.getProgramParameter(program, gl.LINK_STATUS)) return
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        // The canvas is blended with the page as premultiplied colour, and the art is upright.
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
        for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
          gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        ready = true
      })
      .catch(() => {})
  }

  return {
    bend(fallen: number) {
      const bending = ready && !gone && fallen > 0
      canvas.hidden = !bending
      if (picture) picture.style.visibility = bending ? 'hidden' : ''
      if (!bending) {
        last = -1
        return false
      }
      // No sharper than the picture itself, which is what it draws from.
      const size = Math.min(Math.round(halo.offsetWidth * devicePixelRatio), picture!.naturalWidth)
      if (fallen === last && canvas.width === size) return true
      last = fallen
      if (canvas.width !== size) canvas.width = canvas.height = size
      gl!.viewport(0, 0, size, size)
      gl!.uniform1f(gl!.getUniformLocation(program!, 'fallen'), fallen)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
      return true
    },
    undo() {
      gone = true
      canvas.remove()
      picture?.style.removeProperty('visibility')
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
