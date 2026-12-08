export function createStubs(onAdd = () => {}) {
  const noop = () => {};
  const context2d = new Proxy({ measureText: text => ({ width: text.length * 22 }) }, {
    get: (object, key) => key in object ? object[key] : noop,
  });
  const element = () => ({
    style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: () => false },
    getContext: () => context2d, addEventListener: noop, insertAdjacentHTML: noop,
    setAttribute: noop, focus: noop, blur: noop, checked: true,
  });
  const elements = new Map();
  const document = {
    createElement: element,
    querySelector: selector => {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    querySelectorAll: () => [],
    body: { prepend: noop },
  };

  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    copy(v) { return this.set(v.x, v.y, v.z); }
    subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
    length() { return Math.hypot(this.x, this.y, this.z); }
    normalize() { const n = this.length() || 1; return this.set(this.x / n, this.y / n, this.z / n); }
    addScaledVector(v, n) { return this.set(this.x + v.x * n, this.y + v.y * n, this.z + v.z * n); }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  }
  class Object3D {
    constructor() {
      this.children = [];
      this.position = new Vector3();
      this.rotation = new Vector3();
      this.scale = new Vector3(1, 1, 1);
      this.quaternion = { setFromUnitVectors: noop };
      this.userData = {};
      this.visible = true;
    }
    add(...objects) { this.children.push(...objects); onAdd(this, objects); }
    remove(object) { this.children = this.children.filter(child => child !== object); }
    traverse(fn) { fn(this); this.children.forEach(child => child.traverse(fn)); }
    lookAt() {}
    updateProjectionMatrix() {}
  }
  const THREE = { Vector3 };
  for (const name of ['Group', 'Scene', 'PerspectiveCamera']) {
    THREE[name] = class extends Object3D { constructor(...args) { super(); this.type = name; this.args = args; } };
  }
  for (const name of ['Mesh', 'Sprite']) {
    THREE[name] = class extends Object3D {
      constructor(geometry, material) {
        super(); this.type = name;
        if (name === 'Sprite') this.material = geometry;
        else Object.assign(this, { geometry, material });
      }
    };
  }
  for (const name of ['MeshLambertMaterial', 'MeshBasicMaterial', 'SpriteMaterial']) {
    THREE[name] = class { constructor(options) { this.type = name; this.options = options; } dispose() {} };
  }
  for (const name of ['BoxGeometry', 'CylinderGeometry', 'SphereGeometry', 'PlaneGeometry', 'ShapeGeometry']) {
    THREE[name] = class {
      constructor(...args) {
        this.type = name; this.args = args; this.rotationX = 0;
        this.attributes = { uv: { count: 0, getX: () => 0, getY: () => 0, setXY: noop } };
      }
      rotateX(angle) { this.rotationX += angle; }
      dispose() {}
    };
  }
  THREE.Shape = class {
    constructor() { this.points = []; }
    moveTo(x, y) { this.points.push([x, y]); }
    lineTo(x, y) { this.points.push([x, y]); }
  };
  for (const name of ['PointLight', 'HemisphereLight', 'AmbientLight', 'DirectionalLight']) {
    THREE[name] = class extends Object3D {
      constructor(color, intensity, distance, decay) {
        super(); Object.assign(this, { type: name, color, intensity, distance, decay });
      }
    };
  }
  THREE.CanvasTexture = class { constructor(canvas) { this.canvas = canvas; } };
  THREE.Color = class { constructor(value) { this.value = value; } };
  THREE.Fog = class { constructor(...args) { this.args = args; } };
  THREE.Clock = class { elapsedTime = 0; getDelta() { return 0; } };
  THREE.WebGLRenderer = class {
    domElement = element();
    setSize() {}
    setPixelRatio() {}
    render() {}
  };
  Object.assign(THREE, { SRGBColorSpace: 'srgb', RepeatWrapping: 1000, DoubleSide: 2 });
  return {
    THREE, document, window: { THREE }, matchMedia: () => ({ matches: false }),
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
    addEventListener: noop, requestAnimationFrame: noop, setTimeout: noop,
  };
}
