// How the stick moves (stages 5–6): standing up into one line in the aisle facing the door,
// the jumpmaster in the doorway, and on "Go!" each man out of the door in turn while the line
// shuffles aft. You are the last man (number 20): ctx.stick.lastZ() tells the story how far aft
// you may stand. Used by stick.js only; the story (director.js) calls ctx.stick.standUp() / go().
import * as THREE from 'three';

const AISLE_X = -0.04;            // the line stands just port of the centre, under the anchor cable
const PITCH = 0.43;               // metres between men in the line (they stood chest to pack)
const EXIT_EVERY = 0.95;          // seconds between men going out of the door
const TURN_DUR = 0.25;            // turn into the door opening
const BRACE_DUR = 0.20;           // short beat with both hands on the door edges (0.15-0.3 s)
const LEAP_DUR = 0.35;            // quick step out and down into the slipstream
const EXIT_YAW = Math.PI - 0.14;  // ~82 deg from aft: facing out the port door, slightly aft
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createStickMoves(ctx, { seated, standing, seats }) {
  const door = ctx.cabin.door;
  const doorZ = (door.z0 + door.z1) / 2;
  const doorX = ctx.cabin.doorPos.x;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qP = new THREE.Quaternion();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), pitchAxis = new THREE.Vector3(0, 0, 1);

  // Exit order: the jumpmaster first, then the men nearest the door.
  const order = seats.map((seat, i) => ({ i, seat }))
    .sort((a, b) => (b.seat.role === 'jumpmaster') - (a.seat.role === 'jumpmaster') || b.seat.z - a.seat.z)
    .map(({ i }) => i);

  // Each man: where he is (x, z, yaw), where he is going, and over what time.
  const men = seats.map((seat) => ({
    state: 'seated', x: seat.x, z: seat.z, yaw: seat.side < 0 ? 0 : Math.PI, y: 0, pitch: 0,
    from: null, to: null, t0: 0, dur: 1, then: null, size: seat.size || 1,
    isJm: seat.role === 'jumpmaster', slot: -1,
    exitPhase: null, phaseT: 0, phaseDur: 0, outFrac: 0,
  }));
  // Pre-allocated read-only view objects for exitInfo(i) (zero per-frame allocations).
  const exitViews = men.map((man) => ({
    get phase() { return man.exitPhase; },
    get phaseT() { return man.phaseT; },
    get phaseDur() { return man.phaseDur; },
    get outFrac() { return man.outFrac; },
    get slot() { return man.slot; },
    get isJm() { return man.isJm; },
    get state() { return man.state; },
  }));
  let clock = 0, exiting = false, nextExit = 0, outCount = 0, dirty = false;

  const slotZ = (slot) => (slot === 0 ? doorZ - 0.1 : doorZ - 0.45 - (slot - 1) * PITCH);
  const slotX = (slot) => (slot === 0 ? doorX + 0.55 : AISLE_X);

  function walk(man, x, z, yaw, dur, delay = 0, then = null) {
    man.from = { x: man.x, z: man.z, yaw: man.yaw, y: man.y };
    man.to = { x, z, yaw, y: 0 };
    man.t0 = clock + delay; man.dur = dur; man.then = then;
  }

  function place(i) {
    const man = men[i];
    if (man.state === 'seated') return;
    if (man.state === 'gone') { standing.setMatrixAt(i, hidden); return; }
    q.setFromAxisAngle(up, man.yaw);
    if (man.pitch > 0.001) q.multiply(qP.setFromAxisAngle(pitchAxis, -man.pitch));
    standing.setMatrixAt(i, m.compose(p.set(man.x, man.y, man.z), q, s.setScalar(man.size)));
  }

  const api = {
    // "Stand up!" — each man rises at his seat, steps into the aisle, turns aft and closes up.
    standUp() {
      order.forEach((i, slot) => {
        const man = men[i];
        man.state = 'standing';
        man.rising = true;                                  // stays seated until his own turn to rise
        man.x = seats[i].x * 0.7; man.y = 0; man.pitch = 0; // on his feet in front of his seat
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
    remaining() { return men.filter((man) => man.state !== 'gone').length; },
    exitInfo(i) { return exitViews[i] || null; },
  };

  function exitNext() {
    const i = order[outCount];
    if (i === undefined) { exiting = false; return; }
    const man = men[i];
    outCount++;
    man.state = 'exiting';
    man.exitPhase = 'turn'; man.phaseT = 0; man.phaseDur = TURN_DUR; man.outFrac = 0;
    // Phase 1: step to doorway and turn to face out (~82 deg).
    walk(man, doorX + 0.28, doorZ, EXIT_YAW, TURN_DUR, 0, () => {
      // Phase 2: short beat (0.20 s) bracing hands on the door edges, feet firmly on floor (y = 0).
      man.exitPhase = 'brace'; man.phaseT = 0; man.phaseDur = BRACE_DUR;
      walk(man, doorX + 0.24, doorZ, EXIT_YAW, BRACE_DUR, 0, () => {
        // Phase 3: quick step out and down through the door opening along the slipstream (0.35 s).
        man.exitPhase = 'leap'; man.phaseT = 0; man.phaseDur = LEAP_DUR;
        walk(man, doorX - 1.45, doorZ + 1.05, EXIT_YAW - 0.18, LEAP_DUR, 0, () => {
          man.state = 'gone'; man.exitPhase = 'gone'; man.outFrac = 1; man.pitch = 0;
        });
        man.to.y = -1.05;
      });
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
        const raw = (clock - man.t0) / man.dur;
        if (raw <= 0) continue;
        if (man.rising) { man.rising = false; seated.setMatrixAt(i, hidden); seated.instanceMatrix.needsUpdate = true; }
        const u = raw >= 1 ? 1 : raw;
        const k = man.exitPhase === 'leap' ? u * u * (2 - u) : smooth(u);
        man.phaseT = Math.min(man.dur, Math.max(0, clock - man.t0));
        man.x = man.from.x + (man.to.x - man.from.x) * k;
        man.z = man.from.z + (man.to.z - man.from.z) * k;
        if (man.exitPhase === 'leap') {
          // Never sink through the cabin floor: drop only after clearing the door sill (x < doorX).
          const clear = Math.max(0, Math.min(1, (doorX - 0.04 - man.x) / 1.35));
          man.y = man.to.y * clear * clear;
          man.pitch = 0.55 * smooth(u);
          man.outFrac = u;
        } else {
          man.y = man.from.y + (man.to.y - man.from.y) * k;
          man.pitch = 0;
        }
        let dy = man.to.yaw - man.from.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));         // turn the short way round
        man.yaw = man.from.yaw + dy * k;
        if (u >= 1) { const then = man.then; man.to = null; man.then = null; then?.(); }
        place(i);
        dirty = true;
      }
      if (dirty) { standing.instanceMatrix.needsUpdate = true; dirty = false; }
    },
  };
}
