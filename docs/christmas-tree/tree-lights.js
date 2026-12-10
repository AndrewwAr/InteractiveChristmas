const idleBulbIntensity = 1.25;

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
  },

  remove() {
    this.target.removeEventListener("targetFound", this.onFound);
    this.target.removeEventListener("targetLost", this.onLost);
    this.el.removeEventListener("model-loaded", this.onModel);
    this.el.sceneEl.removeEventListener("click", this.onTap);
  }
});
