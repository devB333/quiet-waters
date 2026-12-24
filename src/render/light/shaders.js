// GLSL for the lighting pass. Positions are in pixels of the low-resolution frame,
// with row 0 at the top, so "up" is -y.

export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Global illumination by ray marching through the frame's materials.
//
// Each lit pixel receives:
//   - direct light from the sun and the lantern, each checked with a shadow ray;
//   - sky light and bounced light, gathered by marching RAYS rays in all directions.
//     A ray that reaches open sky brings sky light; a ray that hits a surface brings
//     that surface's lit colour from the previous frame, so light bounces and picks
//     up colour, and over a few frames bounces again.
// Water lets light through but absorbs it with distance (red first), which is what
// darkens the depths and lets the hull cast a shadow below itself.
// The result is snapped to a few brightness steps with ordered dither.
export const lightingFragment = ({ rays, steps }) => `#version 300 es
precision highp float;
precision highp int;

#define RAYS ${rays}
#define STEPS ${steps}

uniform sampler2D uAlbedo;
uniform sampler2D uMaterial;
uniform sampler2D uPrevious;
uniform vec2 uSize;
uniform float uHorizon;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyLow;
uniform vec3 uAmbient;
uniform vec2 uSunPos;
uniform vec3 uSunColor;
uniform vec2 uLampPos;
uniform vec3 uLampColor;
uniform float uLampRadius;
uniform vec3 uWaterLog;
uniform float uGiGain;
uniform float uBounce;
uniform float uScatter;
uniform float uLevels;
uniform float uDitherWidth;
uniform float uMaxLight;

out vec4 outColor;

const int AIR = 0;
const int WATER = 1;
const int SOLID = 2;
const int GLOW = 3;

const float STEP_GROWTH = 1.09;   // gather rays take longer strides as they travel
const int stepLengthS = 120;
const float SKIN_DEPTH = 24.0;    // how far light soaks into a solid from its edge
const float SKIN_LOG = -0.045;    // log of the light kept per pixel inside a solid

const float BAYER[16] = float[16](
  0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

float bayer(ivec2 p) {
  return (BAYER[(p.x & 3) + ((p.y & 3) << 2)] + 0.5) / 16.0;
}

int materialAt(vec2 p) {
  return int(texelFetch(uMaterial, ivec2(p), 0).r * 255.0 + 0.5);
}

bool inside(vec2 p) {
  return p.x >= 0.0 && p.y >= 0.0 && p.x < uSize.x && p.y < uSize.y;
}

// Sky light arriving from direction 'dir': overhead colour for rays going straight
// up, horizon colour for level ones. Rays heading down see only the horizon's glow.
vec3 sky(vec2 dir) {
  float h = clamp(1.0 + dir.y, 0.0, 1.0);
  vec3 color = h < 0.55 ? mix(uSkyTop, uSkyMid, h / 0.55) : mix(uSkyMid, uSkyLow, (h - 0.55) / 0.45);
  return dir.y > 0.0 ? color * 0.4 : color;
}

// A ray that leaves the side of the frame while under water still has water to cross
// before it reaches the surface. Returns the log of the light lost on that stretch,
// so the edges of the screen are lit the same as the middle.
vec3 waterBeyondEdge(vec2 pos, vec2 dir) {
  if (pos.y <= uHorizon || dir.y > -0.02) return vec3(0.0);
  return uWaterLog * ((pos.y - uHorizon) / -dir.y);
}

// How much of a light at 'target' reaches p, checked every 'stepLength' pixels. A ray that starts inside a solid may
// travel SKIN_DEPTH through it, which lights the edges facing the light and leaves
// the core darker. A ray that starts under water heads off along 'firstDir' (light
// bends at the surface) and turns toward the light once it is out.
vec3 visibility(vec2 p, vec2 target, int startMaterial, vec2 firstDir, float stepLength) {
  vec2 dir = firstDir;
  bool submerged = startMaterial == WATER;
  bool skin = startMaterial == SOLID;
  float skinDistance = 0.0;
  vec3 logT = vec3(0.0);
  vec2 pos = p;
  float travelled = 0.0;
  for (int i = 0; i < stepLengthS; i++) {
    pos += dir * stepLength;
    travelled += stepLength;
    if (!inside(pos)) {
      logT += waterBeyondEdge(pos, dir);
      break;
    }
    if (!submerged && dot(target - pos, dir) < stepLength) break;
    int m = materialAt(pos);
    if (m == SOLID) {
      if (!skin) {
        // Water scatters light, so a shadow cast into it fades out with distance.
        if (startMaterial != WATER) return vec3(0.0);
        return exp(logT) * 0.75 * smoothstep(20.0, 100.0, travelled);
      }
      skinDistance += stepLength;
      if (skinDistance > SKIN_DEPTH) return vec3(0.0);
      logT += SKIN_LOG * stepLength;
    } else {
      skin = false;
      if (m == WATER) {
        logT += uWaterLog * stepLength;
      } else if (submerged) {
        submerged = false;
        dir = normalize(target - pos);
      }
    }
  }
  return exp(logT);
}

// Sky light and bounced light arriving at p from all around.
vec3 gather(vec2 p, int startMaterial, float jitter) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < RAYS; i++) {
    float angle = (float(i) + jitter) * (6.2831853 / float(RAYS));
    vec2 dir = vec2(cos(angle), sin(angle));
    vec2 pos = p;
    float stride = 1.0;
    bool skin = startMaterial == SOLID;
    float skinDistance = 0.0;
    vec3 logT = vec3(0.0);
    vec3 light = vec3(0.0);
    bool open = true; // still travelling, so it will reach the sky
    for (int s = 0; s < STEPS; s++) {
      pos += dir * stride;
      if (!inside(pos)) {
        if (pos.y > uHorizon) {
          if (dir.y > -0.02) open = false; // left the frame heading into the deep
          else logT += waterBeyondEdge(pos, dir);
        }
        break;
      }
      int m = materialAt(pos);
      if (m == SOLID) {
        if (!skin) {
          light += exp(logT) * texelFetch(uPrevious, ivec2(pos), 0).rgb * uBounce;
          open = false;
          break;
        }
        skinDistance += stride;
        if (skinDistance > SKIN_DEPTH) { open = false; break; }
        logT += SKIN_LOG * stride;
      } else {
        skin = false;
        if (m == WATER) {
          logT += uWaterLog * stride;
          light += exp(logT) * texelFetch(uPrevious, ivec2(pos), 0).rgb * (uScatter * stride);
        }
      }
      stride *= STEP_GROWTH;
    }
    if (open && (pos.y < uHorizon || !inside(pos))) light += exp(logT) * sky(dir);
    sum += light;
  }
  return sum / float(RAYS);
}

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec2 p = vec2(pixel) + 0.5;
  vec3 albedo = texelFetch(uAlbedo, pixel, 0).rgb;
  int material = materialAt(p);

  if (material == AIR || material == GLOW) {
    outColor = vec4(albedo, 1.0);
    return;
  }

  vec3 light = uAmbient;

  vec2 toSun = uSunPos - p;
  vec2 sunDir = normalize(toSun);
  // Under water the sun's rays run steeply: lean toward the sun, but never so far
  // that the ray would surface beyond it.
  float depth = max(p.y - uHorizon, 1.0);
  vec2 bent = normalize(vec2(clamp(toSun.x / depth, -0.55, 0.55), -1.0));
  light += uSunColor * visibility(p, uSunPos, material, material == WATER ? bent : sunDir, 2.0);

  vec2 toLamp = uLampPos - p;
  float lampDistance = length(toLamp);
  if (lampDistance < uLampRadius) {
    float f = 1.0 - lampDistance / uLampRadius;
    float falloff = min(f * f / (1.0 + lampDistance * lampDistance * 0.002), 0.5);
    light += uLampColor * falloff * visibility(p, uLampPos, material, toLamp / max(lampDistance, 0.001), 1.0);
  }

  light += gather(p, material, 0.5) * uGiGain;

  // Snap to a few brightness steps. Brightness is stepped as a whole, so a band keeps
  // one colour instead of each channel stepping at a different place. Water blends
  // its steps with a little dither; solid things get clean bands so small sprites
  // stay readable.
  float ditherWidth = material == WATER ? uDitherWidth : 0.0;
  float brightness = max(light.r, max(light.g, light.b));
  float level = sqrt(clamp(brightness / uMaxLight, 0.0, 1.0)) * uLevels;
  level = floor(level + 0.5 + (bayer(pixel) - 0.5) * ditherWidth) / uLevels;
  light *= level * level * uMaxLight / max(brightness, 0.0001);
  light = floor(light * 20.0 + 0.5) / 20.0; // and its tint to a coarse grid

  outColor = vec4(albedo * light, 1.0);
}`;

// Copies the lit frame to the screen, flipping it the right way up.
export const PRESENT_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uLit;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  outColor = texelFetch(uLit, ivec2(pixel.x, int(uSize.y) - 1 - pixel.y), 0);
}`;
