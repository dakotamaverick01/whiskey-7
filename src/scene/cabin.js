// C-47 cabin — STAGE 1 BLOCKOUT (simple stand-in shapes, replaced in stage 2).
// Real proportions, rough shapes: about 9 m long, 2.3 m wide, 2 m tall.
// Axes: -Z = towards the cockpit, -X = left (port) side, where the jump door is.
import * as THREE from 'three';

const LENGTH = 9, RADIUS = 1.2, AXIS_Y = 0.85;   // round fuselage section, floor cuts it at y = 0

// The floor area you can walk on (the aisle between the benches). Used by controls.js.
export const WALK_BOUNDS = { minX: -0.45, maxX: 0.45, minZ: -3.9, maxZ: 3.9 };

// Wall half-width at a given height.
const wallX = (y) => Math.sqrt(RADIUS * RADIUS - (y - AXIS_Y) ** 2);

export function create(ctx) {
  const group = new THREE.Group();
  group.name = 'cabin';

  const skin = new THREE.MeshStandardMaterial({ color: 0x6f7563, roughness: 0.85, metalness: 0.2, side: THREE.BackSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5e55, roughness: 0.6, metalness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b3a30, roughness: 0.9 });

  // Fuselage shell: an open tube along Z.
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, LENGTH, 24, 1, true), skin);
  shell.rotation.x = Math.PI / 2;
  shell.position.y = AXIS_Y;
  group.add(shell);

  // Floor.
  const floorW = wallX(0) * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, LENGTH), wood);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Front and rear bulkheads (end walls).
  const endGeo = new THREE.CircleGeometry(RADIUS, 24);
  for (const z of [-LENGTH / 2, LENGTH / 2]) {
    const end = new THREE.Mesh(endGeo, metal);
    end.position.set(0, AXIS_Y, z);
    end.rotation.y = z < 0 ? 0 : Math.PI;
    group.add(end);
  }

  // Ribs: one instanced mesh = one draw call for all of them.
  const ribCount = 17;
  const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(RADIUS - 0.03, 0.03, 4, 24, Math.PI * 1.45), metal, ribCount);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  q.setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.225));
  for (let i = 0; i < ribCount; i++) {
    m.compose(new THREE.Vector3(0, AXIS_Y, -LENGTH / 2 + 0.25 + i * (LENGTH - 0.5) / (ribCount - 1)), q, s);
    ribs.setMatrixAt(i, m);
  }
  group.add(ribs);

  // Bucket-seat benches down both sides.
  const benchGeo = new THREE.BoxGeometry(0.42, 0.06, 7.2);
  for (const side of [-1, 1]) {
    const bench = new THREE.Mesh(benchGeo, metal);
    bench.position.set(side * (wallX(0.45) - 0.24), 0.45, 0);
    group.add(bench);
  }

  // Windows: glowing faintly with moonlight.
  const glass = new THREE.MeshBasicMaterial({ color: 0x2a3a55 });
  const winGeo = new THREE.PlaneGeometry(0.32, 0.26);
  const winY = 1.35;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -3.2 + i * 1.05;
      if (side === -1 && z > 2.0) continue;           // the door is here on the left
      const w = new THREE.Mesh(winGeo, glass);
      w.position.set(side * (wallX(winY) - 0.01), winY, z);
      w.rotation.y = -side * Math.PI / 2;
      group.add(w);
    }
  }

  // Jump door opening (left rear): the night outside.
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.55), new THREE.MeshBasicMaterial({ color: 0x0b1424 }));
  door.position.set(-(wallX(0.9) - 0.02), 0.9, 3.1);
  door.rotation.y = Math.PI / 2;
  group.add(door);

  // Jump light panel beside the door (red and green lamps).
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.14), metal);
  panel.position.set(-(wallX(1.7) - 0.05), 1.7, 2.3);
  group.add(panel);
  const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  redLamp.position.set(panel.position.x + 0.04, 1.75, 2.3);
  group.add(redLamp);

  // Anchor line cable overhead (static lines hook on to this).
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, LENGTH - 1, 4), metal);
  cable.rotation.x = Math.PI / 2;
  cable.position.set(-0.25, 1.95, 0.3);
  group.add(cable);

  ctx.scene.add(group);
  // Shared with other modules (read-only contract — see briefs/README.md).
  ctx.cabin = {
    group,
    jumpLightPos: redLamp.position.clone(),
    doorPos: door.position.clone(),
    materials: { skin, metal, wood, glass, door: door.material, redLamp: redLamp.material },
  };

  return { update() {} };
}
