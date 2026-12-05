// How the stick moves (stages 5–6): standing up into one line in the aisle facing the door,
// the jumpmaster in the doorway, and on "Go!" each man out of the door in turn while the line
// shuffles aft. You are the last man (number 20): ctx.stick.lastZ() tells the story how far aft
// you may stand. Used by stick.js only; the story (director.js) calls ctx.stick.standUp() / go().
import * as THREE from 'three';

const AISLE_X = -0.04;            // the line stands just port of the centre, under the anchor cable
const PITCH = 0.40;               // metres between men in the line (they stood chest to pack)
const EXIT_EVERY = 0.85;          // seconds between men going out of the door
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createStickMoves(ctx, { seated, standing, seats }) {
  const door = ctx.cabin.door;
  const doorZ = (door.z0 + door.z1) / 2;
  const doorX = ctx.cabin.doorPos.x;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // Exit order: the jumpmaster first, then the men nearest the door.
  const order = seats.map((seat, i) => ({ i, seat }))
    .sort((a, b) => (b.seat.role === 'jumpmaster') - (a.seat.role === 'jumpmaster') || b.seat.z - a.seat.z)
    .map(({ i }) => i);

  // Each man: where he is (x, z, yaw), where he is going, and over what time.
  const men = seats.map((seat) => ({
    state: 'seated', x: seat.x, z: seat.z, yaw: seat.side < 0 ? 0 : Math.PI, y: 0,
    from: null, to: null, t0: 0, dur: 1, wait: 0, then: null, size: seat.size || 1,
  }));
  let clock = 0, exiting = false, nextExit = 0, outCount = 0, dirty = false;

  const slotZ = (slot) => (slot === 0 ? doorZ - 0.1 : doorZ - 0.45 - (slot - 1) * PITCH);
  const slotX = (slot) => (slot === 0 ? doorX + 0.55 : AISLE_X);

  function walk(man, x, z, yaw, dur, delay = 0, then = null) {
    man.from = { x: man.x, z: man.z, yaw: man.yaw, y: man.y };
    man.to = { x, z, yaw, y: man.to?.y ?? 0 };
    man.t0 = clock + delay; man.dur = dur; man.then = then;
  }

  function place(i) {
    const man = men[i];
    if (man.state === 'seated') return;
    if (man.state === 'gone') { standing.setMatrixAt(i, hidden); return; }
    q.setFromAxisAngle(up, man.yaw);
    standing.setMatrixAt(i, m.compose(p.set(man.x, man.y, man.z), q, s.setScalar(man.size)));
  }

  const api = {
    // "Stand up!" — each man rises at his seat, steps into the aisle, turns aft and closes up.
    standUp() {
      order.forEach((i, slot) => {
        const man = men[i];
        man.state = 'standing';
        man.rising = true;                                  // stays seated until his own turn to rise
        man.x = seats[i].x * 0.7; man.y = 0;               // on his feet in front of his seat
        walk(man, slotX(slot), slotZ(slot), slot === 0 ? Math.PI : -Math.PI / 2, 2.2 + slot * 0.06, 0.3 + slot * 0.12);
        man.slot = slot;
      });
      dirty = true;
    },
    // "Go!" — out of the door one by one; everyone behind steps up a place each time.
    go() { exiting = true; nextExit = clock + 0.4; },
    // How far aft the viewer (the 20th man) may stand: just behind the last man still aboard.
    lastZ() {
      let z = Infinity;
      for (const man of men) if (man.state === 'standing') z = Math.min(z, man.to ? man.to.z : man.z);
      return z;
    },
    remaining() { return men.filter((man) => man.state !== "gone").length; },
  };

  function exitNext() {
    const i = order[outCount];
    if (i === undefined) { exiting = false; return; }
    const man = men[i];
    outCount++;
    man.state = 'exiting';
    // To the door, turn to face out, then out and down into the slipstream.
    walk(man, doorX + 0.25, doorZ, Math.PI, 0.35, 0, () => {
      walk(man, doorX - 3.5, doorZ + 2.5, Math.PI, 0.55, 0, () => { man.state = 'gone'; });
      man.to.y = -1.6;
    });
    // Everyone still in the line moves up one place.
    for (const j of order) {
      const other = men[j];
      if (other.state !== 'standing' || other === man) continue;
      other.slot -= 1;
      walk(other, slotX(other.slot), slotZ(other.slot), other.slot === 0 ? Math.PI : -Math.PI / 2, 0.6, 0.1);
    }
  }

  return {
    api,
    update(dt) {
      clock += dt;
      if (exiting && clock >= nextExit) { exitNext(); nextExit = clock + EXIT_EVERY; }
      for (let i = 0; i < men.length; i++) {
        const man = men[i];
        if (!man.to) continue;
        const k = smooth((clock - man.t0) / man.dur);
        if (k <= 0) continue;
        if (man.rising) { man.rising = false; seated.setMatrixAt(i, hidden); seated.instanceMatrix.needsUpdate = true; }
        man.x = man.from.x + (man.to.x - man.from.x) * k;
        man.z = man.from.z + (man.to.z - man.from.z) * k;
        man.y = man.from.y + (man.to.y - man.from.y) * k;
        let dy = man.to.yaw - man.from.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));         // turn the short way round
        man.yaw = man.from.yaw + dy * k;
        if (k >= 1) { const then = man.then; man.to = null; man.then = null; then?.(); }
        place(i);
        dirty = true;
      }
      if (dirty) { standing.instanceMatrix.needsUpdate = true; dirty = false; }
    },
  };
}
