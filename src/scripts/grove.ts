// the floating pine island on the home page.
// the scene is drawn in grays under one spotlight, then a post pass turns
// brightness into two tones: fine grain on the trees and things, an ordered
// pattern on the ground and clouds, ink outlines from depth, and an accent
// for whatever you're pointing at.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SectionId } from "../data/site";
import { setSound, sfx, soundOn, unlock } from "./sound";

type Section = { readonly id: SectionId; readonly title: string; readonly kana: string; readonly thing: string };

type Thing = {
  id: SectionId;
  group: THREE.Group;
  focusY: number;
  topY: number;
  lift: number;
  lit: boolean;
  facing: number;
  carried: boolean;
  held: number;
  fall: number;
  hush: number;
  radius: number;
  sway: THREE.Vector2;
  paints: { material: THREE.MeshStandardMaterial; base: THREE.Color }[];
};

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const HOME_TARGET = new THREE.Vector3(0, 1.4, 0);
const HOME_PITCH = 0.62;
const ISLAND_RADIUS = 5;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- helpers

// seeded so the island looks the same on every visit
function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gray(level: number) {
  return new THREE.Color().setRGB(level, level, level, THREE.LinearSRGBColorSpace);
}

// "grain" paints carry a faint blue tint; the post pass reads it as
// "dither this with noise and outline it" instead of the ordered pattern
function paint(level: number, grain = true) {
  const color = grain
    ? new THREE.Color().setRGB(level * 0.9, level * 0.9, level, THREE.LinearSRGBColorSpace)
    : gray(level);
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
}

function solid(geometry: THREE.BufferGeometry, material: THREE.Material, shadows = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}

function place<T extends THREE.Object3D>(object: T, x: number, y: number, z: number, rotateY = 0) {
  object.position.set(x, y, z);
  object.rotation.y = rotateY;
  return object;
}

// marks a part that animates by itself, so merging keeps it separate
function live<T extends THREE.Object3D>(object: T) {
  object.userData.live = true;
  return object;
}

function hasLive(object: THREE.Object3D) {
  let found = false;
  object.traverse((child) => {
    if (child !== object && child.userData.live) found = true;
  });
  return found;
}

// merge every mesh under these objects into one mesh per material, as children of parent
function bake(parent: THREE.Object3D, objects: THREE.Object3D[]) {
  parent.updateMatrixWorld(true);
  const toParent = parent.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, { pieces: THREE.BufferGeometry[]; shadows: boolean }>();
  // plain painted surfaces only differ by colour, so their colour moves into the geometry
  // and they all share one material
  const painted = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, metalness: 0 });
  const isPlain = (m: THREE.Material) =>
    (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !(m as THREE.MeshStandardMaterial).vertexColors && !(m as THREE.MeshStandardMaterial).map;
  for (const object of objects) {
    let mergeable = true;
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      const isMesh = mesh.isMesh && !(child as THREE.InstancedMesh).isInstancedMesh;
      if (!isMesh && !(child as THREE.Group).isGroup && !(child === object && (child as THREE.Object3D).type === "Object3D")) mergeable = false;
      if (isMesh && (Array.isArray(mesh.material) || mesh.geometry.attributes.color || child.userData.keep)) mergeable = false;
    });
    if (!mergeable) continue;
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const original = mesh.material as THREE.Material;
      const plain = isPlain(original);
      const material = plain ? painted : original;
      const piece = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(piece.attributes)) if (name !== "position" && name !== "normal") piece.deleteAttribute(name);
      if (plain) {
        const c = (original as THREE.MeshStandardMaterial).color;
        const count = piece.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
        piece.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      }
      piece.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toParent, mesh.matrixWorld));
      const bucket = buckets.get(material) ?? { pieces: [], shadows: false };
      bucket.pieces.push(piece);
      bucket.shadows ||= mesh.castShadow;
      buckets.set(material, bucket);
    });
    object.removeFromParent();
  }
  for (const [material, { pieces, shadows }] of buckets) {
    const merged = mergeGeometries(pieces);
    if (merged) parent.add(solid(merged, material, shadows));
  }
}

// merge everything under node except parts that animate by themselves (which get merged inside)
function bakeTree(node: THREE.Object3D) {
  const flat: THREE.Object3D[] = [];
  for (const child of [...node.children]) {
    if (child.userData.live || hasLive(child)) bakeTree(child);
    else if (!child.userData.keep) flat.push(child);
  }
  bake(node, flat);
}

function wrapAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// css colors come in as sRGB hex; the post pass outputs them untouched
function readColor(name: string) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace("#", "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const value = parseInt(full, 16);
  return new THREE.Vector3(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

function lathe(points: number[][], segments: number) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

// ---------------------------------------------------------------- the things on the island

// little idle animations hang off each thing's group
type Tick = (time: number) => void;
function animate(object: THREE.Object3D, tick: Tick) {
  object.userData.tick = tick;
}

let firCount = 0;

// a fir: stacked skirts turned on a lathe, then scalloped and drooped so
// the branches read as branches and no two trees match
function fir(height: number, radius: number, tiers: number, material: THREE.Material, bark: THREE.Material) {
  const group = new THREE.Group();
  const trunkHeight = height * 0.16;
  group.add(place(solid(new THREE.CylinderGeometry(radius * 0.09, radius * 0.14, trunkHeight * 1.4, 10), bark), 0, trunkHeight * 0.7, 0));

  const step = (height - trunkHeight) / (tiers + 0.9);
  const profile: number[][] = [[0, trunkHeight]];
  for (let tier = 0; tier < tiers; tier++) {
    const y = trunkHeight + tier * step;
    const r = radius * (1 - tier / (tiers + 0.6));
    profile.push([r, y], [r * 0.97, y + step * 0.12], [r * 0.5, y + step * 0.95]);
  }
  profile.push([0, height]);

  const canopy = lathe(profile, 36);
  const lobes = 6 + (firCount % 3);
  const twist = firCount * 1.7;
  firCount++;
  const positions = canopy.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const reach = Math.hypot(x, z) / radius;
    if (reach < 0.001) continue;
    const angle = Math.atan2(z, x);
    // branch tips poke out and sag a little; the middle stays put
    const scallop = 1 + 0.13 * Math.pow(Math.abs(Math.sin((angle * lobes + twist + y * 2) / 2)), 3) * reach - 0.05 * reach;
    positions.setXYZ(i, x * scallop, y - 0.14 * step * reach * reach, z * scallop);
  }
  canopy.computeVertexNormals();
  group.add(solid(canopy, material));
  return group;
}

function mushroom(size: number, cap: THREE.Material, stem: THREE.Material) {
  const group = new THREE.Group();
  group.add(place(solid(new THREE.CylinderGeometry(0.045, 0.065, 0.2, 10), stem), 0, 0.1, 0));
  const top = solid(new THREE.SphereGeometry(0.15, 16, 8, 0, TAU, 0, Math.PI / 2), cap);
  top.scale.y = 0.75;
  group.add(place(top, 0, 0.17, 0));
  group.scale.setScalar(size);
  return group;
}

function mushrooms(count: number, seed: number, cap = paint(0.85), stem = paint(0.7)) {
  const rand = random(seed);
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const shroom = mushroom(0.6 + rand() * 0.7, cap, stem);
    shroom.rotation.z = (rand() - 0.5) * 0.4;
    group.add(place(shroom, (rand() - 0.5) * 0.35, 0, (rand() - 0.5) * 0.35, rand() * 6));
  }
  return group;
}

function star(size: number, material: THREE.Material) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size;
    const a = (i / 10) * TAU + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.25,
    bevelEnabled: true,
    bevelThickness: size * 0.08,
    bevelSize: size * 0.08,
    bevelSegments: 2,
  });
  geometry.center();
  return solid(geometry, material);
}

function bigPine() {
  const group = fir(4.2, 1.15, 4, paint(0.75), paint(0.42));

  // a star on top, turning slowly
  const topper = live(place(new THREE.Group(), 0, 4.35, 0));
  const shine = paint(1);
  topper.add(star(0.32, shine));
  topper.add(place(star(0.32, shine), 0, 0, 0, Math.PI / 2));
  group.add(topper);

  // a lantern hanging off the lowest branch, lighting the grass under it
  const pivot = live(place(new THREE.Group(), 0.8, 1.0, 0.42));
  pivot.add(place(solid(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), paint(0.2)), 0, -0.2, 0));
  const frame = paint(0.25);
  pivot.add(place(solid(new THREE.CylinderGeometry(0.06, 0.12, 0.08, 6), frame), 0, -0.43, 0));
  pivot.add(place(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })), 0, -0.56, 0));
  pivot.add(place(solid(new THREE.CylinderGeometry(0.12, 0.09, 0.05, 6), frame), 0, -0.7, 0));
  const glow = new THREE.PointLight(0xffffff, 3.5, 3.2, 1.6);
  glow.position.y = -0.56;
  pivot.add(glow);
  group.add(pivot);

  animate(group, (time) => {
    topper.rotation.y = time * 0.6;
    pivot.rotation.z = Math.sin(time * 1.3) * 0.12;
    pivot.rotation.x = Math.sin(time * 0.9 + 1) * 0.06;
  });
  return group;
}

function signpost() {
  const group = new THREE.Group();
  const wood = paint(0.55);
  const boards = paint(0.92);
  const post = place(new THREE.Group(), 0, 0, 0);
  post.rotation.z = 0.07;
  post.add(place(solid(new THREE.CylinderGeometry(0.07, 0.1, 2.3, 10), wood), 0, 1.15, 0));
  post.add(place(solid(new THREE.ConeGeometry(0.12, 0.2, 10), wood), 0, 2.4, 0));

  const arrow = new THREE.Shape();
  arrow.moveTo(0.05, -0.15);
  arrow.lineTo(0.98, -0.16);
  arrow.lineTo(1.2, 0.01);
  arrow.lineTo(0.97, 0.16);
  arrow.lineTo(0.05, 0.14);
  arrow.closePath();
  const board = new THREE.ExtrudeGeometry(arrow, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  board.translate(0, 0, -0.025);
  const nail = new THREE.SphereGeometry(0.025, 6, 4);
  const groove3 = new THREE.BoxGeometry(1, 0.028, 0.008);
  const carved = paint(0.3);

  // crooked, the way a sign gets after a few winters
  [
    [1.95, 0.25, 0.08],
    [1.58, 2.6, -0.12],
    [1.21, -0.75, 0.05],
    [0.84, 1.5, -0.06],
  ].forEach(([y, turn, tilt]) => {
    const pivot = place(new THREE.Group(), 0, y, 0, turn);
    const plank = place(solid(board, boards), 0.06, 0, 0);
    plank.rotation.z = tilt;
    pivot.add(plank);
    pivot.add(place(solid(nail, paint(0.2)), 0.16, 0.01, 0.06));
    // a couple of carved lines on each face, like worn lettering
    [-1, 1].forEach((side) => {
      [
        [0.07, 0.62],
        [-0.06, 0.44],
      ].forEach(([y, length], line) => {
        const groove = place(solid(groove3, carved), 0.3 + length / 2 + line * 0.05, y, side * 0.051);
        groove.scale.x = length;
        plank.add(groove);
      });
    });
    post.add(pivot);
  });
  group.add(post);
  group.add(place(mushrooms(3, 7), 0.25, 0, 0.2));
  return group;
}

function notebook() {
  const group = new THREE.Group();
  const bark = paint(0.45);
  group.add(solid(lathe([[0, 0], [0.8, 0], [0.68, 0.1], [0.6, 0.3], [0.6, 0.7], [0.57, 0.73], [0, 0.73]], 24), bark));
  group.add(place(solid(new THREE.CylinderGeometry(0.52, 0.52, 0.02, 24), paint(0.75)), 0, 0.735, 0));
  // roots reaching into the grass
  const root = new THREE.CapsuleGeometry(0.08, 0.45, 4, 8);
  for (let i = 0; i < 5; i++) {
    const pivot = place(new THREE.Group(), 0, 0.12, 0, (i / 5) * TAU + 0.4);
    const piece = place(solid(root, bark), 0.62, -0.05, 0);
    piece.rotation.z = 1.25;
    pivot.add(piece);
    group.add(pivot);
  }
  // mushrooms growing out of the side
  const shelf = mushrooms(2, 3);
  shelf.rotation.z = -0.9;
  group.add(place(shelf, -0.6, 0.4, 0.2));

  const pages = paint(0.97);
  const cover = paint(0.3);
  const book = place(new THREE.Group(), -0.08, 0.77, 0.05, -0.35);
  [-1, 1].forEach((side) => {
    const page = place(solid(new THREE.BoxGeometry(0.42, 0.05, 0.6), pages), side * 0.22, 0.05, 0);
    page.rotation.z = side * -0.16;
    book.add(page);
  });
  book.add(place(solid(new THREE.BoxGeometry(0.9, 0.03, 0.64), cover), 0, 0, 0));
  const pencil = place(solid(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), paint(0.6)), 0.1, 0.13, 0.42);
  pencil.rotation.set(Math.PI / 2, 0, 0.9);
  book.add(pencil);
  group.add(book);

  // a mug of something warm
  const mug = place(new THREE.Group(), 0.36, 0.745, -0.3);
  mug.add(place(solid(new THREE.CylinderGeometry(0.1, 0.09, 0.2, 16), paint(0.88)), 0, 0.1, 0));
  mug.add(place(solid(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 16), paint(0.15)), 0, 0.195, 0));
  mug.add(place(solid(new THREE.TorusGeometry(0.06, 0.018, 6, 12), paint(0.88)), 0.11, 0.1, 0));
  group.add(mug);
  return group;
}

function radio() {
  const group = new THREE.Group();
  group.add(place(solid(new RoundedBoxGeometry(1.2, 0.5, 0.85, 3, 0.05), paint(0.4)), 0, 0.25, 0));

  const radioBox = live(place(new THREE.Group(), 0, 0.5, 0, 0.12));
  radioBox.add(place(solid(new RoundedBoxGeometry(1.36, 0.74, 0.46, 4, 0.1), paint(0.9)), 0, 0.37, 0));
  const ring = new THREE.TorusGeometry(0.21, 0.025, 8, 28);
  const speaker = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 28);
  speaker.rotateX(Math.PI / 2);
  const cone = new THREE.SphereGeometry(0.1, 16, 8, 0, TAU, 0, Math.PI / 2);
  cone.rotateX(Math.PI / 2);
  [-0.4, 0.4].forEach((x) => {
    radioBox.add(place(solid(speaker, paint(0.12)), x, 0.32, 0.23));
    radioBox.add(place(solid(ring, paint(0.5)), x, 0.32, 0.245));
    radioBox.add(place(solid(cone, paint(0.65)), x, 0.32, 0.25));
  });
  // the cassette window and a couple of knobs
  radioBox.add(place(solid(new RoundedBoxGeometry(0.34, 0.2, 0.04, 2, 0.02), paint(0.12)), 0, 0.5, 0.23));
  [-0.07, 0.07].forEach((x) => {
    const reel = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10);
    reel.rotateX(Math.PI / 2);
    radioBox.add(place(solid(reel, paint(0.9)), x, 0.5, 0.255));
  });
  const knob = new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12);
  [-0.14, 0.14].forEach((x) => radioBox.add(place(solid(knob, paint(0.25)), x, 0.73, 0.08)));
  const handle = place(solid(new THREE.TorusGeometry(0.44, 0.04, 8, 24, Math.PI), paint(0.3)), 0, 0.74, -0.05);
  radioBox.add(handle);
  const antenna = live(place(new THREE.Group(), 0.55, 0.74, -0.12));
  antenna.rotation.z = -0.45;
  antenna.add(place(solid(new THREE.CylinderGeometry(0.012, 0.018, 1.0, 6), paint(0.8)), 0, 0.5, 0));
  antenna.add(place(solid(new THREE.SphereGeometry(0.04, 8, 6), paint(0.8)), 0, 1.0, 0));
  radioBox.add(antenna);
  group.add(radioBox);

  // music notes floating up out of it
  const notePaint = paint(0.95);
  const notes = [0, 1, 2].map((i) => {
    const note = new THREE.Group();
    const head = solid(new THREE.SphereGeometry(0.075, 12, 8), notePaint);
    head.scale.set(1.3, 0.95, 0.7);
    head.rotation.z = 0.4;
    note.add(head);
    note.add(place(solid(new THREE.BoxGeometry(0.02, 0.26, 0.02), notePaint), 0.08, 0.13, 0));
    const flag = place(solid(new THREE.BoxGeometry(0.11, 0.03, 0.02), notePaint), 0.12, 0.24, 0);
    flag.rotation.z = -0.5;
    if (i !== 1) note.add(flag);
    // floating notes are decoration: pointing at them shouldn't pick up the radio
    note.userData.noPick = true;
    live(note);
    group.add(note);
    return note;
  });

  animate(group, (time) => {
    // a little bounce on the beat
    const beat = Math.pow(Math.abs(Math.sin(time * Math.PI * 1.1)), 6);
    radioBox.scale.set(1 + beat * 0.025, 1 - beat * 0.035, 1 + beat * 0.025);
    antenna.rotation.z = -0.45 + Math.sin(time * 2.2) * 0.05;
    notes.forEach((note, i) => {
      const phase = (time * 0.32 + i / 3) % 1;
      note.position.set(-0.35 + i * 0.35 + Math.sin(phase * 7 + i) * 0.15, 1.45 + phase * 1.6, 0.05);
      note.rotation.z = Math.sin(phase * 9 + i) * 0.3;
      note.scale.setScalar(Math.sin(phase * Math.PI) * 1.1);
    });
  });
  return group;
}

function sodaBottle() {
  const group = new THREE.Group();
  // a contour bottle: hips, a waist, a long neck
  const outline = [
    [0, 0],
    [0.27, 0],
    [0.33, 0.04],
    [0.36, 0.18],
    [0.31, 0.4],
    [0.29, 0.5],
    [0.33, 0.66],
    [0.35, 0.8],
    [0.3, 0.95],
    [0.19, 1.1],
    [0.135, 1.25],
    [0.125, 1.36],
    [0.15, 1.38],
    [0.15, 1.42],
    [0, 1.42],
  ];
  const glass = paint(0.97);
  const bottle = solid(lathe(outline, 32), glass);
  bottle.scale.setScalar(1.15);
  group.add(bottle);
  // ribs on the lower body
  const rib = new THREE.TorusGeometry(0.335, 0.018, 6, 32);
  rib.rotateX(Math.PI / 2);
  [0.12, 0.2].forEach((y) => group.add(place(solid(rib, paint(0.6)), 0, y * 1.15, 0)));

  // a crimped cap, slightly askew
  const capGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.08, 28);
  const positions = capGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.15) continue;
    const k = 1 + Math.sin(Math.atan2(z, x) * 14) * 0.07;
    positions.setXYZ(i, x * k, positions.getY(i), z * k);
  }
  capGeometry.computeVertexNormals();
  const cap = place(solid(capGeometry, paint(0.35)), 0.55, 0.04, 0.3);
  cap.rotation.x = 0.15;
  group.add(cap);

  // a bendy straw
  const straw = place(new THREE.Group(), 0.04, 1.3, 0);
  straw.rotation.z = -0.25;
  const strawPaint = paint(0.3);
  straw.add(place(solid(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 10), strawPaint), 0, 0.3, 0));
  const elbow = place(solid(new THREE.TorusGeometry(0.1, 0.035, 8, 12, Math.PI / 2), strawPaint), -0.1, 0.675, 0);
  straw.add(elbow);
  const tip = place(solid(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 10), strawPaint), -0.2, 0.775, 0);
  tip.rotation.z = Math.PI / 2;
  straw.add(tip);
  group.add(straw);
  return group;
}

function bird() {
  const group = new THREE.Group();
  const feathers = paint(0.22);
  const body = solid(new THREE.SphereGeometry(0.13, 16, 12), feathers);
  body.scale.set(1.3, 1, 1);
  group.add(place(body, 0, 0.12, 0));
  const tail = place(solid(new THREE.BoxGeometry(0.16, 0.025, 0.08), feathers), -0.2, 0.17, 0);
  tail.rotation.z = 0.5;
  group.add(tail);
  const head = live(place(new THREE.Group(), 0.12, 0.25, 0));
  head.add(solid(new THREE.SphereGeometry(0.085, 14, 10), feathers));
  const beak = place(solid(new THREE.ConeGeometry(0.03, 0.09, 8), paint(0.95)), 0.1, -0.01, 0);
  beak.rotation.z = -Math.PI / 2;
  head.add(beak);
  [-1, 1].forEach((side) => head.add(place(solid(new THREE.SphereGeometry(0.017, 6, 4), paint(1)), 0.05, 0.03, side * 0.06)));
  group.add(head);
  [-1, 1].forEach((side) => group.add(place(solid(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 4), paint(0.9)), 0, 0.02, side * 0.05)));
  group.userData.head = head;
  return group;
}

function mailbox() {
  const group = new THREE.Group();
  const stand = place(new THREE.Group(), 0, 0, 0);
  stand.rotation.z = -0.06;
  stand.rotation.x = 0.04;
  const box = paint(0.9);
  stand.add(place(solid(new THREE.BoxGeometry(0.14, 1.15, 0.14), paint(0.5)), 0, 0.575, 0));
  stand.add(place(solid(new RoundedBoxGeometry(0.52, 0.42, 0.88, 2, 0.03), box), 0, 1.36, 0));
  const lid = new THREE.CylinderGeometry(0.26, 0.26, 0.88, 24, 1, false, -Math.PI / 2, Math.PI);
  lid.rotateX(-Math.PI / 2);
  stand.add(place(solid(lid, box), 0, 1.57, 0));
  // the flag's up: there's mail
  const flag = live(place(new THREE.Group(), 0.28, 1.35, -0.2));
  flag.add(place(solid(new THREE.BoxGeometry(0.03, 0.62, 0.03), paint(0.3)), 0, 0.2, 0));
  flag.add(place(solid(new THREE.BoxGeometry(0.03, 0.17, 0.26), paint(0.85)), 0, 0.43, 0.13));
  stand.add(flag);
  const letter = place(solid(new THREE.BoxGeometry(0.34, 0.02, 0.3), paint(1)), 0, 1.38, 0.5);
  letter.rotation.x = -0.35;
  stand.add(letter);

  const robin = live(place(bird(), 0, 1.83, -0.1, Math.PI / 2));
  stand.add(robin);
  group.add(stand);

  animate(group, (time) => {
    // look around, and hop every so often
    const head = robin.userData.head as THREE.Group;
    head.rotation.y = Math.sin(time * 0.8) * 0.9 * (Math.sin(time * 0.37) > 0 ? 1 : -0.4);
    head.rotation.z = Math.max(0, Math.sin(time * 2.3)) * -0.25;
    const hop = time % 4.5;
    robin.position.y = 1.83 + (hop < 0.35 ? Math.sin((hop / 0.35) * Math.PI) * 0.18 : 0);
    flag.rotation.x = Math.sin(time * 1.7) * 0.05;
  });
  return group;
}

// a little noticeboard under its own roof, papered with what's new
function noticeboard() {
  const group = new THREE.Group();
  const wood = paint(0.5);
  const frame = place(new THREE.Group(), 0, 0, 0);
  frame.rotation.z = -0.04;
  [-1, 1].forEach((side) => {
    frame.add(place(solid(new THREE.BoxGeometry(0.1, 1.8, 0.1), wood), side * 0.6, 0.9, 0));
  });
  // the board, with a lip around it
  frame.add(place(solid(new RoundedBoxGeometry(1.3, 0.98, 0.06, 2, 0.02), paint(0.75)), 0, 1.18, 0));
  frame.add(place(solid(new THREE.BoxGeometry(1.12, 0.82, 0.02), paint(0.18)), 0, 1.18, 0.035));
  // a peaked roof to keep the rain off
  [-1, 1].forEach((side) => {
    const half = place(solid(new THREE.BoxGeometry(0.76, 0.05, 0.34), paint(0.35)), side * 0.33, 1.86, 0.02);
    half.rotation.z = side * -0.42;
    frame.add(half);
  });

  // notes pinned up at odd angles, one of them loose at the corner
  const pin = new THREE.SphereGeometry(0.028, 8, 6);
  const notes: [number, number, number, number, number][] = [
    [-0.28, 1.5, 0.4, 0.34, 0.08],
    [0.2, 1.48, 0.36, 0.28, -0.1],
    [-0.22, 1.08, 0.44, 0.26, -0.05],
  ];
  notes.forEach(([x, y, w, h, tilt]) => {
    const note = place(new THREE.Group(), x, y, 0.05);
    note.rotation.z = tilt;
    note.add(place(solid(new THREE.BoxGeometry(w, h, 0.01), paint(0.97), false), 0, -h / 2 + 0.03, 0));
    // a couple of scribbled lines
    [0.08, 0.15].forEach((drop, line) => {
      const ink = place(solid(new THREE.BoxGeometry(w * (0.6 - line * 0.15), 0.03, 0.004), paint(0.1), false), -w * 0.08, -drop, 0.007);
      note.add(ink);
    });
    note.add(place(solid(pin, paint(0.2)), 0, 0, 0.02));
    frame.add(note);
  });
  const loose = live(place(new THREE.Group(), 0.26, 1.12, 0.05));
  loose.add(place(solid(new THREE.BoxGeometry(0.32, 0.3, 0.01), paint(0.97), false), 0.0, -0.14, 0));
  loose.add(place(solid(pin, paint(0.2)), 0, 0, 0.02));
  frame.add(loose);
  group.add(frame);
  group.add(place(mushrooms(2, 11), -0.45, 0, 0.25));

  animate(group, (time) => {
    // the loose note lifts in the breeze now and then
    const gust = Math.max(0, Math.sin(time * 0.9)) ** 3;
    loose.rotation.x = -gust * 0.6 - Math.sin(time * 3.1) * 0.04;
    loose.rotation.z = Math.sin(time * 1.3) * 0.08;
  });
  return group;
}

const builders: Record<SectionId, () => THREE.Group> = {
  about: bigPine,
  projects: signpost,
  blog: notebook,
  updates: noticeboard,
  songs: radio,
  likes: sodaBottle,
  contact: mailbox,
};

// where each thing sits: [angle around the island, distance from the middle, facing].
// seen from the first view (the camera starts at angle -0.35), they're spaced evenly round
// the pine: the pine at the back in the middle, the mailbox and notebook behind on either
// side, the signpost and bottle at the sides, the radio and noticeboard at the front.
// each one faces mostly outward, since picking it up swings the camera round to that side
const spots: Record<SectionId, [number, number, number]> = {
  about: [2.79, 1.1, 0],
  contact: [-2.75, 3.0, 0.7],
  blog: [2.05, 3.0, -0.7],
  projects: [-1.8, 3.4, 0.45],
  likes: [1.1, 3.4, -0.45],
  songs: [-0.85, 3.3, 0.15],
  updates: [0.15, 3.3, -0.15],
};

// ---------------------------------------------------------------- the post pass

const ditherShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene;
    uniform sampler2D tDepth;
    uniform sampler2D tFocus;
    uniform sampler2D tFocusDepth;
    uniform vec2 uSize;
    uniform vec3 uInk;
    uniform vec3 uPaper;
    uniform vec3 uAccent;
    uniform float uFocus;
    uniform float uTime;
    uniform float uYaw;
    uniform vec2 uLight;
    varying vec2 vUv;

    // a pool of light around the cursor; everything else fades into sparse dots
    uniform float uSoft;
    uniform float uReveal;
    float vignette(vec2 uv) {
      vec2 d = (uv - uLight) * vec2(uSize.x / uSize.y, 1.0);
      float light = 1.0 - smoothstep(0.12, 0.82, length(d));
      // even the middle of the light stays a little dim; the edges go almost dark.
      // on phones it's gentler, since there's no cursor to move it around
      return mix(mix(0.05, 0.8, light), mix(0.22, 0.92, light), uSoft);
    }

    // ordered (bayer) threshold, 8x8: the tidy pattern on grass, clouds and sky
    float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
    float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
    float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

    // white noise: the film grain on trees and things
    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float value = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 5; i++) {
        value += amp * noise(p);
        p = p * 2.03 + 7.1;
        amp *= 0.5;
      }
      return value;
    }

    bool isGrain(vec3 c) { return c.b > 0.003 && (c.b - c.g) / c.b > 0.05; }

    float tone(vec3 c, bool grain) {
      float level = max(dot(c, vec3(0.299, 0.587, 0.114)), 0.0);
      level = smoothstep(0.03, 0.85, pow(level, 1.0 / 1.5));
      // lit sides of things go almost solid; the lawn and sea always stay dotted
      return grain ? 0.97 * level : 0.8 * level;
    }

    // night sky: slow dithered clouds and a faint glow behind the island
    float skyLevel(vec2 uv) {
      vec2 p = (uv - 0.5) * vec2(uSize.x / uSize.y, 1.0);
      return (1.0 - smoothstep(0.0, 0.7, length(p - vec2(0.0, 0.1)))) * 0.07;
    }

    // thick ink lines where trees and things meet whatever is behind them,
    // drawn on both sides of the edge
    float edges(sampler2D colorTex, sampler2D depthTex, vec2 uv, bool grain) {
      vec2 texel = 1.0 / uSize;
      float depth = texture2D(depthTex, uv).r;
      float ink = 0.0;
      for (int d = 1; d <= 2; d++) {
        for (int k = 0; k < 4; k++) {
          vec2 dir = k == 0 ? vec2(1.0, 0.0) : k == 1 ? vec2(-1.0, 0.0) : k == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
          vec2 q = uv + dir * texel * float(d);
          float other = texture2D(depthTex, q).r;
          if (grain) {
            if (other - depth > 0.006) ink = 1.0;
          } else if (depth - other > 0.006 && isGrain(texture2D(colorTex, q).rgb)) {
            ink = 1.0;
          }
        }
      }
      return ink;
    }

    void main() {
      vec2 px = floor(gl_FragCoord.xy);
      bool focusing = uFocus > 0.001;
      vec4 focus = texture2D(tFocus, vUv);
      bool focusHere = focusing && focus.a > 0.5;
      // when something's picked up, the rest of the island dissolves dot by dot
      bool gone = !focusHere && hash(px * 1.37 + 11.0) < uFocus;

      vec3 color = focusHere ? focus.rgb : texture2D(tScene, vUv).rgb;
      float depth = focusHere ? texture2D(tFocusDepth, vUv).r : texture2D(tDepth, vUv).r;
      bool sky = !focusHere && (gone || depth > 0.99999);
      bool grain = !sky && isGrain(color);

      float level = sky ? skyLevel(vUv) * (1.0 - uFocus) : tone(color, grain);
      // the things and props dim less than the scenery, so they stay the brightest thing around
      level *= grain ? mix(vignette(vUv), 1.0, 0.4) : vignette(vUv);
      // grain: an even, non-repeating pattern; no clumps, so shapes read cleanly
      float threshold = grain ? fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715)))) : bayer8(px);
      float on = step(threshold + 0.004, level);

      // things being pointed at are tinted red in the scene; draw them in the accent
      float warm = (color.r - color.g) / max(color.r, 0.002);
      float accent = sky ? 0.0 : step(0.3, warm) * step(0.004, color.r);
      // sparkles are pure red in the scene (pointed-at things keep some green): they shine
      // solid in the accent, even out in the dark
      if (!sky && color.r > 0.5 && color.g < 0.05 * color.r && color.b < 0.05 * color.r) {
        on = 1.0;
        accent = 1.0;
      }
      vec3 result = mix(uInk, mix(uPaper, uAccent, accent), on);

      float ink = 0.0;
      if (focusHere) ink = edges(tFocus, tFocusDepth, vUv, grain);
      else {
        if (focusing) ink = edges(tFocus, tFocusDepth, vUv, false);
        if (!gone) ink = max(ink, edges(tScene, tDepth, vUv, grain));
      }
      result = mix(result, uInk, ink);
      // on arrival, the island appears dot by dot
      if (hash(px * 0.91 + 7.0) >= uReveal) result = uInk;
      gl_FragColor = vec4(result, 1.0);
    }
  `,
};

// ---------------------------------------------------------------- start

export function startGrove(sections: readonly Section[]) {
  const root = document.documentElement;
  const canvas = document.querySelector<HTMLCanvasElement>(".grove-canvas")!;
  const tagLayer = document.querySelector<HTMLElement>(".tags")!;
  const panel = document.querySelector<HTMLElement>(".panel")!;
  const panelTitle = panel.querySelector<HTMLElement>("#panel-title")!;
  const panelThing = panel.querySelector<HTMLElement>(".panel-thing")!;
  const panelBody = panel.querySelector<HTMLElement>(".panel-body")!;
  const menuButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-open]")];
  const byId = new Map(sections.map((section) => [section.id, section]));

  // throws without WebGL, which sends the page back to the plain version
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const black = gray(0);
  scene.background = black;
  // an isometric-style camera: no perspective, like a diorama on a table
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 110);
  const target = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  // just the picked-up thing, drawn on its own so the rest can dissolve around it
  const focusTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const FOCUS_LAYER = 1;

  const post = new THREE.ShaderMaterial({
    ...ditherShader,
    uniforms: {
      tScene: { value: target.texture },
      tDepth: { value: target.depthTexture },
      uSize: { value: new THREE.Vector2(1, 1) },
      uInk: { value: readColor("--ink") },
      uPaper: { value: readColor("--paper") },
      uAccent: { value: readColor("--accent") },
      tFocus: { value: focusTarget.texture },
      tFocusDepth: { value: focusTarget.depthTexture },
      uFocus: { value: 0 },
      uTime: { value: 0 },
      uYaw: { value: 0 },
      uLight: { value: new THREE.Vector2(0.5, 0.52) },
      uSoft: { value: 0 },
      uReveal: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // even light, like a model on a well-lit table: values come from the paint, not the lamp
  scene.add(new THREE.AmbientLight(0xffffff, 0.18));
  scene.add(new THREE.HemisphereLight(0xffffff, 0x111111, 0.3));
  const spot = new THREE.DirectionalLight(0xffffff, 2.9);
  spot.position.set(-6, 16, 9);
  spot.target.position.set(0, 0, 0);
  spot.castShadow = true;
  // phones start with a smaller shadow map; it's plenty at their size
  const shadowSize = window.innerWidth < 760 ? 1024 : 2048;
  spot.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(spot.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
  spot.shadow.camera.updateProjectionMatrix();
  spot.shadow.bias = -0.0005;
  spot.shadow.normalBias = 0.02;
  scene.add(spot, spot.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.35);
  rim.position.set(8, 4, -8);
  scene.add(rim);
  // follows the camera and lights up whatever you've picked up
  const focusLight = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(focusLight, focusLight.target);

  // a dotted pool of light under whatever's picked up, only in the focus pass
  const poolGeometry = new THREE.RingGeometry(0.001, 1.7, 64, 16);
  poolGeometry.rotateX(-Math.PI / 2);
  {
    const positions = poolGeometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const reach = Math.hypot(positions.getX(i), positions.getZ(i)) / 1.7;
      // a ring of light with a darker contact shadow in the middle
      const level = 0.3 * THREE.MathUtils.smoothstep(reach, 0.05, 0.4) * Math.pow(Math.max(0, 1 - reach), 1.2);
      colors.set([level, level, level], i * 3);
    }
    poolGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  const pool = new THREE.Mesh(poolGeometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  pool.layers.set(FOCUS_LAYER);
  scene.add(pool);

  const rand = random(39);

  // static decoration, merged into a few meshes once everything is placed
  const decorItems: THREE.Object3D[] = [];
  function decor<T extends THREE.Object3D>(object: T) {
    scene.add(object);
    decorItems.push(object);
    return object;
  }
  const shroomCap = paint(0.85);
  const shroomStem = paint(0.7);

  // ---------------------------------------------------------------- the island

  const POND = new THREE.Vector2(1.2, 0.35);
  const POND_RADIUS = 0.75;

  // a wobbly coastline instead of a perfect circle
  function coast(angle: number) {
    return ISLAND_RADIUS * (1 + 0.07 * Math.sin(angle * 3 + 1.1) + 0.05 * Math.sin(angle * 5 + 2.3) + 0.025 * Math.sin(angle * 9 + 0.4));
  }

  // gentle hills, calmer toward the rim, dipping down into the pond
  function groundY(x: number, z: number) {
    let y = 0.26 * Math.sin(x * 0.85 + 1.3) * Math.cos(z * 0.75 - 0.4) + 0.11 * Math.sin(x * 1.6 - z * 1.25 + 0.7);
    const reach = Math.min(1, Math.hypot(x, z) / coast(Math.atan2(z, x)));
    y *= 1 - 0.6 * Math.pow(reach, 4);
    const pond = Math.hypot(x - POND.x, z - POND.y) / POND_RADIUS;
    y -= 0.24 * (1 - THREE.MathUtils.smoothstep(pond, 0.55, 1.35));
    return y;
  }

  // the dirt path the stepping stones sit on, from the front edge up to the big pine
  const pathAt = (t: number) => new THREE.Vector2(Math.sin(t * 3.2) * 0.55 - t * 0.9, 4.5 - t * 4.7);
  const pathSamples = Array.from({ length: 40 }, (_, i) => pathAt(i / 39));
  function pathDistance(x: number, z: number) {
    let best = Infinity;
    for (const p of pathSamples) best = Math.min(best, Math.hypot(x - p.x, z - p.y));
    return best;
  }

  // patchy grass: lighter and darker clumps, a worn path, a muddy pond bank
  function lawn(x: number, z: number) {
    let level =
      0.42 +
      0.05 * Math.sin(x * 2.1 + z * 1.3) * Math.sin(x * -1.7 + z * 2.6 + 1.2) +
      0.04 * Math.sin(x * 5.3 + 1) * Math.sin(z * 4.7) +
      0.03 * Math.sin(x * 9.1 - z * 7.3);
    const path = pathDistance(x, z);
    if (path < 0.45) level = THREE.MathUtils.lerp(0.24, level, THREE.MathUtils.smoothstep(path, 0.3, 0.45));
    const bank = Math.hypot(x - POND.x, z - POND.y) / POND_RADIUS;
    if (bank < 1.3) level = THREE.MathUtils.lerp(0.22, level, THREE.MathUtils.smoothstep(bank, 0.95, 1.3));
    return level;
  }

  // triangles between neighbouring rings of points, facing outward / upward
  function weave(rows: number, segments: number) {
    const index: number[] = [];
    for (let row = 0; row < rows - 1; row++) {
      for (let seg = 0; seg < segments; seg++) {
        const a = row * segments + seg;
        const b = row * segments + ((seg + 1) % segments);
        const c = (row + 1) * segments + seg;
        const d = (row + 1) * segments + ((seg + 1) % segments);
        index.push(a, b, c, b, d, c);
      }
    }
    return index;
  }

  function surface(points: number[], levels: number[], index: number[]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(levels.flatMap((l) => [l, l, l]), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  const SEGMENTS = 128;
  {
    // the lawn on top
    const RINGS = 28;
    const points: number[] = [];
    const levels: number[] = [];
    for (let ring = 0; ring <= RINGS; ring++) {
      for (let seg = 0; seg < SEGMENTS; seg++) {
        const angle = (seg / SEGMENTS) * TAU;
        const r = (ring / RINGS) * coast(angle);
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        points.push(x, groundY(x, z), z);
        levels.push(lawn(x, z));
      }
    }
    const top = solid(surface(points, levels, weave(RINGS + 1, SEGMENTS)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false);
    scene.add(top);

    // a grassy lip, a dark cliff band, then ragged rock tapering to a point
    const rows: [number, number, boolean][] = [
      [1.0, 0, true],
      [1.035, -0.1, true],
      [1.02, -0.3, true],
      [0.97, -0.6, false],
      [0.88, -1.05, false],
      [0.72, -1.9, false],
      [0.52, -2.8, false],
      [0.3, -3.7, false],
      [0.08, -4.4, false],
      [0, -4.8, false],
    ];
    const sidePoints: number[] = [];
    const sideLevels: number[] = [];
    rows.forEach(([scale, drop, followsGround], row) => {
      for (let seg = 0; seg < SEGMENTS; seg++) {
        const angle = (seg / SEGMENTS) * TAU;
        const edge = coast(angle);
        const ex = Math.cos(angle) * edge;
        const ez = Math.sin(angle) * edge;
        const y = followsGround ? groundY(ex, ez) + drop : drop;
        const ragged = row >= 3 ? 1 + 0.1 * Math.sin(angle * 5 + y * 1.7) + 0.06 * Math.sin(angle * 11 - y * 2.3) : 1;
        sidePoints.push(ex * scale * ragged, y, ez * scale * ragged);
        sideLevels.push(row <= 1 ? 0.4 : row === 2 ? 0.14 : THREE.MathUtils.lerp(0.1, 0.01, Math.min(1, -y / 4.4)));
      }
    });
    scene.add(solid(surface(sidePoints, sideLevels, weave(rows.length, SEGMENTS)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

    // the pond: dark water, a lily pad, and a few reeds
    const water = solid(new THREE.CircleGeometry(POND_RADIUS * 0.9, 40), paint(0.1, false), false);
    water.rotation.x = -Math.PI / 2;
    const waterY = groundY(POND.x, POND.y) + 0.13;
    decor(place(water, POND.x, waterY, POND.y));
    const pad = solid(new THREE.CircleGeometry(0.17, 20, 0.4, TAU - 0.5), paint(0.6), false);
    pad.rotation.x = -Math.PI / 2;
    decor(place(pad, POND.x - 0.2, waterY + 0.01, POND.y + 0.15));
    const reed = new THREE.ConeGeometry(0.03, 0.55, 5);
    const reedPaint = paint(0.2);
    [0.6, 1.1, 1.5, 4.2].forEach((angle, i) => {
      const x = POND.x + Math.cos(angle) * POND_RADIUS * 0.95;
      const z = POND.y + Math.sin(angle) * POND_RADIUS * 0.95;
      const stalk = solid(reed, reedPaint);
      stalk.rotation.z = (i - 1.5) * 0.12;
      decor(place(stalk, x, groundY(x, z) + 0.25, z));
    });
  }

  // stepping stones along the path
  const stone = new THREE.CylinderGeometry(1, 1, 0.06, 16);
  const stonePaint = paint(0.55, false);
  for (let i = 0; i < 8; i++) {
    const p = pathAt(i / 7);
    const x = p.x + (i % 2 ? 0.14 : -0.14);
    const pebble = solid(stone, stonePaint, false);
    pebble.scale.set(0.24 + rand() * 0.06, 1, 0.2 + rand() * 0.05);
    decor(place(pebble, x, groundY(x, p.y) + 0.035, p.y, rand() * 3));
  }

  // the seven things
  const things: Thing[] = sections.map((section) => {
    const group = builders[section.id]();
    if (section.id !== "about") group.scale.setScalar(1.3);
    const [angle, distance, facing] = spots[section.id];
    const gx = Math.sin(angle) * distance;
    const gz = Math.cos(angle) * distance;
    place(group, gx, groundY(gx, gz), gz, angle + facing);

    const paints: Thing["paints"] = [];
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        // each thing gets its own materials so it can light up alone
        if (!paints.some((p) => p.material === child.material)) {
          paints.push({ material: child.material, base: child.material.color.clone() });
        }
      }
    });

    // an invisible box around it, so it's easy to point at
    const bounds = new THREE.Box3().setFromObject(group);
    const size = bounds.getSize(new THREE.Vector3()).multiplyScalar(1.0);
    const center = bounds.getCenter(new THREE.Vector3());
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.copy(group.worldToLocal(center.clone()));
    hitbox.userData.thing = section.id;
    hitbox.userData.keep = true;
    // a slim box around the post and boards, not the mushrooms beside it
    hitbox.scale.set(0.55, 0.9, 0.55);
    group.add(hitbox);
    scene.add(group);

    group.userData.thingId = section.id;
    return {
      id: section.id,
      group,
      // heights measured from where it stands, so they hold up on the hills
      focusY: center.y - group.position.y,
      // where its name tag floats; the radio's antenna doesn't count
      topY: section.id === "songs" ? 1.75 : bounds.max.y - group.position.y,
      radius: (Math.max(size.x, size.z) / 2) * 0.72,
      lift: 0,
      lit: false,
      facing: group.rotation.y,
      carried: false,
      held: 0,
      fall: 0,
      hush: 0,
      sway: new THREE.Vector2(),
      paints,
    };
  });
  const hitboxes = things.map((thing) => thing.group.children.at(-1)!);

  // background firs, kept clear of the things and the front of the island
  const firLight = paint(0.06, false);
  const firDark = paint(0.035, false);
  const bark = paint(0.03, false);
  const taken = things.map((thing) => new THREE.Vector2(thing.group.position.x, thing.group.position.z));
  // keep the pond clear too
  taken.push(POND.clone(), POND.clone().add(new THREE.Vector2(0.5, 0)), POND.clone().add(new THREE.Vector2(-0.5, 0)));
  // trees that duck out of the way when they'd block whatever you picked up
  const scenery: {
    tree: THREE.Group;
    rest: THREE.Vector2;
    phase: number;
    bounds: THREE.Sphere;
    radius: number;
    grow: number;
    goal: number;
  }[] = [];
  for (let tries = 0, placed = 0; tries < 500 && placed < 7; tries++) {
    const angle = rand() * TAU;
    const distance = 2.6 + rand() * 2;
    const spotXZ = new THREE.Vector2(Math.sin(angle) * distance, Math.cos(angle) * distance);
    // only behind the things (as first seen), so nothing blocks them
    if (Math.cos(angle + 0.35) > -0.15) continue;
    if (taken.some((other) => other.distanceTo(spotXZ) < 1.2)) continue;
    taken.push(spotXZ);
    placed++;
    const height = 1.5 + rand() * 2.2;
    const tree = fir(height, height * (0.26 + rand() * 0.06), 3 + Math.round(rand()), rand() > 0.5 ? firLight : firDark, bark);
    place(tree, spotXZ.x, groundY(spotXZ.x, spotXZ.y) - 0.05, spotXZ.y, rand() * 6);
    tree.rotation.x = (rand() - 0.5) * 0.12;
    tree.rotation.z = (rand() - 0.5) * 0.12;
    scene.add(tree);
    scenery.push({
      tree,
      rest: new THREE.Vector2(tree.rotation.x, tree.rotation.z),
      phase: rand() * 6,
      bounds: new THREE.Sphere(new THREE.Vector3(spotXZ.x, groundY(spotXZ.x, spotXZ.y) + height / 2, spotXZ.y), height * 0.55),
      radius: height * 0.28,
      grow: 1,
      goal: 1,
    });
  }

  let shroom: THREE.Group | null = null;
  let boing = 0;
  // mushrooms, rocks, a fallen log, and grass in between everything
  function freeSpot(clearance: number) {
    for (let tries = 0; tries < 80; tries++) {
      const angle = rand() * TAU;
      const distance = 0.6 + rand() * 4.1;
      const spotXZ = new THREE.Vector2(Math.sin(angle) * distance, Math.cos(angle) * distance);
      if (taken.every((other) => other.distanceTo(spotXZ) > clearance)) {
        taken.push(spotXZ);
        return spotXZ;
      }
    }
    return null;
  }
  {
    const log = freeSpot(1.2);
    if (log) {
      const wood = place(new THREE.Group(), log.x, groundY(log.x, log.y) + 0.16, log.y, rand() * 6);
      const body = solid(new THREE.CylinderGeometry(0.16, 0.18, 1.3, 16), paint(0.38));
      body.rotation.z = Math.PI / 2;
      wood.add(body);
      [-1, 1].forEach((side) => {
        const ring = solid(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16), paint(0.78));
        ring.rotation.z = Math.PI / 2;
        wood.add(place(ring, side * 0.655, 0, 0));
      });
      wood.add(place(mushrooms(2, 21, shroomCap, shroomStem), 0.2, 0.12, 0.05));
      decor(wood);
    }
    for (let i = 0; i < 2; i++) {
      const where = freeSpot(0.7);
      if (!where) continue;
      const patch = place(mushrooms(2 + Math.floor(rand() * 3), 100 + i, shroomCap, shroomStem), where.x, groundY(where.x, where.y), where.y);
      // the poke-able one stays separate so it can squash
      if (i === 0) scene.add(patch);
      else decor(patch);
      // the first patch can be poked. it does nothing. it just goes boing
      if (i === 0) shroom = patch;
    }
    const rock = new THREE.DodecahedronGeometry(1, 1);
    const rockPaint = paint(0.34);
    for (let i = 0; i < 3; i++) {
      const where = freeSpot(0.5);
      if (!where) continue;
      const stone = solid(rock, rockPaint);
      stone.scale.set(0.14 + rand() * 0.16, 0.09 + rand() * 0.08, 0.12 + rand() * 0.14);
      decor(place(stone, where.x, groundY(where.x, where.y) + 0.03, where.y, rand() * 6));
    }
    const blade = new THREE.ConeGeometry(0.05, 0.32, 5);
    const grass = paint(0.3);
    for (let i = 0; i < 6; i++) {
      const where = freeSpot(0.3);
      if (!where) continue;
      for (let b = 0; b < 4; b++) {
        const leaf = solid(blade, grass);
        leaf.rotation.set((rand() - 0.5) * 0.6, 0, (b - 1.5) * 0.3);
        decor(place(leaf, where.x + (b - 1.5) * 0.05, groundY(where.x, where.y) + 0.13, where.y + (rand() - 0.5) * 0.08));
      }
    }
  }

  // a few small islets drifting among the clouds
  const islets: { group: THREE.Group; baseY: number; phase: number }[] = [];
  [
    [0.95, 10.5, -2.2, 1.1],
    [2.35, 11.5, -3.2, 0.8],
    [5.2, 12, -2.8, 1.3],
  ].forEach(([angle, distance, y, size]) => {
    const group = new THREE.Group();
    const rock = lathe([[0, -1.6], [0.6, -1.1], [0.95, -0.45], [1.05, -0.12], [0.95, 0], [0, 0]], 20);
    group.add(solid(rock, paint(0.26, false)));
    const count = 1 + Math.floor(rand() * 2.5);
    for (let i = 0; i < count; i++) {
      const height = 0.9 + rand() * 0.8;
      group.add(place(fir(height, height * 0.3, 3, firLight, bark), (rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9));
    }
    group.scale.setScalar(size);
    scene.add(place(group, Math.sin(angle) * distance, y, Math.cos(angle) * distance, rand() * 6));
    islets.push({ group, baseY: y, phase: rand() * 6 });
  });

  // a still sea far below, tiled like a round chessboard
  const sea = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vWorld;
      void main() {
        float r = length(vWorld);
        // thin ripple lines on dark water, fading out toward the edges
        // a round chessboard: rings of near-square tiles, each ring turning
        // slowly against its neighbours
        float ringWidth = 1.25;
        float ring = floor(r / ringWidth);
        float tiles = max(4.0, 2.0 * floor(3.14159 * (ring + 0.5) + 0.5));
        float spin = (mod(ring, 2.0) < 0.5 ? 1.0 : -1.0) * uTime * 0.006 / (ring + 1.0);
        float turn = fract(atan(vWorld.y, vWorld.x) / 6.28318 + 0.5 + spin);
        float checker = mod(ring + floor(turn * tiles), 2.0);
        // dim right under the island so its edge stands out, brightest a little way off
        float fade = smoothstep(4.0, 11.0, r) * mix(0.5, 1.0, 1.0 - smoothstep(12.0, 42.0, r));
        float level = mix(0.03, fade * mix(0.06, 0.18, checker) + 0.03, fade);
        gl_FragColor = vec4(vec3(level), 1.0);
      }
    `,
  });
  const seaPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), sea);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.y = -7;
  scene.add(seaPlane);

  // ---------------------------------------------------------------- merging
  // drawing hundreds of small pieces one by one is what costs the most, so anything
  // that doesn't move on its own is merged into one mesh per material
  bake(scene, decorItems);
  for (const islet of islets) bakeTree(islet.group);
  for (const thing of things) {
    bakeTree(thing.group);
    thing.paints = [];
    thing.group.traverse((child) => {
      const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if ((child as THREE.Mesh).isMesh && material?.isMeshStandardMaterial && !thing.paints.some((p) => p.material === material)) {
        thing.paints.push({ material, base: material.color.clone() });
      }
    });
  }
  for (const piece of scenery) bakeTree(piece.tree);

  // fireflies drifting low over the grass
  const flies = Array.from({ length: 14 }, () => {
    const angle = rand() * TAU;
    const distance = 1 + rand() * 3.6;
    const x = Math.sin(angle) * distance;
    const z = Math.cos(angle) * distance;
    return { x, z, y: groundY(x, z) + 0.6 + rand() * 1.4, speed: 0.15 + rand() * 0.2, blink: 0.6 + rand() * 0.9, phase: rand() * 6 };
  });
  const fireflies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), flies.length);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  // four-point sparkles that twinkle in the air around the island. they have their own
  // seed so adding them didn't move anything else
  const sparkleRand = random(3939);
  const sparkleShape = new THREE.Shape();
  for (let i = 0; i <= 8; i++) {
    const radius = i % 2 === 0 ? 1 : 0.26;
    const angle = (i / 8) * TAU;
    if (i === 0) sparkleShape.moveTo(0, radius);
    else sparkleShape.lineTo(Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  const twinkles = Array.from({ length: 12 }, () => {
    const angle = sparkleRand() * TAU;
    const distance = 5.4 + sparkleRand() * 3.2;
    return {
      x: Math.sin(angle) * distance,
      y: 0.5 + sparkleRand() * 6,
      z: Math.cos(angle) * distance,
      size: 0.2 + sparkleRand() * 0.16,
      speed: 0.5 + sparkleRand() * 0.6,
      phase: sparkleRand() * TAU,
      spin: (sparkleRand() - 0.5) * 0.8,
    };
  });
  // pure red is how the post pass knows a sparkle: it draws them solid in the accent
  const sparkles = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(sparkleShape),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1, 0, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide }),
    twinkles.length,
  );
  sparkles.frustumCulled = false;
  scene.add(sparkles);

  // soda bubbles drifting up around the island, and fizzing out of the bottle
  const bubbleCount = 90;
  const bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), bubbleCount);
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  const bottle = things.find((thing) => thing.id === "likes")!;
  const fizz = 18;
  const bubbleState = Array.from({ length: bubbleCount }, (_, i) => spawnBubble(i, true));

  function spawnBubble(i: number, anywhere: boolean) {
    if (i < fizz) {
      const top = bottle.group.position.clone().add(new THREE.Vector3(0, 2.15, 0));
      return {
        x: top.x + (rand() - 0.5) * 0.12,
        y: top.y + (anywhere ? rand() * 2.6 : 0),
        z: top.z + (rand() - 0.5) * 0.12,
        speed: 0.6 + rand() * 0.5,
        size: 0.025 + rand() * 0.025,
        phase: rand() * 6,
        ceiling: top.y + 2.6,
      };
    }
    const angle = rand() * TAU;
    const distance = 2 + rand() * 9;
    return {
      x: Math.sin(angle) * distance,
      y: anywhere ? -8 + rand() * 17 : -9 - rand() * 2,
      z: Math.cos(angle) * distance,
      speed: 0.25 + rand() * 0.35,
      size: 0.03 + rand() * 0.04,
      phase: rand() * 6,
      ceiling: 9,
    };
  }

  // ---------------------------------------------------------------- name tags

  const tags = new Map<SectionId, HTMLButtonElement>();
  // the name, with its little Japanese caption underneath
  function label(tag: HTMLButtonElement, section: Section) {
    const title = document.createElement("span");
    title.className = "tag-title";
    title.textContent = section.title;
    const kana = document.createElement("span");
    kana.className = "tag-kana";
    kana.lang = "ja";
    kana.textContent = section.kana;
    tag.replaceChildren(title, kana);
  }
  for (const section of sections) {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag";
    label(tag, section);
    // the menu already covers keyboards and screen readers
    tag.tabIndex = -1;
    tag.addEventListener("click", () => (opened === section.id ? close(true) : open(section.id)));
    tag.addEventListener("pointerenter", () => {
      menuHovered = section.id;
      sfx.tick();
    });
    tag.addEventListener("pointerleave", () => (menuHovered = null));
    tagLayer.append(tag);
    tags.set(section.id, tag);
  }
  const anchor = new THREE.Vector3();

  // ---------------------------------------------------------------- camera

  const view = { yaw: -0.35, pitch: HOME_PITCH, zoom: 1.2, target: HOME_TARGET.clone(), shiftX: 0, shiftY: 0 };
  const goal = { ...view, target: HOME_TARGET.clone() };
  let userZoom = 1.2;
  let width = 1;
  let height = 1;

  // name tags that would overlap nudge each other upward, easing so they don't jump
  const placed: { tag: HTMLButtonElement; x: number; y: number }[] = [];
  const tagSize = new Map<HTMLButtonElement, { w: number; h: number }>();
  const tagNudge = new Map<HTMLButtonElement, number>();
  function measureTags() {
    for (const tag of tags.values()) tagSize.set(tag, { w: tag.offsetWidth, h: tag.offsetHeight });
  }
  function spreadTags(dt: number) {
    // the one lowest on screen keeps its spot; ones above it move up out of the way
    const order = [...placed].sort((a, b) => b.y - a.y);
    const settled: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const item of order) {
      const { w, h } = tagSize.get(item.tag) ?? { w: 80, h: 22 };
      let bottom = item.y;
      for (let pass = 0; pass < 6; pass++) {
        const hit = settled.find((r) => item.x - w / 2 < r.right + 4 && item.x + w / 2 > r.left - 4 && bottom > r.top - 3 && bottom - h < r.bottom + 3);
        if (!hit) break;
        bottom = hit.top - 3;
      }
      settled.push({ left: item.x - w / 2, right: item.x + w / 2, top: bottom - h, bottom });
      const want = bottom - item.y;
      const nudge = (tagNudge.get(item.tag) ?? want) + (want - (tagNudge.get(item.tag) ?? want)) * (1 - Math.exp(-dt * 10));
      tagNudge.set(item.tag, nudge);
      item.tag.style.transform = `translate(${item.x.toFixed(1)}px, ${(item.y + nudge).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    // each dither dot is a whole number of screen pixels, about 2 css px wide
    // finer on phones, where 2px dots leave too few to draw the island with
    const narrow = width < 760;
    // slower devices (see "quality" below) get slightly bigger dots, so fewer pixels to draw
    const dot = Math.max(2, Math.round((narrow ? 1.25 : 2) * dpr)) + (2 - quality);
    post.uniforms.uSoft.value = narrow ? 1 : 0;
    const w = Math.max(1, Math.round((width * dpr) / dot));
    const h = Math.max(1, Math.round((height * dpr) / dot));
    renderer.setSize(w, h, false);
    target.setSize(w, h);
    focusTarget.setSize(w, h);
    post.uniforms.uSize.value.set(w, h);

    // show about 15 units of island top to bottom, or enough to fit it across on a phone
    const aspect = width / height;
    const halfHeight = Math.max(6.3, 5.9 / aspect);
    Object.assign(camera, { left: -halfHeight * aspect, right: halfHeight * aspect, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    framePanel();
    measureTags();
  }

  // shift the picture so whatever is lifted sits beside the panel, not under it
  function framePanel() {
    const narrow = width < 760;
    // the thing sits just left of the middle, with its text right beside it
    goal.shiftX = opened && !narrow ? width * 0.22 : 0;
    goal.shiftY = opened && narrow ? panel.offsetHeight / 2 : 0;
  }

  // ---------------------------------------------------------------- picking

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let hovered: SectionId | null = null;
  let menuHovered: SectionId | null = null;
  let opened: SectionId | null = null;
  let lastTouch = performance.now();

  function pick(clientX: number, clientY: number): SectionId | null {
    pointerNdc.set((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1);
    raycaster.setFromCamera(pointerNdc, camera);
    // the real shapes first, so clicking past the tree reaches the mailbox
    for (const hit of raycaster.intersectObjects(things.map((thing) => thing.group), true)) {
      if (hit.object.userData.thing) continue;
      let object: THREE.Object3D | null = hit.object;
      while (object && !object.userData.thingId && !object.userData.noPick) object = object.parent;
      if (object?.userData.thingId) return object.userData.thingId as SectionId;
    }
    // only the signpost gets a little help: its post is too thin to hit reliably
    const box = raycaster.intersectObjects(hitboxes, false).find((hit) => hit.object.userData.thing === "projects");
    return (box?.object.userData.thing as SectionId) ?? null;
  }

  const drag = {
    active: false,
    moved: false,
    id: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    thing: null as Thing | null,
  };

  // sound starts on the first click or tap anywhere (browsers require one)
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  const soundButton = document.querySelector<HTMLButtonElement>(".sound-toggle");
  if (soundButton) {
    const show = () => {
      soundButton.textContent = soundOn() ? "sound on" : "sound off";
      soundButton.setAttribute("aria-pressed", String(soundOn()));
    };
    show();
    soundButton.addEventListener("click", () => {
      setSound(!soundOn());
      show();
      sfx.tick();
    });
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    Object.assign(drag, {
      active: true,
      moved: false,
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
    });
    // pressing on a thing grabs it; pressing anywhere else turns the island
    const id = opened ? null : pick(event.clientX, event.clientY);
    drag.thing = id ? things.find((thing) => thing.id === id)! : null;
    canvas.setPointerCapture(event.pointerId);
    lastTouch = performance.now();
  });

  canvas.addEventListener("pointermove", (event) => {
    if (drag.active && event.pointerId === drag.id) {
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) {
        drag.moved = true;
        canvas.classList.add("dragging");
      }
      if (drag.moved && drag.thing) {
        // lift it straight up with the pointer; side-to-side just makes it swing
        const thing = drag.thing;
        if (!thing.carried) sfx.grab();
        thing.carried = true;
        thing.fall = 0;
        hovered = thing.id;
        thing.held = THREE.MathUtils.clamp((drag.startY - event.clientY) / (40 * view.zoom), 0, 3);
        thing.sway.x = THREE.MathUtils.clamp(thing.sway.x + (event.clientX - drag.lastX) * 0.012, -1, 1);
        root.classList.add("explored");
      } else if (drag.moved) {
        goal.yaw -= (event.clientX - drag.lastX) * 0.007;
        goal.pitch = THREE.MathUtils.clamp(goal.pitch + (event.clientY - drag.lastY) * 0.004, 0.3, 1.2);
        root.classList.add("explored");
      }
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      lastTouch = performance.now();
      return;
    }
    if (event.pointerType === "mouse") {
      const was = hovered;
      hovered = pick(event.clientX, event.clientY);
      if (hovered && hovered !== was) sfx.tick();
      canvas.classList.toggle("pointing", hovered !== null || (!opened && pokesShroom(event.clientX, event.clientY)));
    }
  });

  function pokesShroom(clientX: number, clientY: number) {
    if (!shroom) return false;
    pointerNdc.set((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1);
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObject(shroom, true).length > 0;
  }

  function endDrag(event: PointerEvent) {
    if (!drag.active || event.pointerId !== drag.id) return;
    const wasClick = !drag.moved && event.type === "pointerup";
    drag.active = false;
    canvas.classList.remove("dragging");
    if (drag.thing) {
      // let go: it drops back into its spot (even with the pointer still on it)
      drag.thing.carried = false;
      hovered = null;
      drag.thing.fall = 0;
      drag.thing = null;
    }
    if (!wasClick) return;
    const hit = pick(event.clientX, event.clientY);
    if (!hit && !opened && pokesShroom(event.clientX, event.clientY)) {
      boing = 1;
      sfx.boing();
      return;
    }
    if (hit && hit === opened) close();
    else if (hit) open(hit);
    else if (opened) close();
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => {
    if (drag.active) return;
    hovered = null;
    canvas.classList.remove("pointing");
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      userZoom = THREE.MathUtils.clamp(userZoom * (1 - event.deltaY * 0.0012), 0.75, 1.8);
      if (!opened) goal.zoom = userZoom;
      lastTouch = performance.now();
    },
    { passive: true },
  );

  for (const button of menuButtons) {
    const id = button.dataset.open as SectionId;
    button.addEventListener("click", () => open(id));
    button.addEventListener("pointerenter", () => {
      menuHovered = id;
      sfx.tick();
    });
    button.addEventListener("pointerleave", () => (menuHovered = null));
    button.addEventListener("focus", () => (menuHovered = id));
    button.addEventListener("blur", () => (menuHovered = null));
  }
  panel.querySelector(".panel-close")!.addEventListener("click", () => close(true));
  let usingKeyboard = false;
  document.addEventListener("pointerdown", () => (usingKeyboard = false), true);
  document.addEventListener("keydown", (event) => {
    usingKeyboard = true;
    if (event.key === "Escape" && opened) close(true);
  });

  // ---------------------------------------------------------------- the panel

  let stopTyping = () => {};

  function open(id: SectionId) {
    const section = byId.get(id)!;
    const source = document.querySelector(`[data-section="${id}"] .content`);
    if (!source) return;
    const firstOpen = !opened;
    sfx.pickup();
    opened = id;
    stopTyping();

    panelThing.textContent = `you picked up ${section.thing}`;
    panelTitle.textContent = section.title;
    panel.dataset.section = id;
    panelBody.innerHTML = source.innerHTML;
    panel.scrollTop = 0;
    panel.classList.add("open");
    root.classList.add("panel-open", "explored");
    for (const button of menuButtons) button.setAttribute("aria-current", String(button.dataset.open === id));
    history.replaceState(null, "", `#${id}`);
    stopTyping = typeIn(panel.querySelector(".panel-inner")!, firstOpen ? 260 : 120);
    if (!reducedMotion) panel.setAttribute("aria-busy", "true");
    panelTitle.focus({ preventScroll: true });

    // swing around to the thing and lean in
    const thing = things.find((t) => t.id === id)!;
    const where = thing.group.position;
    goal.target.set(where.x, groundY(where.x, where.z) + thing.focusY + 0.6, where.z);
    goal.yaw = view.yaw + wrapAngle(Math.atan2(where.x, where.z) - view.yaw);
    goal.pitch = 0.5;
    goal.zoom = id === "about" ? 1.6 : 2.3;

    // the picked-up thing joins the focus pass; the tags step aside (the panel has the way back)
    setFocus(id);
    for (const tag of tags.values()) tag.classList.add("away");
    framePanel();

    // any tree between the camera and the thing sinks into the grass for now
    const lookFrom = new THREE.Vector3(
      Math.sin(goal.yaw) * Math.cos(goal.pitch),
      Math.sin(goal.pitch),
      Math.cos(goal.yaw) * Math.cos(goal.pitch),
    );
    const thingDistance = new THREE.Vector3(where.x, 0, where.z).dot(lookFrom);
    for (const piece of scenery) {
      const ray = new THREE.Ray(goal.target.clone().addScaledVector(lookFrom, 60), lookFrom.clone().negate());
      const reach = new THREE.Sphere(piece.bounds.center, piece.bounds.radius + 0.6);
      const inFront = piece.bounds.center.clone().setY(0).dot(lookFrom) > thingDistance - 0.3;
      piece.goal = inFront && ray.intersectsSphere(reach) ? 0 : 1;
    }
  }

  function close(returnFocus = false) {
    const was = opened;
    if (was) {
      sfx.setdown();
      // the set-down sound covers its landing too
      const put = things.find((t) => t.id === was);
      if (put) put.hush = performance.now() + 900;
    }
    opened = null;
    stopTyping();
    panel.classList.remove("open");
    root.classList.remove("panel-open");
    for (const button of menuButtons) button.removeAttribute("aria-current");
    history.replaceState(null, "", location.pathname);
    goal.target.copy(HOME_TARGET);
    goal.pitch = HOME_PITCH;
    goal.zoom = userZoom;
    framePanel();
    for (const piece of scenery) piece.goal = 1;
    for (const [tagId, tag] of tags) {
      label(tag, byId.get(tagId)!);
      tag.classList.remove("away");
    }
    // hand focus back to the menu only for keyboard users; focusing it after a click or tap
    // would make the (keyboard-only) menu pop up
    if (returnFocus && was && usingKeyboard) {
      menuButtons.find((button) => button.dataset.open === was)?.focus({ preventScroll: true });
    } else if (panel.contains(document.activeElement)) {
      (document.activeElement as HTMLElement).blur();
    }
  }

  // reveal the panel's text a few letters at a time, keeping the layout still
  function typeIn(container: HTMLElement, delay: number) {
    if (reducedMotion) return () => {};
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.textContent?.trim() && !node.parentElement?.closest("button") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const pieces: { node: Text; shown: HTMLSpanElement; hidden: HTMLSpanElement; text: string }[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node as Text).data;
      const shown = document.createElement("span");
      const hidden = document.createElement("span");
      hidden.className = "typing-hidden";
      hidden.textContent = text;
      (node as Text).replaceWith(shown, hidden);
      pieces.push({ node: node as Text, shown, hidden, text });
    }
    const total = pieces.reduce((sum, piece) => sum + piece.text.length, 0);
    const perFrame = Math.max(4, Math.ceil(total / 50));
    let index = 0;
    let used = 0;
    let frame = 0;
    const started = performance.now();

    function finish() {
      panel.removeAttribute("aria-busy");
      cancelAnimationFrame(frame);
      for (const piece of pieces) {
        if (piece.shown.isConnected) piece.shown.replaceWith(piece.node);
        piece.node.data = piece.text;
        piece.hidden.remove();
      }
    }

    function step(now: number) {
      if (now - started >= delay) {
        let budget = perFrame;
        while (budget > 0 && index < pieces.length) {
          const piece = pieces[index];
          const take = Math.min(budget, piece.text.length - used);
          used += take;
          budget -= take;
          piece.shown.textContent = piece.text.slice(0, used);
          piece.hidden.textContent = piece.text.slice(used);
          if (used >= piece.text.length) {
            index++;
            used = 0;
          }
        }
        if (index >= pieces.length) return finish();
      }
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return finish;
  }

  // ---------------------------------------------------------------- focus

  let focusAmount = 0;
  let focused: Thing | null = null;
  // lights shine in both passes
  scene.traverse((object) => {
    if ((object as THREE.Light).isLight) object.layers.enable(FOCUS_LAYER);
  });

  function setFocus(id: SectionId | null) {
    if (focused) focused.group.traverse((object) => object.layers.disable(FOCUS_LAYER));
    focused = id ? things.find((thing) => thing.id === id)! : null;
    if (focused) {
      focused.group.traverse((object) => {
        object.layers.enable(FOCUS_LAYER);
      });
    }
    // the lantern's light belongs to both passes either way
    scene.traverse((object) => {
      if ((object as THREE.Light).isLight) object.layers.enable(FOCUS_LAYER);
    });
  }

  // ---------------------------------------------------------------- loop

  const dummy = new THREE.Object3D();
  const UP = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Quaternion();
  const face = new THREE.Quaternion();
  const tiltEuler = new THREE.Euler();
  const accentTint = new THREE.Color().setRGB(1, 0.36, 0.4, THREE.LinearSRGBColorSpace);
  const timer = new THREE.Timer();
  const light = new THREE.Vector2();
  const cursor = { active: false, at: new THREE.Vector2(0.5, 0.52) };
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    cursor.active = true;
    cursor.at.set(event.clientX / width, 1 - event.clientY / height);
  });
  document.documentElement.addEventListener("pointerleave", () => (cursor.active = false));

  let revealStart = -1;

  // ---------------------------------------------------------------- quality
  // if frames keep taking too long, step down once or twice and stay there:
  // 2 = full, 1 = slightly bigger dots and a smaller shadow map, 0 = bigger dots, no shadows
  const params = new URLSearchParams(location.search);
  const fixedQuality = params.has("quality") ? Number(params.get("quality")) : params.has("snapshot") ? 2 : null;
  let quality = fixedQuality ?? 2;
  const slow: number[] = [];
  let settleUntil = performance.now() + 2500;

  function watchSpeed(seconds: number) {
    if (fixedQuality !== null || quality === 0 || document.hidden) return;
    const now = performance.now();
    // ignore the first moments (shaders compiling) and long pauses (tab switches)
    if (now < settleUntil || seconds > 0.25) return;
    slow.push(seconds);
    if (slow.length < 90) return;
    const average = slow.reduce((a, b) => a + b, 0) / slow.length;
    slow.length = 0;
    if (average < 0.026) return;
    quality -= 1;
    settleUntil = now + 1500;
    if (quality === 1) {
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.map?.dispose();
      spot.shadow.map = null;
    } else {
      spot.castShadow = false;
    }
    resize();
  }
  // ?fps shows how hard each frame is working, in the corner
  const frames: number[] = [];
  const stats = new URLSearchParams(location.search).has("fps") ? document.createElement("div") : null;
  if (stats) {
    stats.className = "pixel";
    Object.assign(stats.style, { position: "fixed", left: "8px", top: "8px", zIndex: "9", background: "#0d110e", color: "#e6e2cc", padding: "2px 6px" });
    document.body.append(stats);
  }
  // ?snapshot hides the labels and text, for making the link preview picture
  const snapshot = new URLSearchParams(location.search).has("snapshot");
  if (snapshot) root.classList.add("snapshot");
  // and lets a script hold the opened thing still and turn it, for the home page's turning covers
  const pose = { still: false, turn: 0, time: 1.2 };
  if (snapshot) (window as unknown as { pose: typeof pose }).pose = pose;

  function frame(timestamp: number) {
    timer.update(timestamp);
    const raw = timer.getDelta();
    const dt = Math.min(raw, 0.05);
    watchSpeed(raw);
    const time = timer.getElapsed();

    // first frame drawn: drop the loading text and dissolve the island in
    if (revealStart < 0) {
      revealStart = time;
      root.classList.add("grove-ready");
    }
    const revealed = reducedMotion || snapshot ? 1 : Math.min(1, (time - revealStart) / 1.3);
    post.uniforms.uReveal.value = revealed >= 1 ? 1.01 : revealed * revealed * (3 - 2 * revealed);
    const ease = 1 - Math.exp(-dt * (reducedMotion ? 14 : 4.5));

    // drift slowly when nobody's touching anything
    if (!reducedMotion && !opened && !drag.active && performance.now() - lastTouch > 4000) goal.yaw += dt * 0.05;

    view.yaw += (goal.yaw - view.yaw) * ease;
    view.pitch += (goal.pitch - view.pitch) * ease;
    view.zoom += (goal.zoom - view.zoom) * ease;
    view.target.lerp(goal.target, ease);
    view.shiftX += (goal.shiftX - view.shiftX) * ease;
    view.shiftY += (goal.shiftY - view.shiftY) * ease;

    const distance = 50;
    camera.position.set(
      view.target.x + Math.sin(view.yaw) * Math.cos(view.pitch) * distance,
      view.target.y + Math.sin(view.pitch) * distance,
      view.target.z + Math.cos(view.yaw) * Math.cos(view.pitch) * distance,
    );
    camera.lookAt(view.target);
    camera.zoom = view.zoom;
    focusLight.position.copy(camera.position);
    focusLight.target.position.copy(view.target);
    focusLight.intensity += ((opened ? 1.6 : 0) - focusLight.intensity) * ease;
    for (const piece of scenery) {
      piece.grow += (piece.goal - piece.grow) * (1 - Math.exp(-dt * 6));
      piece.tree.scale.setScalar(Math.max(0.001, piece.grow));
      piece.tree.visible = piece.grow > 0.01;
    }
    camera.setViewOffset(width, height, view.shiftX, view.shiftY, width, height);

    // lift whatever is pointed at, and float whatever was picked up
    const pointed = hovered ?? menuHovered;
    placed.length = 0;
    for (const thing of things) {
      const isOpen = thing.id === opened;
      if (thing.carried) {
        thing.lift += (thing.held - thing.lift) * (1 - Math.exp(-dt * 16));
      } else if (thing.lift > 0.35 && !isOpen && thing.id !== pointed) {
        // dropped from up high: fall, then bounce a couple of times
        thing.fall -= 22 * dt;
        thing.lift += thing.fall * dt;
        if (thing.lift <= 0) {
          if (performance.now() > thing.hush) sfx.land(Math.abs(thing.fall) / 9);
          thing.lift = 0;
          thing.fall = Math.abs(thing.fall) > 2.5 ? -thing.fall * 0.35 : 0;
          if (thing.fall > 0) thing.lift = 0.001 + thing.fall * dt;
        }
      } else if (thing.fall > 0) {
        thing.fall -= 22 * dt;
        thing.lift = Math.max(0, thing.lift + thing.fall * dt);
        if (thing.lift === 0) thing.fall = 0;
      } else {
        const goalLift = isOpen ? 0.85 : thing.id === pointed ? 0.3 : 0;
        thing.lift += (goalLift - thing.lift) * (1 - Math.exp(-dt * 7));
      }
      const still = reducedMotion || pose.still;
      const bob = isOpen && !still ? Math.sin(time * 2.2) * 0.06 : 0;
      thing.group.position.y = groundY(thing.group.position.x, thing.group.position.z) + thing.lift + bob;
      // swing with the pointer, settling back when it stops
      thing.sway.multiplyScalar(Math.exp(-dt * 5));
      const wobble = isOpen && !still ? Math.sin(time * 1.6) * 0.035 : 0;
      tiltEuler.set(thing.sway.y * 0.35, 0, -thing.sway.x * 0.35 + wobble);
      tilt.setFromEuler(tiltEuler);
      face.setFromAxisAngle(UP, thing.facing + (isOpen ? pose.turn : 0));
      thing.group.quaternion.multiplyQuaternions(tilt, face);
      (thing.group.userData.tick as Tick | undefined)?.(reducedMotion ? 1.2 : pose.still ? pose.time : time);

      const lit = thing.id === pointed && !isOpen;
      if (lit !== thing.lit) {
        thing.lit = lit;
        for (const { material, base } of thing.paints) {
          material.color.copy(base);
          if (lit) material.color.multiply(accentTint);
        }
      }

      // keep its name tag floating just above it
      const tag = tags.get(thing.id)!;
      anchor.set(thing.group.position.x, thing.topY + thing.group.position.y + 0.25, thing.group.position.z).project(camera);
      placed.push({ tag, x: (anchor.x * 0.5 + 0.5) * width, y: (-anchor.y * 0.5 + 0.5) * height });
      tag.classList.toggle("hot", thing.id === pointed);
    }
    spreadTags(dt);
    for (const button of menuButtons) button.classList.toggle("hot", button.dataset.open === hovered);

    if (!reducedMotion) {
      sea.uniforms.uTime.value = time;
      for (const islet of islets) islet.group.position.y = islet.baseY + Math.sin(time * 0.6 + islet.phase) * 0.2;
      // a light breeze through the trees
      for (const piece of scenery) {
        const gust = 0.6 + 0.4 * Math.sin(time * 0.23);
        piece.tree.rotation.z = piece.rest.y + Math.sin(time * 0.9 + piece.phase) * 0.025 * gust;
        piece.tree.rotation.x = piece.rest.x + Math.sin(time * 0.7 + piece.phase * 1.3) * 0.015 * gust;
      }
    }
    if (shroom) {
      // squash and stretch, then settle
      boing = Math.max(0, boing - dt * 1.4);
      const wobble = Math.sin((1 - boing) * Math.PI * 5) * boing;
      shroom.scale.set(1 + wobble * 0.25, 1 - wobble * 0.35, 1 + wobble * 0.25);
    }
    for (let i = 0; i < flies.length; i++) {
      const fly = flies[i];
      const t = reducedMotion ? fly.phase : time * fly.speed + fly.phase;
      dummy.position.set(
        fly.x + Math.sin(t) * 0.7 + Math.sin(t * 2.3) * 0.15,
        fly.y + Math.sin(t * 1.7) * 0.25,
        fly.z + Math.cos(t * 0.8) * 0.7,
      );
      // a slow blink: mostly dark, glowing now and then
      const glow = reducedMotion ? 1 : Math.max(0, Math.sin(time * fly.blink + fly.phase * 3)) ** 3;
      dummy.scale.setScalar(0.045 * glow);
      dummy.updateMatrix();
      fireflies.setMatrixAt(i, dummy.matrix);
    }
    fireflies.instanceMatrix.needsUpdate = true;

    // sparkles face the camera, turn slowly, and only show now and then
    for (let i = 0; i < twinkles.length; i++) {
      const sparkle = twinkles[i];
      const glow = reducedMotion ? 0.7 : Math.max(0, Math.sin(time * sparkle.speed + sparkle.phase)) ** 3;
      dummy.position.set(sparkle.x, sparkle.y, sparkle.z);
      dummy.quaternion.copy(camera.quaternion);
      if (!reducedMotion) dummy.rotateZ(time * sparkle.spin);
      dummy.scale.setScalar(sparkle.size * glow);
      dummy.updateMatrix();
      sparkles.setMatrixAt(i, dummy.matrix);
    }
    sparkles.instanceMatrix.needsUpdate = true;
    dummy.quaternion.identity();

    // bubbles
    for (let i = 0; i < bubbleCount; i++) {
      const bubble = bubbleState[i];
      if (!reducedMotion) bubble.y += bubble.speed * dt;
      if (bubble.y > bubble.ceiling) bubbleState[i] = spawnBubble(i, false);
      const wiggle = Math.sin(time * 1.3 + bubble.phase) * 0.12;
      dummy.position.set(bubble.x + wiggle, bubble.y, bubble.z + Math.cos(time + bubble.phase) * 0.08);
      // shrink to nothing near the top so they pop instead of vanishing
      const fade = THREE.MathUtils.clamp((bubble.ceiling - bubble.y) / 1.2, 0, 1);
      dummy.scale.setScalar(bubble.size * fade);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const mainCalls = renderer.info.render.calls;
    const mainTriangles = renderer.info.render.triangles;

    focusAmount += ((opened ? 1 : 0) - focusAmount) * (1 - Math.exp(-dt * (reducedMotion ? 20 : 3.2)));
    if (!opened && focusAmount < 0.002) {
      focusAmount = 0;
      setFocus(null);
    }
    post.uniforms.uFocus.value = focusAmount;
    post.uniforms.uTime.value = time;
    post.uniforms.uYaw.value = view.yaw;
    // the light eases after the cursor; with nothing to follow it rests on the island,
    // or on whatever's been picked up
    const lightGoal = opened
      ? light.set(0.5 - view.shiftX / width, 0.5 + view.shiftY / height)
      : cursor.active
        ? light.copy(cursor.at)
        : light.set(0.5, 0.52);
    (post.uniforms.uLight.value as THREE.Vector2).lerp(lightGoal, 1 - Math.exp(-dt * (reducedMotion ? 30 : 5)));
    if (focusAmount > 0 && focused) {
      const where = focused.group.position;
      pool.position.set(where.x, groundY(where.x, where.z) + 0.03, where.z);
      // draw only the focus layer, on a see-through background, with only its own shadow
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      camera.layers.set(FOCUS_LAYER);
      spot.shadow.camera.layers.set(FOCUS_LAYER);
      renderer.setRenderTarget(focusTarget);
      renderer.render(scene, camera);
      camera.layers.set(0);
      spot.shadow.camera.layers.set(0);
      renderer.setClearColor(0x000000, 1);
      scene.background = black;
    }
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);

    if (stats) {
      frames.push(dt * 1000);
      if (frames.length > 60) frames.shift();
      const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
      stats.textContent = `${avg.toFixed(1)} ms · ${mainCalls} draws · ${(mainTriangles / 1000).toFixed(1)}k tris · ${target.width}x${target.height} · quality ${quality}`;
      document.title = stats.textContent;
    }
  }

  window.addEventListener("resize", resize);
  resize();

  // opening straight to a section, like /#blog
  const fromHash = location.hash.slice(1) as SectionId;
  if (byId.has(fromHash)) open(fromHash);

  renderer.setAnimationLoop(frame);
}
