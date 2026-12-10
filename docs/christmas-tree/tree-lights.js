const idleBulbIntensity = 1.25;

function makeBulbHalos(mesh, clock) {
  const vertices = mesh.geometry.getAttribute("position");
  mesh.geometry.computeBoundingBox();
  const bounds = mesh.geometry.boundingBox;
  const spacing = (bounds.max.y - bounds.min.y) * 0.025;
  const centers = [];
  const vertex = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    vertex.fromBufferAttribute(vertices, i);
    if (centers.every(center => center.distanceToSquared(vertex) > spacing * spacing)) {
      centers.push(vertex.clone());
    }
  }

  const palette = [0xffce71, 0xff6651, 0x77ccff, 0xffe6a1, 0x71e5b0];
  const geometry = new THREE.BufferGeometry().setFromPoints(centers);
  const colors = centers.flatMap((_, i) => new THREE.Color(palette[i % palette.length]).toArray());
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.1375, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.twinkleTime = clock;
    shader.vertexShader = "uniform float twinkleTime; varying float glimmer;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        glimmer = 0.76 + 0.24 * sin(twinkleTime * 1.6 + dot(position, vec3(8.3,11.1,6.7)));`);
    shader.fragmentShader = "varying float glimmer;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>", `#include <color_fragment>
        float radius = length(gl_PointCoord - 0.5) * 2.0;
        float glow = pow(max(0.0, 1.0 - radius), 2.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.7 * (1.0 - smoothstep(0.08, 0.24, radius)));
        diffuseColor.a *= glow * glimmer;`);
  };
  const halos = new THREE.Points(geometry, material);
  halos.name = "Christmas bulb halos";
  return halos;
}

AFRAME.registerComponent("tree-lights", {
  init() {
    this.clock = { value: 0 };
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
        this.bulb.emissiveIntensity = idleBulbIntensity;
        this.bulb.onBeforeCompile = (shader) => {
          shader.uniforms.twinkleTime = this.clock;
          shader.vertexShader = "varying vec3 bulbPosition;\n" + shader.vertexShader.replace(
            "#include <begin_vertex>", "#include <begin_vertex>\nbulbPosition = position;"
          );
          shader.fragmentShader = "uniform float twinkleTime;\nvarying vec3 bulbPosition;\n" +
            shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              float phase = dot(bulbPosition, vec3(8.3, 11.1, 6.7));
              totalEmissiveRadiance *= 0.82 + 0.18 * sin(twinkleTime * 1.6 + phase);`);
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
    this.clock.value += seconds;
    this.pulseAge += seconds;
    const goal = this.pulseAge < 0.85 ? 1 : 0;
    this.boost += (goal - this.boost) * (1 - Math.exp(-seconds * (goal ? 8 : 2)));
    this.bulb.emissiveIntensity = idleBulbIntensity + 2.3 * this.boost;
    this.halos.material.size = 0.1375 + 0.0625 * this.boost;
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
