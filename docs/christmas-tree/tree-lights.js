const glowStrength = 0.70;
const idleBulbIntensity = 2.15;
const haloSize = 0.12;
const holidayPalette = [0xff3848, 0x35d576, 0xffcb66].map(hex => new THREE.Color(hex));

// Each colour takes its turn over a 2.4-second cycle.
const flashVertex = `
  uniform float twinkleTime;
  attribute float lightGroup;
  varying float glimmer;
  void christmasFlash() {
    float wave = cos(twinkleTime * 2.618 - lightGroup * 2.0944);
    glimmer = 0.24 + 0.76 * smoothstep(-0.2, 0.75, wave);
  }`;

function makeBulbHalos(mesh, clock) {
  const vertices = mesh.geometry.getAttribute("position");
  mesh.geometry.computeBoundingBox();
  const bounds = mesh.geometry.boundingBox;
  const spacing = (bounds.max.y - bounds.min.y) * 0.025;
  const centers = [];
  const bulbGroups = [];
  const vertex = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    vertex.fromBufferAttribute(vertices, i);
    let nearest = centers.findIndex(center => center.distanceToSquared(vertex) <= spacing * spacing);
    if (nearest === -1) {
      nearest = centers.length;
      centers.push(vertex.clone());
    }
    bulbGroups.push(nearest % holidayPalette.length);
  }

  mesh.geometry.setAttribute("lightGroup", new THREE.Float32BufferAttribute(bulbGroups, 1));
  const geometry = new THREE.BufferGeometry().setFromPoints(centers);
  const groups = centers.map((_, i) => i % holidayPalette.length);
  geometry.setAttribute("lightGroup", new THREE.Float32BufferAttribute(groups, 1));
  const colors = groups.flatMap(group => holidayPalette[group].toArray());
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: haloSize, vertexColors: true, transparent: true, depthWrite: false,
    opacity: glowStrength, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.twinkleTime = clock;
    shader.vertexShader = flashVertex +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nchristmasFlash();")
        .replace("gl_PointSize = size;", "gl_PointSize = size * mix(0.76, 1.18, glimmer);");
    shader.fragmentShader = "varying float glimmer;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>", `#include <color_fragment>
        float radius = length(gl_PointCoord - 0.5) * 2.0;
        float glow = 1.0 - smoothstep(0.08, 1.0, radius);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.85 * (1.0 - smoothstep(0.06, 0.28, radius)));
        diffuseColor.a *= glow * glimmer;`);
  };
  const halos = new THREE.Points(geometry, material);
  halos.name = "Christmas bulb halos";
  return halos;
}

AFRAME.registerComponent("tree-lights", {
  init() {
    this.clock = { value: 0 };
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.tracked = false;
    this.boost = 0;
    this.pulseAge = Infinity;
    this.target = this.el.parentElement;
    this.onFound = () => { this.tracked = true; };
    this.onLost = () => {
      this.tracked = false;
      this.pulseAge = Infinity;
      this.boost = 0;
    };
    this.onTap = (event) => {
      if (this.tracked && this.bulb && event.target === this.el.sceneEl.canvas) {
        this.pulseAge = 0;
      }
    };
    this.onModel = ({ detail }) => {
      detail.model.traverse((part) => {
        if (part.material?.name !== "bulb") return;
        this.bulb = part.material;
        this.halos = makeBulbHalos(part, this.clock);
        part.add(this.halos);
        // Leave headroom for the tap pulse on phone displays.
        this.bulb.color.multiplyScalar(0.30);
        this.bulb.emissiveIntensity = glowStrength * idleBulbIntensity;
        this.bulb.onBeforeCompile = (shader) => {
          shader.uniforms.twinkleTime = this.clock;
          shader.uniforms.holidayColors = { value: holidayPalette };
          shader.vertexShader = flashVertex + "uniform vec3 holidayColors[3]; varying vec3 bulbTint;\n" + shader.vertexShader.replace(
            "#include <begin_vertex>", "#include <begin_vertex>\nchristmasFlash(); bulbTint = holidayColors[int(lightGroup)];"
          );
          shader.fragmentShader = "varying float glimmer; varying vec3 bulbTint;\n" +
            shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              float power = max(max(emissive.r, emissive.g), emissive.b);
              totalEmissiveRadiance = bulbTint * glimmer * power;`);
        };
        this.bulb.needsUpdate = true;
      });
    };
    this.target.addEventListener("targetFound", this.onFound);
    this.target.addEventListener("targetLost", this.onLost);
    this.el.addEventListener("model-loaded", this.onModel);
    this.el.sceneEl.addEventListener("click", this.onTap);
  },

  tick(time, delta) {
    if (!this.tracked || !this.bulb) return;
    const seconds = Math.min(delta || 0, 100) / 1000;
    if (!this.reducedMotion.matches) this.clock.value += seconds;
    this.pulseAge += seconds;
    const goal = this.pulseAge < 0.85 ? 1 : 0;
    this.boost += (goal - this.boost) * (1 - Math.exp(-seconds * (goal ? 8 : 2)));
    this.bulb.emissiveIntensity = glowStrength * (idleBulbIntensity + 2.3 * this.boost);
    this.halos.material.size = haloSize + 0.04 * this.boost;
  },

  remove() {
    if (this.halos) {
      this.halos.removeFromParent();
      this.halos.geometry.dispose();
      this.halos.material.dispose();
    }
    this.target.removeEventListener("targetFound", this.onFound);
    this.target.removeEventListener("targetLost", this.onLost);
    this.el.removeEventListener("model-loaded", this.onModel);
    this.el.sceneEl.removeEventListener("click", this.onTap);
  }
});
