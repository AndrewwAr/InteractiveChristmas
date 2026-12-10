// Recover the printed square in camera space, then transform it into world space.
// The A4 master has a 125 mm image with a 37-module symbol and 4-module margins.
const printedWidth = 0.125;
const symbolWidth = printedWidth * 37 / 45;

AFRAME.registerComponent("qr-placement", {
  init() {
    this.nextScan = 0;
    this.frame = document.createElement("canvas");
    this.context = this.frame.getContext("2d", { willReadFrequently: true });
  },

  tock(time) {
    const scene = this.el;
    if (!scene.is("scanning-qr") || time < this.nextScan) return;
    this.nextScan = time + 250;
    const source = scene.canvas;
    const ratio = Math.min(1, 640 / Math.max(source.width, source.height));
    const width = Math.round(source.width * ratio);
    const height = Math.round(source.height * ratio);
    if (!width || !height) return;
    if (this.frame.width !== width || this.frame.height !== height) {
      this.frame.width = width;
      this.frame.height = height;
    }
    this.context.drawImage(source, 0, 0, width, height);
    const pixels = this.context.getImageData(0, 0, width, height);
    const qr = jsQR(pixels.data, width, height, { inversionAttempts: "dontInvert" });
    if (qr?.data !== "https://andrewwar.github.io/InteractiveChristmas/christmas-tree/") return;

    const camera = scene.camera;
    const corners = qr.location;
    const rays = [corners.topLeftCorner, corners.topRightCorner, corners.bottomRightCorner,
      corners.bottomLeftCorner].map(({ x, y }) =>
      new THREE.Vector3(2*x/width - 1, 1 - 2*y/height, 0)
        .applyMatrix4(camera.projectionMatrixInverse));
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
    const scale = 2 * symbolWidth / (a.distanceTo(b) + a.distanceTo(d));
    const center = a.clone().add(c).multiplyScalar(scale / 2);
    camera.localToWorld(center);

    // Keep the tree upright in the room, even when the sheet lies flat.
    scene.emit("qrpose", { name: "tree-qr", position: center, scale: printedWidth, scaledWidth: 1 });
  },
});
