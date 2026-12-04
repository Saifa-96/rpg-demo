/* Embedded in the offline inspection HTML alongside three.js and the GLB. */
/* global THREE, packed, sun */
const blob = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
const length = new DataView(blob.buffer).getUint32(12, true);
const doc = JSON.parse(new TextDecoder().decode(blob.subarray(20, 20 + length)));
const array = (index, Type) => {
  const a = doc.accessors[index],
    v = doc.bufferViews[a.bufferView];
  return new Type(blob.buffer, 28 + length + v.byteOffset, v.byteLength / 4);
};
const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector("canvas"),
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const world = new THREE.Scene();
world.background = new THREE.Color(0x363b3e);
const camera = new THREE.OrthographicCamera(-256, 256, 160, -160, 1, 12000);
const mats = doc.materials.map(
  (m) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(...m.pbrMetallicRoughness.baseColorFactor.slice(0, 3)),
      side: THREE.DoubleSide,
      flatShading: true,
    }),
);
const meshes = doc.meshes.map((m) => {
  const p = m.primitives[0],
    g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(array(p.attributes.POSITION, Float32Array), 3),
  );
  g.setIndex(new THREE.BufferAttribute(array(p.indices, Uint32Array), 1));
  g.computeVertexNormals();
  return [g, mats[p.material]];
});
for (const n of doc.nodes)
  if (n.mesh !== undefined) {
    const m = new THREE.Mesh(...meshes[n.mesh]);
    m.name = n.name;
    m.position.fromArray(n.translation);
    m.castShadow = !["Ground", "Road", "Parking shoulder"].includes(n.name);
    m.receiveShadow = true;
    world.add(m);
  }
world.add(new THREE.HemisphereLight(0xffffff, 0xb8b8b8, 1.25));
const light = new THREE.DirectionalLight(0xffffff, 2.1);
light.castShadow = true;
light.shadow.mapSize.set(4096, 2048);
light.shadow.bias = -0.00013;
world.add(light, light.target);
let cx = 256,
  cy = 160,
  span = 512,
  yaw = 0,
  pitch = 45,
  width = 1024,
  height = 640;
function render() {
  renderer.setSize(width, height, false);
  const a = (yaw * Math.PI) / 180,
    b = (pitch * Math.PI) / 180,
    target = new THREE.Vector3(cx, 0, cy * Math.SQRT2);
  camera.position
    .copy(target)
    .add(
      new THREE.Vector3(
        Math.sin(a) * Math.cos(b),
        Math.sin(b),
        Math.cos(a) * Math.cos(b),
      ).multiplyScalar(4800),
    );
  Object.assign(camera, {
    left: -span / 2,
    right: span / 2,
    top: (span * height) / width / 2,
    bottom: (-span * height) / width / 2,
  });
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  light.target.position.copy(target);
  light.position
    .copy(target)
    .add(new THREE.Vector3(-sun.run, Math.SQRT2, -sun.drop * Math.SQRT2).multiplyScalar(3600));
  const extent = Math.max(span * 0.68, 460);
  Object.assign(light.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 1,
    far: 12000,
  });
  light.shadow.camera.updateProjectionMatrix();
  renderer.render(world, camera);
}
window.inspectRoom = (x, y, s = 512, a = 0, b = 45, w = 1024, h = 640) => {
  cx = x;
  cy = y;
  span = s;
  yaw = a;
  pitch = b;
  width = w;
  height = h;
  document.querySelector("#pos").value = x;
  render();
};
const fixedShadow = new THREE.ShadowMaterial({ color: 0x000000, opacity: 1 });
const hiddenCaster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
let maskOnly = false;
window.showGroundShadow = (enabled) => {
  maskOnly = enabled;
  world.background.set(enabled ? 0xffffff : 0x363b3e);
  for (const mesh of world.children)
    if (mesh.isMesh) {
      mesh.userData.clay ??= mesh.material;
      mesh.material = enabled
        ? mesh.name === "Ground"
          ? fixedShadow
          : hiddenCaster
        : mesh.userData.clay;
      mesh.visible =
        !enabled ||
        ![
          "Road",
          "Parking shoulder",
          "nap",
          "cycle-left",
          "dog-rest",
          "sparrow",
          "roadside-body",
          "stray-feed-umber",
          "stray-feed-slate",
        ].includes(mesh.name);
      if (mesh.name === "Ground") mesh.position.y = enabled ? 0.45 * Math.SQRT2 : 0;
    }
  render();
};
document.querySelector("#shadow").onclick = () => window.showGroundShadow(!maskOnly);
document.querySelector("#start").onclick = () => window.inspectRoom(256, 160);
document.querySelector("#dog").onclick = () => window.inspectRoom(780, 210);
document.querySelector("#end").onclick = () => window.inspectRoom(3824, 160);
document.querySelector("#all").onclick = () =>
  window.inspectRoom(2040, 200, 4130, 0, 45, 2048, 230);
document.querySelector("#angle").onclick = () => window.inspectRoom(cx, cy, 600, 28, 24);
document.querySelector("#pos").oninput = (e) => {
  cx = Number(e.target.value);
  render();
};
const canvas = renderer.domElement;
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    yaw += e.movementX * 0.4;
    pitch = Math.max(6, Math.min(88, pitch + e.movementY * 0.3));
    render();
  }
};
canvas.onwheel = (e) => {
  e.preventDefault();
  span = Math.max(90, Math.min(5100, span * Math.exp(e.deltaY * 0.001)));
  render();
};
render();
