// Recover the printed square in camera space, then transform it into world space.
// The A4 master has a 125 mm image with a 37-module symbol and 4-module margins.
const printedWidth = 0.125;
const symbolWidth = printedWidth * 37 / 45;

AFRAME.registerComponent("qr-placement", {
  init() {
    this.resetSamples();
    this.nextScan = 0;
    this.detailPass = false;
    this.frame = document.createElement("canvas");
    this.context = this.frame.getContext("2d", { willReadFrequently: true });
  },

  resetSamples() {
    this.samples = [];
    this.lastSample = -Infinity;
  },

  tock(time) {
    const scene = this.el;
    if (!scene.is("scanning-qr") || time < this.nextScan) return;
    this.nextScan = time + 180;
    const source = scene.canvas;
    if (!source.width || !source.height) return;
    // Alternate a full-frame search with a higher-detail, diagonal view of the
    // guide. This gives the QR finder a second set of scan lines at oblique angles.
    const detail = this.detailPass;
    this.detailPass = !detail;
    const ratio = detail ? Math.min(1.5, 1080 / Math.max(source.width, source.height)) :
      Math.min(1, 800 / Math.max(source.width, source.height));
    const crop = detail ? Math.min(source.width, source.height) * 0.92 : 0;
    const width = Math.round((crop || source.width) * ratio);
    const height = Math.round((crop || source.height) * ratio);
    if (!width || !height) return;
    if (this.frame.width !== width || this.frame.height !== height) {
      this.frame.width = width;
      this.frame.height = height;
    }
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.fillStyle = "white";
    this.context.fillRect(0, 0, width, height);
    this.context.translate(width / 2, height / 2);
    if (detail) this.context.rotate(Math.PI / 4);
    this.context.scale(ratio, ratio);
    this.context.translate(-source.width / 2, -source.height / 2);
    this.context.drawImage(source, 0, 0);
    const pixels = this.context.getImageData(0, 0, width, height);
    const qr = jsQR(pixels.data, width, height, { inversionAttempts: "dontInvert" });
    if (qr?.data !== "https://andrewwar.github.io/InteractiveChristmas/christmas-tree/") return;

    const camera = scene.camera;
    const toSource = this.context.getTransform().inverse();
    const corners = qr.location;
    const rays = [corners.topLeftCorner, corners.topRightCorner, corners.bottomRightCorner,
      corners.bottomLeftCorner].map(corner => {
      const { x, y } = toSource.transformPoint(corner);
      return new THREE.Vector3(2*x/source.width - 1, 1 - 2*y/source.height, 0)
        .applyMatrix4(camera.projectionMatrixInverse);
    });
    for (const ray of rays) ray.divideScalar(-ray.z);

    // Opposite corners of a square have the same midpoint. Solve the other
    // three ray depths relative to the first, then recover metres from edge length.
    const [a, b, c, d] = rays;
    const basis = new THREE.Matrix3().set(b.x,-c.x,d.x, b.y,-c.y,d.y, b.z,-c.z,d.z);
    if (Math.abs(basis.determinant()) < 1e-7) return;
    const depths = a.clone().applyMatrix3(basis.invert());
    if (Math.min(depths.x, depths.y, depths.z) <= 0) return;
    b.multiplyScalar(depths.x);
    c.multiplyScalar(depths.y);
    d.multiplyScalar(depths.z);
    const horizontal = b.clone().sub(a);
    const vertical = d.clone().sub(a);
    const edgeWidth = horizontal.length();
    const edgeHeight = vertical.length();
    // Discard poorly resolved corners that reconstruct as a skewed rectangle.
    if (Math.abs(edgeWidth - edgeHeight) > 0.25 * Math.min(edgeWidth, edgeHeight) ||
        Math.abs(horizontal.dot(vertical)) > 0.25 * edgeWidth * edgeHeight) return;
    const scale = 2 * symbolWidth / (edgeWidth + edgeHeight);
    const center = a.clone().add(c).multiplyScalar(scale / 2);
    camera.localToWorld(center);

    if (![center.x, center.y, center.z].every(Number.isFinite)) return;

    // Compare positions in the room so the phone can move during acquisition.
    if (time - this.lastSample > 750 || this.samples.some(p => p.distanceTo(center) > 0.035)) {
      this.resetSamples();
    }
    this.lastSample = time;
    this.samples.push(center);
    if (this.samples.length < 3) return;
    const position = new THREE.Vector3();
    for (const sample of this.samples) position.add(sample);
    position.divideScalar(this.samples.length);
    this.resetSamples();
    scene.emit("qrpose", { name: "tree-qr", position });
  },
});
