import { PRESENT_FRAGMENT, VERTEX, lightingFragment } from './shaders.js';

const UNIFORMS = [
  'uAlbedo', 'uMaterial', 'uPrevious', 'uSize', 'uHorizon', 'uSkyTop', 'uSkyMid', 'uSkyLow',
  'uAmbient', 'uSunPos', 'uSunColor', 'uLampPos', 'uLampColor', 'uLampRadius', 'uWaterLog',
  'uGiGain', 'uBounce', 'uScatter', 'uLevels', 'uDitherWidth', 'uMaxLight',
];

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

function link(gl, fragmentSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Shader program failed to link: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

// Lights the pixel frame on the GPU and shows it. The frame's colours and materials
// are uploaded as two small textures each frame; see shaders.js for the lighting.
export class GiLighting {
  // Returns null where WebGL2 is not available.
  static create(canvas, lighting, quality) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
    });
    return gl ? new GiLighting(canvas, gl, lighting, quality) : null;
  }

  constructor(canvas, gl, lighting, quality) {
    this.gl = gl;
    this.lighting = lighting;
    this.quality = quality;
    this.w = 0;
    this.h = 0;
    this.ready = false;
    this.waterLog = lighting.waterTransmittance.map(Math.log);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ready = false;
    });
    canvas.addEventListener('webglcontextrestored', () => this.#build());
    this.#build();
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    if (this.ready) this.#allocate();
  }

  #build() {
    const gl = this.gl;
    this.program = link(gl, lightingFragment(this.quality));
    this.uniforms = {};
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    this.present = link(gl, PRESENT_FRAGMENT);
    this.presentUniforms = {
      uLit: gl.getUniformLocation(this.present, 'uLit'),
      uSize: gl.getUniformLocation(this.present, 'uSize'),
    };
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.ready = true;
    if (this.w && this.h) this.#allocate();
  }

  #texture(internalFormat) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, this.w, this.h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  #allocate() {
    const gl = this.gl;
    for (const t of [this.albedo, this.material, ...(this.lit ?? [])]) if (t) gl.deleteTexture(t);
    for (const f of this.targets ?? []) gl.deleteFramebuffer(f);

    this.albedo = this.#texture(gl.RGBA8);
    this.material = this.#texture(gl.R8);
    // Two lit frames: each pass reads the previous one for bounced light and writes the other.
    this.lit = [this.#texture(gl.RGBA8), this.#texture(gl.RGBA8)];
    this.targets = this.lit.map((texture) => {
      const target = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return target;
    });
    this.current = 0;
  }

  // frame: { sunX, sunY, lampX, lampY, lampLevel, horizon } in pixels.
  render(buffer, frame) {
    if (!this.ready) return;
    const { gl, uniforms: u, lighting: L, w, h } = this;
    const write = this.current;
    const read = 1 - write;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.albedo);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buffer.bytes);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.material);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, buffer.mat);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.lit[read]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[write]);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.program);
    gl.uniform1i(u.uAlbedo, 0);
    gl.uniform1i(u.uMaterial, 1);
    gl.uniform1i(u.uPrevious, 2);
    gl.uniform2f(u.uSize, w, h);
    gl.uniform1f(u.uHorizon, frame.horizon);
    gl.uniform3fv(u.uSkyTop, L.skyTop);
    gl.uniform3fv(u.uSkyMid, L.skyMid);
    gl.uniform3fv(u.uSkyLow, L.skyLow);
    gl.uniform3fv(u.uAmbient, L.ambient);
    gl.uniform2f(u.uSunPos, frame.sunX, frame.sunY);
    gl.uniform3fv(u.uSunColor, L.sun);
    gl.uniform2f(u.uLampPos, frame.lampX + 0.5, frame.lampY + 0.5);
    const lamp = L.lamp.color;
    gl.uniform3f(u.uLampColor, lamp[0] * frame.lampLevel, lamp[1] * frame.lampLevel, lamp[2] * frame.lampLevel);
    gl.uniform1f(u.uLampRadius, L.lamp.radius);
    gl.uniform3fv(u.uWaterLog, this.waterLog);
    gl.uniform1f(u.uGiGain, L.giGain);
    gl.uniform1f(u.uBounce, L.bounce);
    gl.uniform1f(u.uScatter, L.scatter);
    gl.uniform1f(u.uLevels, L.levels);
    gl.uniform1f(u.uDitherWidth, L.ditherWidth);
    gl.uniform1f(u.uMaxLight, L.maxLight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.present);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.lit[write]);
    gl.uniform1i(this.presentUniforms.uLit, 0);
    gl.uniform2f(this.presentUniforms.uSize, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.current = read;
  }
}
