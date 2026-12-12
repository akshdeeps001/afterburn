import * as THREE from 'three';

const { PI, sin, cos } = Math;
const TAU = PI * 2;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const radial = (a, r, y = 0) => vec(cos(a) * r, y, sin(a) * r);
const tint = (hex, amount = 1) => new THREE.Color(hex).multiplyScalar(amount);

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A single grayscale atlas gives the palms both their torn, feather-like
// leaflets and the bands of old leaf scars around the trunks.
function palmAtlas() {
  const w = 256, h = 512;
  const pixels = new Uint8Array(w * h * 4);
  const random = randomStream(119);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + .5) / w, v = (j + .5) / h;
      let value = 1, alpha = 255;
      if (v < .73) {
        const t = (v - .012) / .702;
        const side = Math.abs(u * 2 - 1);
        const along = t - .135 * side * sin(.35 + 2.7 * t);
        const rib = along * 30 + (u < .5 ? .26 : 0);
        const slot = Math.floor(rib);
        const edge = Math.abs((rib - slot) * 2 - 1);
        const split = Math.sin(slot * 87.32 + (u < .5 ? 3.7 : 0));
        if (side > .04 && t > .09 && t < .985) {
          if (side > .9 + split * .1 - .10 * edge ||
              edge > 1.065 - side * (.21 + .33 * Math.max(0, split))) alpha = 0;
        }
        value = side < .028 ? 1 : .84 + .08 * split - .13 * edge
          + .08 * cos(38 * rib) + .03 * random();
      } else if (v < .961) {
        const phase = 39 * (v - .75) / .195 + .15 * sin(TAU * u * 2 + v * 73)
          + .04 * cos(TAU * u * 5 - v * 220);
        const f = phase - Math.floor(phase);
        value = .69 + .20 * f + .16 * random() - .32 * Math.exp(-f * 12)
          + .09 * cos(135 * u + 3 * v);
      }
      const k = (j * w + i) * 4;
      pixels[k] = pixels[k + 1] = pixels[k + 2] = Math.min(255, value * 255);
      pixels[k + 3] = alpha;
    }
  }
  const map = new THREE.DataTexture(pixels, w, h);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function plantGeometry(type, far) {
  const random = randomStream(88783);
  const pos = [], uv = [], rgb = [], idx = [];
  const vertex = (p, color, u = .5, v = .99) => {
    pos.push(p.x, p.y, p.z);
    rgb.push(color.r, color.g, color.b);
    uv.push(u, v);
    return pos.length / 3 - 1;
  };
  const quad = (a, b, c, d) => idx.push(a, b, d, b, c, d);

  // Sweep a sequence of [center, radius, color] sections along a branch.
  function stem(path, sides, bark = false, fluted = false) {
    const start = pos.length / 3;
    const width = sides + (bark ? 1 : 0);
    let axis = vec(1, 0, 0);
    for (let j = 0; j < path.length; j++) {
      const [p, radius, color] = path[j];
      const tangent = path[Math.min(path.length - 1, j + 1)][0].clone()
        .sub(path[Math.max(0, j - 1)][0]).normalize();
      if (Math.abs(tangent.dot(axis)) > .999) axis.set(0, 0, 1);
      const perp = axis.clone().cross(tangent).normalize();
      axis = tangent.clone().cross(perp);
      for (let i = 0; i < width; i++) {
        const angle = TAU * i / sides;
        const groove = fluted && i % 2 ? .84 : 1;
        const q = p.clone().addScaledVector(axis, cos(angle) * radius * groove)
          .addScaledVector(perp, sin(angle) * radius * groove);
        vertex(q, tint(color, fluted && i % 2 ? .48 : 1),
          i / sides, bark ? .75 + .195 * p.y / .8 : .99);
        if (j && i < sides) {
          const a = start + width * (j - 1) + i;
          const b = start + width * (j - 1) + (i + 1) % width;
          quad(a, a + width, b + width, b);
        }
      }
    }
  }

  const blob = (center, sx, sy, sz, base, top, n = 7, rings = 2) => {
    const bottom = vertex(center.clone().add(vec(0, -sy, 0)), tint(base));
    const peak = vertex(center.clone().add(vec(0, sy, 0)), tint(top));
    for (let j = 0; j < rings; j++) {
      const latitude = PI * (j + 1) / (rings + 1);
      const start = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const a = TAU * (i + j * .42) / n;
        const r = sin(latitude) * (.89 + .23 * random());
        const y = -cos(latitude) + (random() - .5) * .22;
        const point = center.clone().add(vec(cos(a) * sx * r, sy * y, sin(a) * sz * r));
        const color = tint(base).lerp(tint(top), (y + 1) * .5)
          .multiplyScalar(.7 + .44 * random());
        const k = vertex(point, color), next = start + (i + 1) % n;
        if (j === 0) idx.push(bottom, k, next);
        else quad(k - n, k, next, next - n);
        if (j === rings - 1) idx.push(k, peak, next);
      }
    }
  };

  if (type === 'palm') {
    const crown = vec(.124, .775, -.032);
    const path = [
      [vec(0, -.03, 0), .046, 0x66503c],
      [vec(.002, .043, 0), .032, 0x9b7962],
      [vec(.023, .22, -.004), .025, 0xa2816b],
      [vec(.061, .39, -.014), .023, 0xb3967e],
      [vec(.101, .56, -.025), .021, 0xb6977c],
      [vec(.122, .70, -.031), .020, 0x9a7550],
      [vec(.124, .75, -.032), .033, 0x68542b],
      [crown, .027, 0x6c7728],
    ];
    stem(far ? [path[0], path[2], path[4], path[7]] : path, far ? 5 : 8, !far);
    if (!far) {
      for (let i = 0; i < 5; i++) {
        const center = crown.clone().add(radial(i * 2.4, .032, -.025 - .026 * random()));
        blob(center, .02, .031, .02, 0x5a3919, 0x9e8b34, 4, 1);
      }
    }

    const count = far ? 11 : 15;
    for (let j = 0; j < count; j++) {
      const elevation = j / (count - 1);
      const a = 2.4 * j + random() * .27;
      const length = (.24 + .147 * sin(PI * elevation) - .11 * elevation ** 5)
        * (.86 + random() * .25);
      const rise = -.21 + .426 * elevation + .034 * random();
      const arc = .39 + random() * .17 - elevation * .18;
      const sway = (random() - .5) * .13;
      const width = (.045 + random() * .023) * (far ? .86 : 1);
      const lower = tint(0x354a18).lerp(tint(0x67962d), elevation);
      const upper = tint(j === 0 ? 0xb6933d : 0x577a23).lerp(tint(0xb3cc46), elevation);
      const segments = far ? 3 : 5;
      const start = pos.length / 3, stride = far ? 2 : 3;
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const h = rise * t + arc * t * (1 - t);
        const p = crown.clone().add(radial(a, length * (1.23 - .23 * t) * t, h))
          .add(radial(a + PI / 2, sway * t * t));
        const r = width * (.058 + sin(PI * t) ** .68);
        const color = lower.clone().lerp(upper, Math.sqrt(t));
        for (let side = -1; side <= 1; side += far ? 2 : 1) {
          const drop = Math.abs(side) * r * (.45 + random() * .34);
          const q = p.clone().add(radial(a + PI / 2, side * r, -drop));
          const c = color.clone().multiplyScalar(side === 0 ? 1.14 : .74 + random() * .24);
          vertex(q, c, .5 + side * .5, .012 + .702 * t);
        }
        if (i > 0) {
          const k = start + (i - 1) * stride;
          quad(k, k + 1, k + 1 + stride, k + stride);
          if (!far) quad(k + 1, k + 2, k + 2 + stride, k + 1 + stride);
        }
      }
    }
  } else if (type === 'pine') {
    stem([[vec(0, -.04, 0), .026, 0x49372b], [vec(0, .56, 0), .014, 0x88563b]], far ? 4 : 7);
    const tiers = far ? 3 : 6, n = far ? 7 : 16;
    for (let j = 0; j < tiers; j++) {
      const f = j / tiers;
      const radius = .223 * (1 - f * .82);
      const y = .14 + f * .80;
      const base = tint(0x123833).lerp(tint(0x428052), f);
      const bottom = vertex(vec(0, y + .021, 0), base.clone().multiplyScalar(.50));
      const peak = vertex(vec(0, Math.min(1, y + (far ? .47 : .34)), 0),
        tint(0x699642).lerp(tint(0x9fb756), f));
      const start = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const a = TAU * i / n + j * .67;
        const notch = i % 2 && !far;
        const radiusHere = radius * (notch ? .66 : .87 + random() * .23);
        const k = vertex(radial(a, radiusHere, y + (notch ? .061 : -.027 * random())),
          base.clone().multiplyScalar(notch ? .60 : 1.12));
        const next = start + (i + 1) % n;
        idx.push(bottom, k, next);
        if (far) idx.push(k, peak, next);
      }
      if (!far) {
        for (let i = 0; i < n; i++) {
          const a = TAU * i / n + j * .67 + .085;
          const k = vertex(radial(a, radius * (.52 + .12 * random()), y + .10 + .045 * random()),
            base.clone().lerp(tint(0x84a344), random() * .42));
          const next = start + n + (i + 1) % n;
          quad(k - n, k, next, next - n);
          idx.push(k, peak, next);
        }
      }
    }
  } else if (type === 'oak') {
    stem([[vec(0, -.04, 0), .06, 0x443627], [vec(.026, .31, -.009), .042, 0x77543f],
      [vec(.014, .66, .032), .026, 0x604b39]], far ? 4 : 8);
    if (!far) {
      for (let j = 0; j < 5; j++) {
        const a = TAU * j / 5;
        stem([[vec(.02, .22 + random() * .19, 0), .026, 0x674831],
          [radial(a, .215, .61), .013, 0x815a45]], 5);
      }
    }
    const n = far ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const y = .58 + random() * .165;
      const center = radial(i * 2.4, .178 + .086 * random(), y);
      blob(center, .26, .225, .23, 0x1d4222, i % 3 ? 0x79ac41 : 0x98b945, far ? 5 : 7, 2);
    }
    blob(vec(.024, .772, .029), .287, .23, .308, 0x244b24, 0x99bd49, 7, far ? 1 : 3);
  } else if (type === 'cactus') {
    const arm = (a, y, r, end) => {
      const path = [
        [radial(a, 0, y), .041, 0x3d7151],
        [radial(a, r * .74, y + .009), .041, 0x51834c],
        [radial(a, r, y + .08), .04, 0x629a53],
        [radial(a, r, end - .037), .036, 0x91b951],
        [radial(a, r, end), .002, 0xacce65],
      ];
      stem(path, far ? 5 : 10, false, !far);
    };
    stem([[vec(0, -.04, 0), .061, 0x927e4a], [vec(0, .12, 0), .058, 0x528149],
      [vec(0, .725, 0), .061, 0x6eaa67], [vec(0, .965, 0), .046, 0x96bd59],
      [vec(0, 1, 0), .002, 0xb4cd74]], far ? 6 : 16, false, !far);
    arm(.12, .45, .192, .82);
    arm(3.5, .31, .168, .66);
    if (!far) arm(1.89, .57, .138, .807);
  } else if (type === 'shrub') {
    const n = far ? 3 : 6;
    for (let j = 0; j < n; j++) {
      const center = j ? radial(j * 2.4, .565, .24 + .13 * random()) : vec(0, .49, 0);
      blob(center, .62, .485, .56, 0x15321b, j % 2 ? 0x88a73c : 0x6c942f, far ? 5 : 7, 2);
      if (far) continue;
      // Clusters of five-petalled flowers along the sunlit outer branches.
      for (let k = 0; k < 5; k++) {
        const a = j * 2.4 + (random() - .5) * 2;
        const tilt = .32 + random() * .82;
        const flower = center.clone().add(radial(a, sin(tilt) * .592, cos(tilt) * .49));
        const stemPoint = vertex(flower, tint(0xffd05b));
        const right = radial(a + PI / 2, .093);
        const up = radial(a, .092 * cos(tilt), -.092 * sin(tilt));
        for (let i = 0; i < 5; i++) {
          const b = TAU * i / 5;
          const petal = flower.clone().addScaledVector(right, cos(b)).addScaledVector(up, sin(b));
          const m = vertex(petal, tint(i % 2 ? 0xff477a : 0xff9a9a));
          idx.push(stemPoint, m, stemPoint + 1 + (i + 1) % 5);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  if (type === 'palm' && !far) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function plantTrees(scene, items, night = false) {
  const plants = new THREE.Group();
  plants.name = 'Roadside vegetation';
  scene.add(plants);
  const groups = new Map();
  for (const item of items) {
    const key = item.type + (item.far ? '-distant' : '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const transform = new THREE.Object3D();
  const random = randomStream(7811);
  for (const [name, list] of groups) {
    const { type, far } = list[0];
    const geometry = plantGeometry(type, far);
    if (!geometry.index.count) continue;
    const textured = type === 'palm' && !far;
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: type === 'palm' || type === 'shrub' ? THREE.DoubleSide : THREE.FrontSide,
      map: textured ? palmAtlas() : null,
      alphaTest: textured ? .46 : 0,
    });
    // Keep one shared plant mesh and material per species and detail level,
    // but bound each 210 m stretch independently for both camera and shadows.
    const sections = new Map();
    for (const tree of list) {
      const section = Math.floor((tree.z + 70) / 210);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push(tree);
    }
    for (const trees of sections.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
      mesh.name = name;
      mesh.castShadow = !far;
      mesh.receiveShadow = !far;
      for (let j = 0; j < trees.length; j++) {
        const { x, y, z, height, rot } = trees[j];
        transform.position.set(x, y, z);
        transform.rotation.y = rot ?? TAU * random();
        const diameter = height * (.88 + .25 * random());
        transform.scale.set(diameter, height, diameter * (.9 + .19 * random()));
        transform.updateMatrix();
        mesh.setMatrixAt(j, transform.matrix);
        const shade = (.80 + random() * .29) * (night ? 1.18 : 1);
        const warmth = random() - .5;
        mesh.setColorAt(j, new THREE.Color(1 + warmth * .47, 1, 1 - warmth * .49).multiplyScalar(shade));
      }
      mesh.computeBoundingSphere();
      plants.add(mesh);
    }
  }
  return plants;
}
