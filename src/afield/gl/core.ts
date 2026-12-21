// The least WebGL that draws this world: programs, buffers and textures. WebGL 1 calls only, so it runs on
// either context; a WebGL 2 context is asked for first because it can blur a picture of any size with distance.
export type GL = WebGLRenderingContext | WebGL2RenderingContext

export function context(canvas: HTMLCanvasElement): { gl: GL; two: boolean } | undefined {
  const opts: WebGLContextAttributes = {
    antialias: false,
    alpha: false,
    depth: true,
    stencil: true,
    powerPreference: 'low-power',
  }
  const two = canvas.getContext('webgl2', opts)
  if (two) return { gl: two, two: true }
  const one = canvas.getContext('webgl', opts)
  return one ? { gl: one, two: false } : undefined
}

// Noise made from sines needs the finer numbers wherever the graphics chip has them.
const PRECISION =
  '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'

export interface Program {
  use(): void
  /** Sets a uniform by name: one number, or 2, 3, 4 or 16 of them. A name the shader does not use is ignored. */
  set(name: string, ...v: number[] | [Float32Array]): void
  texture(name: string, unit: number, tex: WebGLTexture): void
  attrib(name: string): number
}

export function program(gl: GL, vertex: string, fragment: string): Program {
  const make = (type: number, source: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + source)
    return s
  }
  const p = gl.createProgram()!
  gl.attachShader(p, make(gl.VERTEX_SHADER, vertex))
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, PRECISION + fragment))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link failed')
  const places = new Map<string, WebGLUniformLocation | null>(),
    place = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(p, name))
      return places.get(name)!
    }
  return {
    use: () => gl.useProgram(p),
    set(name, ...v) {
      const at = place(name)
      if (!at) return
      const a = v[0]
      if (a instanceof Float32Array) gl.uniformMatrix4fv(at, false, a)
      else if (v.length === 1) gl.uniform1f(at, a)
      else if (v.length === 2) gl.uniform2f(at, a, v[1] as number)
      else if (v.length === 3) gl.uniform3f(at, a, v[1] as number, v[2] as number)
      else gl.uniform4f(at, a, v[1] as number, v[2] as number, v[3] as number)
    },
    texture(name, unit, tex) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      const at = place(name)
      if (at) gl.uniform1i(at, unit)
    },
    attrib: (name) => gl.getAttribLocation(p, name),
  }
}

/** A drawable set of triangles: one interleaved buffer of floats, and optionally 16-bit indices. */
export interface Mesh {
  draw(p: Program): void
  /** Replaces the vertices (and how many to draw) for a mesh that changes every frame. */
  update(data: Float32Array, count: number): void
}

/**
 * `layout` names each attribute and how many floats it takes, in the order they sit in a vertex.
 * An attribute the program does not use is skipped.
 */
export function mesh(
  gl: GL,
  layout: readonly (readonly [string, number])[],
  data: Float32Array,
  indices?: Uint16Array,
  dynamic = false,
): Mesh {
  const stride = layout.reduce((n, [, size]) => n + size, 0) * 4,
    vbo = gl.createBuffer()!,
    usage = dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, data, usage)
  let ibo: WebGLBuffer | undefined,
    count = indices ? indices.length : data.length / (stride / 4)
  if (indices) {
    ibo = gl.createBuffer()!
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  }
  return {
    draw(p) {
      if (!count) return
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      let offset = 0
      const used: number[] = []
      for (const [name, size] of layout) {
        const at = p.attrib(name)
        if (at >= 0) {
          gl.enableVertexAttribArray(at)
          gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset)
          used.push(at)
        }
        offset += size * 4
      }
      if (ibo) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      } else gl.drawArrays(gl.TRIANGLES, 0, count)
      for (const at of used) gl.disableVertexAttribArray(at)
    },
    update(next, n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      gl.bufferData(gl.ARRAY_BUFFER, next, gl.DYNAMIC_DRAW)
      count = n
    },
  }
}

const powerOfTwo = (n: number) => (n & (n - 1)) === 0

/**
 * A picture as a texture. Close up it keeps its square pixels; far away it is blurred down (mipmaps) where the
 * context can do that for a picture of this size, so distant ground does not sparkle as the camera moves.
 */
export function texture(gl: GL, two: boolean, source: TexImageSource & { width: number; height: number }) {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  if (two || (powerOfTwo(source.width) && powerOfTwo(source.height))) {
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  return tex
}
