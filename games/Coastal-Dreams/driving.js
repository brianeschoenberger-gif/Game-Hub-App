import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { profiles as defaultProfiles } from './vehicle-profiles.js?v=arena1';

// The other cars keep their lightweight traffic geometry. Only the player's
// vehicle has suspension, an articulated wheel set and separately lit lenses.
function buildWagon(T, vehicle, mat) {
  const original = vehicle.children.filter(part => part.isMesh);
  const paint = original[0].material; // Already tracked by the garage palette.
  for (const part of original) {
    part.removeFromParent();
    part.traverse(child => child.geometry?.dispose());
  }
  const rack = vehicle.children.find(group => group.isGroup && group.children.some(o => o.isMesh));
  const root = new T.Group(), body = new T.Group();
  root.name = 'Coast SUV';
  vehicle.add(root);
  root.add(body);
  if (rack) {
    rack.position.set(0, .23, .54);
    body.add(rack);
  }

  // Bake the details together by material. No per-frame geometry rebuilding.
  const batches = new Map();
  function add(material, shape, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (shape.index) shape = shape.toNonIndexed();
    shape.deleteAttribute('uv');
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(shape);
  }
  function box(material, w, h, d, ...transform) {
    add(material, new T.BoxGeometry(w, h, d), ...transform);
  }
  function bake(parent) {
    for (const [material, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      for (const part of parts) part.dispose();
    }
    batches.clear();
  }

  // Tapered sections, clockwise looking down the car's Y axis. Beveled
  // corners catch the sun along the beltline, fenders and roof edge.
  function shell(material, ...sections) {
    const rings = sections.map(([y, w, nose, tail, r]) => [
      [-w + r, y, nose], [w - r, y, nose], [w, y, nose + r], [w, y, tail - r],
      [w - r, y, tail], [-w + r, y, tail], [-w, y, tail - r], [-w, y, nose + r]
    ]);
    const vertices = [];
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k];
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        vertices.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j]);
      }
    }
    for (let i = 2; i < 8; i++) {
      const top = rings.at(-1), bottom = rings[0];
      vertices.push(...top[0], ...top[i], ...top[i - 1]);
      vertices.push(...bottom[0], ...bottom[i - 1], ...bottom[i]);
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    shape.computeVertexNormals();
    add(material, shape, 0, 0, 0);
  }
  const rubber = mat('#15191c', { roughness: .91 });
  const trim = mat('#222a2d', { roughness: .46, metalness: .3 });
  const satin = mat('#bbc1bb', { metalness: .58, roughness: .35 });
  const cream = mat('#eee3c7', { roughness: .36 });
  const amber = mat('#f2a94e', { emissive: '#f68e13', emissiveIntensity: .15 });
  const coral = mat('#d85634', { roughness: .48 });
  const glass = mat('#30434b', { roughness: .09, metalness: .56, envMapIntensity: 1.65 });
  const lens = (color, emissive) => new T.MeshStandardMaterial({
    color, emissive, roughness: .19, emissiveIntensity: 0
  });
  const head = lens('#efeada', '#ffefbb');
  const brake = lens('#b41611', '#ff1306');
  const reverse = lens('#babcbf', '#fffdfa');

  shell(trim, [.31, .76, -2.08, 2.08, .15], [.55, .95, -2.23, 2.22, .1]);
  shell(paint, [.49, .92, -2.2, 2.18, .12], [.59, .97, -2.22, 2.2, .10],
    [1.03, .97, -2.22, 2.2, .10], [1.084, .958, -2.201, 2.197, .106],
    [1.119, .94, -2.168, 2.187, .101], [1.145, .91, -2.12, 2.16, .09]);
  shell(glass, [1.14, .9, -1.18, 2.14, .09], [1.715, .806, -.68, 2.015, .10]);
  shell(cream, [1.69, .85, -.72, 2.065, .1], [1.78, .84, -.69, 2.05, .1],
    [1.816, .77, -.6, 1.98, .1]);
  // Roof rails and sun visor.
  box(trim, 1.58, .055, .23, 0, 1.692, 2.09);
  box(brake, .68, .051, .035, 0, 1.666, 2.2);
  for (const x of [-.44, -.22, 0, .22, .44]) box(cream, .067, .018, 2, x, 1.82, .67);
  for (const side of [-1, 1]) {
    box(trim, .052, .055, 2.48, side * .7, 1.891, .69);
    for (const z of [-.42, .67, 1.8]) box(trim, .065, .08, .2, side * .7, 1.852, z);
    // Raked A pillar, window dividers, D pillar.
    box(paint, .094, .766, .096, side * .834, 1.414, -.855, .709, 0, side * .12);
    for (const z of [.045, 1.07]) box(trim, .048, .57, .103, side * .852, 1.415, z, 0, 0, side * .16);
    box(paint, .132, .591, .168, side * .799, 1.424, 1.985, -.2, 0, side * .15);
    box(satin, .034, .031, 3.05, side * .912, 1.144, .487);
    for (const z of [.03, 1.062]) {
      box(trim, .018, .483, .012, side * .97, .833, z);
      box(satin, .048, .044, .202, side * .981, 1.035, z - .15);
    }
    // Three narrow west-coast livery stripes, continuing around the hatch.
    for (const [j, color] of [coral, amber, cream].entries()) {
      box(color, .012, .042, 2.94, side * .971, .827 + j * .047, -.655);
      box(color, .012, .042, 1.28, side * .971, .912 + j * .047, 1.45, -.133);
    }
    box(trim, .24, .075, .103, side * .98, 1.196, -.78);
    add(paint, new T.SphereGeometry(1,16,10).scale(.134,.084,.089),
      side * 1.071, 1.268, -.774);
    add(satin, new T.SphereGeometry(1,12,8).scale(.103,.057,.022),
      side * 1.071, 1.268, -.717);
    // Weatherstripping, windshield wipers and pressed bonnet ridges.
    box(trim, .067, .741, .055, side * .761, 1.428, -.944, .713, 0, side * .116);
    box(trim, .011, .51, .038, side * .856, 1.422, .125, 0, 0, side * .16);
    box(rubber, .665, .02, .021, side * .381, 1.212, -1.134, .694, -.033, .041);
    box(trim, .326, .018, .029, side * .381+.112, 1.184, -1.165, .766, .114, -.117);
    box(trim, .018, .009, .957, side * .763, 1.146, -1.64);
    add(paint,new T.SphereGeometry(1,12,6).scale(.061,.019,.476),
      side * .607,1.144,-1.635);
    box(trim, .21, .085, 1.81, side * .956, .396, 0);
    box(satin, .035, .036, 1.77, side * 1.057, .412, 0);
    for (const z of [-1.392, 1.392]) {
      // Half cylinder wheel wells with raised tire flares.
      add(rubber, new T.CylinderGeometry(.481, .481, .119, 30, 1, false, 0, Math.PI),
        side * .971, .416, z, 0, 0, Math.PI / 2);
      add(trim, new T.TorusGeometry(.485, .038, 6, 22, Math.PI),
        side * 1.023, .415, z, 0, Math.PI / 2);
    }
    // Vertical split tail lights and wraparound front markers.
    box(trim, .226, .54, .093, side * .841, .855, 2.17);
    box(brake, .174, .22, .029, side * .84, .984, 2.228);
    box(brake, .181, .097, .029, side * .84, .679, 2.228);
    box(reverse, .171, .076, .029, side * .84, .799, 2.228);
    box(brake, .04, .21, .189, side * .965, .972, 2.041);
    // Twin sealed beams. Share the same three finishes as the rest of the
    // grille so the bezels and reflectors add no extra render passes.
    box(satin, .432, .224, .048, side * .695, .914, -2.239);
    box(rubber, .416, .203, .042, side * .695, .914, -2.251);
    for(const dx of [-.099,.099]){
      const x=side*.695+dx;
      add(satin,new T.TorusGeometry(.084,.008,6,20),x,.915,-2.276);
      add(head,new T.SphereGeometry(1,20,12).scale(.076,.076,.022),x,.915,-2.273);
    }
    box(amber, .061, .145, .046, side * .929, .919, -2.191);
    box(trim, .218, .094, .053, side * .704, .51, -2.299);
    box(head, .143, .038, .045, side * .704, .51, -2.313);
    box(satin,.224,.017,.048,side*.68,.767,-2.232);
    box(coral, .093, .074, .12, side * .493, .32, -2.15);
  }
  box(trim, 1.867, .172, .139, 0, .508, -2.241);
  box(satin, 1.02, .133, .102, 0, .369, -2.218);
  box(rubber, 1.012, .325, .085, 0, .882, -2.22);
  for (let i = 0; i < 4; i++) box(trim, 1.012, .025, .057, 0, .765 + .077 * i, -2.259);
  for(let i=-7;i<=7;i++)box(trim,.014,.289,.038,i*.063,.882,-2.261);
  box(satin,.971,.015,.034,0,1.041,-2.26);
  box(satin,.971,.015,.034,0,.724,-2.26);
  box(satin, .298, .106, .046, 0, .894, -2.296);
  box(trim, .276, .086, .022, 0, .894, -2.316);
  box(rubber,.5,.203,.044,0,.533,-2.314);
  box(cream,.456,.174,.023,0,.533,-2.34);
  box(trim, 1.895, .163, .174, 0, .517, 2.195);
  box(satin, 1.11, .081, .127, 0, .404, 2.214);
  box(trim, 1.394, .142, .031, 0, 1.009, 2.211);
  box(trim, .674, .025, .03, -.201, 1.218, 2.138, 0, 0, -.057);
  box(trim, .486, .225, .035, 0, .762, 2.208);
  box(cream, .445, .191, .029, 0, .762, 2.235);
  box(rubber, .138, .107, .165, 0, .302, 2.162);
  bake(body);

  let shade;
  if (typeof document !== 'undefined') {
    function lettering(label, size, width, height, y, z, color) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color;
      ctx.font = 'bold ' + size + 'px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 256, 69, 490);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const badge = new T.Mesh(new T.PlaneGeometry(width, height),
        new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      badge.position.set(0, y, z);
      if(z<0)badge.rotation.y=Math.PI;
      body.add(badge);
    }
    lettering('C O A S T', 91, .94, .118, 1.009, 2.23, '#f8ebcf');
    lettering('ENC  101', 110, .421, .16, .762, 2.251, '#152f40');
    lettering('ENC  101', 105, .416, .14, .533, -2.354, '#152f40');
    lettering('C O A S T', 98, .253, .068, .894, -2.33, '#f8ebcf');

    // Soft ambient occlusion beneath the tires survives the low detail mode.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const shadow = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
    shadow.addColorStop(0, '#020304c7');
    shadow.addColorStop(.65, '#020304a2');
    shadow.addColorStop(1, '#02030400');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, 128, 128);
    shade = new T.Mesh(new T.PlaneGeometry(3.39, 5.84),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }));
    shade.material.map.colorSpace = T.SRGBColorSpace;
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = .026;
    root.add(shade);
  }

  // Assemble one wheel, then instance the same geometry on the four hubs.
  function disc(material, radius, depth, x) {
    add(material, new T.CylinderGeometry(radius, radius, depth, 32), x, 0, 0, 0, 0, Math.PI / 2);
  }
  disc(rubber, .399, .298, 0);
  disc(satin, .251, .021, .155);
  disc(trim, .224, .025, .161);
  disc(satin, .076, .045, .176);
  for (let i = 0; i < 24; i++) {
    const turn = i * Math.PI / 12;
    const spoke = (m, w, h, d, x, radius) =>
      box(m, w, h, d, x, Math.cos(turn) * radius, Math.sin(turn) * radius, turn);
    spoke(rubber, .299, .027, .065, 0, .399);
    if (i % 4 === 0) spoke(satin, .02, .182, .041, .178, .142);
  }
  const wheel = new T.Group(), wheels = [];
  bake(wheel);
  for (const side of [-1, 1]) {
    for (const z of [-1.392, 1.392]) {
      const hub = new T.Group(), spinner = wheel.clone();
      hub.position.set(.922 * side, .412, z);
      if (side < 0) spinner.scale.x = -1;
      hub.add(spinner);
      root.add(hub);
      wheels.push({ hub, spinner, side, z });
    }
  }
  function lights(braking, reversing, headlights) {
    brake.emissiveIntensity = braking ? 3.2 : headlights ? .92 : .15;
    reverse.emissiveIntensity = reversing ? 2.2 : 0;
    head.emissiveIntensity = headlights ? 3 : .06;
  }
  return { root, body, wheels, lights, shade };
}

const decay = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);
const nearZero = (speed, delta) => Math.abs(speed) <= delta ? 0 : speed - Math.sign(speed) * delta;
const shortest = delta => Math.atan2(Math.sin(delta), Math.cos(delta));

export function createDriving({ T, vehicle, state, keys, gameplay, blocked, heightAt, mat,
  onDirt = () => false, profiles = defaultProfiles, builders = {}, onLanding = () => {} }) {
  const beams = vehicle.children.find(group => group.children.some(o => o.isSpotLight));
  const rigs = new Map();
  let rig, body, wheels, shade, profile;
  const clamp = T.MathUtils.clamp;
  let pitchRate, rollRate, bumpRate, hitPause, cameraSpeed;
  const gravity = 11.7;
  const jump = state.jump ??= { airborne:false, height:0, time:0, distance:0, last:0, best:0, landedAt:-10 };
  let runId = 0, jumpId = 0, takeoff;
  let vertical, groundY, cameraY, dirt, settle;
  let throttle, heave, preview, camSlip, impactKick;
  const look = new T.Vector3(), position = new T.Vector3();
  vehicle.rotation.order = 'YXZ';

  // The scene owns a single player root, garage palette and pair of spotlights.
  // Cache the three rigs independently so retries never duplicate geometry.
  function setVehicle(id) {
    if (!Object.hasOwn(profiles, id)) return false;
    let next = rigs.get(id);
    if (!next) {
      const builder = id === 'suv' ? buildWagon : builders[id];
      if (!builder) return false;
      next = builder(T, vehicle, mat, profiles[id]);
      if (!next.root) {
        next.root = new T.Group();
        next.root.add(next.body, ...next.wheels.map(w => w.hub));
        if (next.shade) next.root.add(next.shade);
      }
      if (!next.root.parent) vehicle.add(next.root);
      rigs.set(id, next);
    }
    if (rig && rig !== next) {
      rig.root.visible = false;
      rig.lights(false, false, false);
      jump.last = 0;
    }
    profile = profiles[id];
    rig = next;
    ({body, wheels, shade} = rig);
    rig.root.visible = true;
    state.vehicleId = id;
    vehicle.userData.wheels = wheels;
    if (beams) beams.position.set(0, .07 + profile.eye - profiles.suv.eye,
      -.21 - (profile.halfBase - profiles.suv.halfBase));
    reset();
    return true;
  }

  function syncLights() {
    rig.lights(state.driving && state.braking, state.driving && state.speed < -.08, !!beams?.visible);
  }

  // Flat samples can be interpolated without retaining live Three.js objects.
  // The spin angle stays unwrapped so slow motion never reverses a tire.
  function capturePose() {
    const {x,y,z} = vehicle.position;
    return {
      time:state.time, vehicleId:profile.id, x,y,z, heading:vehicle.rotation.y,
      pitch:vehicle.rotation.x, roll:vehicle.rotation.z, bodyY:body.position.y,
      bodyPitch:body.rotation.x, bodyRoll:body.rotation.z,
      steer:wheels.find(w => w.z < 0).hub.rotation.y, spin:wheels[0].spinner.rotation.x,
      hub0:wheels[0].hub.position.y, hub1:wheels[1].hub.position.y,
      hub2:wheels[2].hub.position.y, hub3:wheels[3].hub.position.y,
      shade:shade?.material.opacity ?? 0,
      braking:Number(!!state.driving && !!state.braking),
      reversing:Number(!!state.driving && state.speed < -.08)
    };
  }
  function applyPose(pose) {
    if (pose.vehicleId && pose.vehicleId !== profile.id) return false;
    vehicle.position.set(pose.x,pose.y,pose.z);
    vehicle.rotation.set(pose.pitch,pose.heading,pose.roll,'YXZ');
    body.position.y = pose.bodyY;
    body.rotation.set(pose.bodyPitch,0,pose.bodyRoll);
    wheels.forEach(({hub,spinner,z},i) => {
      hub.position.y = pose['hub'+i];
      hub.rotation.y = z < 0 ? pose.steer : 0;
      spinner.rotation.x = pose.spin;
    });
    if (shade) shade.material.opacity = pose.shade;
    rig.lights(pose.braking >= .5, pose.reversing >= .5, !!beams?.visible);
    rig.syncSuspension?.();
    return true;
  }

  // Sample all four patches, fitting a plane underneath the unsprung chassis.
  // The sprung body can then squat/dive without lifting the wheels off the road.
  function suspension(dt, snap = false, dx = 0, dz = 0) {
    const c = Math.cos(vehicle.rotation.y), s = Math.sin(vehicle.rotation.y);
    const { x, z } = vehicle.position;
    const { radius, travel, halfWidth, halfBase } = profile;
    let mean = 0, slope = 0, camber = 0;
    for (const wheel of wheels) {
      const a = wheel.side * halfWidth, b = Math.sign(wheel.z) * halfBase;
      const h = heightAt(x + a * c + b * s, z - a * s + b * c);
      wheel.h = h;
      mean += h / 4;
      slope -= h / (4 * b);
      camber += h / (4 * a);
    }
    const floor = mean + .102;
    const ramp = onDirt(x,z);
    const pitch = clamp(Math.atan(slope), ramp ? -.59 : -.25, ramp ? .59 : .25);
    const roll = clamp(Math.atan(camber), -.24, .24);
    const climb = snap ? 0 : (floor - groundY) / dt;
    const speed = Math.abs(state.speed);
    settle = Math.max(0, settle - dt);
    // As the front axle clears a lip, ground speed in the vertical direction
    // drops faster than gravity can pull the chassis down. Keep its momentum.
    if (ramp && dirt && !jump.airborne && !snap && !settle && speed > 5 &&
        vertical > 1.3 && vertical - climb > (gravity + 4.8) * dt) {
      jump.airborne = true;
      takeoff = Object.freeze({runId, jumpId:++jumpId, vehicleId:profile.id,
        startX:x-dx, startZ:z-dz, startTime:state.time-dt});
      // Wheel speed is along the incline. Carry only its horizontal component
      // through the air and reject isolated height spikes at terrain seams.
      state.speed *= Math.cos(vehicle.rotation.x);
      vertical = Math.min(vertical, speed * Math.abs(Math.sin(vehicle.rotation.x)) + .15);
    }
    if (jump.airborne) {
      const distance = Math.hypot(dx,dz);
      const nextY = vehicle.position.y + (vertical - gravity * dt * .5) * dt;
      vertical -= gravity * dt;
      if (nextY > floor) {
        jump.time += dt;
        jump.distance += distance;
        jump.height = nextY - floor;
        vehicle.position.y = nextY;
        // Pitch gently forward through the apex, matching the receiving
        // slope just before the tires touch. Ignore changes in camber aloft.
        const arc = clamp(Math.atan2(vertical * Math.sign(state.speed), speed), -.47, .47);
        const approach = clamp((climb - vertical) * .22, 1.5, 3.6);
        const match = vertical < climb ? 1 - T.MathUtils.smoothstep(jump.height, 0, approach) : 0;
        vehicle.rotation.x = decay(vehicle.rotation.x, arc + (pitch - arc) * match, 6 + 26 * match, dt);
        vehicle.rotation.z = decay(vehicle.rotation.z, roll * match, 3 + 12 * match, dt);
      } else {
        // Resolve the crossing within this step. Absorb the relative impact
        // in the springs, never feed the correction back into launch speed.
        const fraction = jump.height / Math.max(1e-8, jump.height + (floor - nextY));
        const range = jump.distance + distance * fraction;
        const airtime = jump.time + dt * fraction;
        const impact = Math.max(0, climb - vertical - gravity * dt * (1-fraction));
        if (airtime > .1 && range > 1) {
          jump.last = range;
          jump.landedAt = state.time;
          // Eligibility, records and rewards belong solely to the session.
          onLanding(Object.freeze({...takeoff, distance:range, airtime, impact,
            x:x-dx*(1-fraction), z:z-dz*(1-fraction),
            pitchError:vehicle.rotation.x+body.rotation.x-pitch,
            rollError:vehicle.rotation.z+body.rotation.z-roll}));
        }
        takeoff = null;
        body.rotation.x += clamp(vehicle.rotation.x - pitch, -.066, .066);
        const impulse = Math.min(15, impact);
        bumpRate -= impulse * (.125 + .61 * travel);
        pitchRate -= impulse * .044 * Math.sign(state.speed);
        settle = .22;
        jump.airborne = false;
        jump.height = jump.time = jump.distance = 0;
      }
    }
    if (!jump.airborne) {
      vertical = ramp && !settle ? climb : 0;
      vehicle.position.y = floor;
      vehicle.rotation.x = pitch;
      vehicle.rotation.z = roll;
    }
    // A change of grade moves the axles first, then the sprung mass.
    // Filter the rate so a seam in the road cannot kick the car skyward.
    if (!ramp && !dirt && !snap && !jump.airborne) {
      const roadRise = clamp(decay(heave, climb, 23, dt), -3, 3);
      bumpRate -= clamp(roadRise - heave, -1.2, 1.2) * .52;
      heave = roadRise;
    } else heave = 0;
    dirt = ramp;
    groundY = floor;
    if (shade) shade.material.opacity = 1 - T.MathUtils.smoothstep(jump.height, 0, .25);
    cameraY = snap ? vehicle.position.y :
      decay(cameraY, vehicle.position.y, dirt || jump.airborne ? 10 : 8, dt);
    for (const { hub, h, spinner, z: axle } of wheels) {
      const residual = h - mean - hub.position.x * camber + axle * slope;
      hub.position.y = jump.airborne ? decay(hub.position.y, radius - travel*.72, 13, dt) :
        radius + clamp(residual, -travel, travel);
      const angle = dirt ? state.steer * .48 : Math.atan(state.steer * .54 /
        (1 + Math.max(0, speed - 8) * .08 + Math.sign(hub.position.x) * state.steer * .14));
      hub.rotation.y = axle < 0 ? angle : 0;
      spinner.rotation.x -= dt * state.speed / radius;
    }
    if (snap) {
      rig.syncSuspension?.();
      return;
    }
    const squat = clamp(state.accel * .0038, -.06, .035);
    const lean = clamp(-state.lateral * .0045, -.078, .078);
    pitchRate += ((squat - body.rotation.x) * 132 - pitchRate * 15) * dt;
    rollRate += ((lean - body.rotation.z) * 112 - rollRate * 13) * dt;
    const spring = 13.56 * Math.pow(profiles.suv.travel / travel, .21);
    bumpRate += ((-body.position.y - Math.abs(state.lateral) * .00056) * spring*spring - bumpRate * spring*.96) * dt;
    body.rotation.x += pitchRate * dt;
    body.rotation.z += rollRate * dt;
    body.position.y = clamp(body.position.y + bumpRate * dt,-travel,travel);
    rig.syncSuspension?.();
  }

  function reset() {
    runId++;
    takeoff = null;
    pitchRate = rollRate = bumpRate = hitPause = cameraSpeed = 0;
    throttle = heave = preview = camSlip = impactKick = 0;
    state.drifting = false;
    vertical = settle = 0;
    jump.airborne = false;
    jump.height = jump.time = jump.distance = 0;
    jump.landedAt = -10;
    state.accel = state.lateral = state.steer = state.slip = state.impactSpeed = 0;
    state.braking = false;
    body.rotation.set(0, 0, 0);
    body.position.y = 0;
    suspension(0, true);
    syncLights();
  }

  function update(dt) {
    // Ignore floating-point remainders after a fully subdivided frame.
    // No measurable wheel motion here would falsely read as a ramp lip.
    if (!(dt > 1e-8)) return;
    const forward = keys.has('w') || keys.has('ArrowUp');
    const reverse = keys.has('s') || keys.has('ArrowDown');
    const left = keys.has('a') || keys.has('ArrowLeft');
    const right = keys.has('d') || keys.has('ArrowRight');
    const pedal = Number(forward) - Number(reverse);
    const steer = Number(left) - Number(right);
    const brake = keys.has(' ');
    const grip = gameplay.steering() * profile.grip;
    const v = state.speed, speed = Math.abs(v), direction = Math.sign(v);
    const handbrake = !jump.airborne && brake && speed > 4 && steer !== 0;
    const road = !dirt && !jump.airborne;
    throttle = road ? decay(throttle, pedal > 0 && !brake ? 1 : 0, pedal > 0 ? 10 : 18, dt) : 0;
    state.braking = brake || (pedal * v < -.1);
    state.impactSpeed = 0;
    hitPause = Math.max(0, hitPause - dt);
    state.steer = decay(state.steer, steer, steer ? 12 : 19, dt);

    // Opposite pedal first brakes to rest, then engages the other gear.
    // Space always stops without crossing zero, even on a hill.
    let next = v;
    if (jump.airborne) {
      // Tires cannot brake or accelerate the vehicle until touchdown.
      next = v * Math.exp(-.018 * dt);
    } else if (brake || (forward && reverse)) {
      next = nearZero(v, (handbrake ? (road ? (forward ? 3 : 8) : 12) : 15 + speed * .17) * dt);
    } else if (hitPause > 0) {
      next = nearZero(v, 3 * dt);
    } else if (pedal * v < 0) {
      next = nearZero(v, 10.5 * dt);
    } else {
      if (road && pedal > 0) {
        // Broad low gear torque tapering into speed-dependent drag.
        next += dt * (profile.acceleration * (.43 + .57 * throttle) - .011 * speed * speed);
      } else if (pedal) next += dt * (pedal > 0 ? profile.acceleration - .22 * speed : -5.5 + .29 * speed);
      else next = nearZero(v, (2.1 + speed * .16) * dt);
      if (road) next = nearZero(next, Math.abs(state.slip) * .42 * dt);
      if (Math.abs(next) > .25) next -= dt * 6 * Math.sin(vehicle.rotation.x);
    }
    const limit = profile.limit + gameplay.maxSpeed() - profiles.suv.limit;
    // Ease back to cruise speed after a boost rather than dropping 8 m/s in one tick.
    state.speed = jump.airborne ? next : clamp(next, -7, Math.max(limit, speed - dt * 6));
    state.accel = (state.speed - v) / dt;

    let yawRate = state.steer * direction * Math.min(1.59, speed * .193)
      * grip * (jump.airborne ? .095 : handbrake ? 1.24 : 1) / (1 + Math.max(0, speed - 9) * .039);
    if (road) {
      // Limit high-speed lateral acceleration. The rear can rotate past
      // this limit under handbrake, while momentum carries the car forward.
      const maxYaw = (handbrake ? 27 : 14) * grip / Math.max(speed, 1);
      yawRate = clamp(yawRate, -maxYaw, maxYaw);
    }
    state.lateral = v * yawRate;
    if (road) {
      const counter = state.slip * state.steer < 0;
      const recovery = counter ? 11 : handbrake ? 3.5 : 7.5 * grip;
      const sideSpeed = handbrake ? state.steer * speed * .47 :
        state.lateral * T.MathUtils.smoothstep(speed, 6, 16) * .067 / grip;
      state.slip = decay(state.slip, sideSpeed, recovery, dt);
      // Keep speedometer and kinetic energy consistent during a slide.
      state.slip = clamp(state.slip, -Math.abs(state.speed)*.6, Math.abs(state.speed)*.6);
    } else state.slip = decay(state.slip, handbrake ? state.steer * speed * .27 : 0,
      jump.airborne ? .018 : handbrake ? 5 : 7 * grip, dt);
    if (Math.abs(state.speed) < .15) state.slip = 0;
    state.drifting = road && Math.abs(state.slip) > 1.6;
    const heading = state.heading + yawRate * dt;
    const s = Math.sin(heading), c = Math.cos(heading);
    const horizontal = road ? Math.sign(state.speed)*Math.sqrt(state.speed**2 - state.slip**2) :
      dirt && !jump.airborne ? state.speed * Math.cos(vehicle.rotation.x) : state.speed;
    const nx = state.x + (-s * horizontal + c * state.slip) * dt;
    const nz = state.z + (-c * horizontal - s * state.slip) * dt;
    // Check the leading end as well as the midpoint. Leave the trailing end
    // free to separate from an obstacle when reversing out of a tight spot.
    const lead = Math.sign(state.speed) * profile.lead;
    const contact = (x,z) => blocked(x - s * lead, z - c * lead, profile.collision) || blocked(x,z,profile.collision);
    if (lead && contact(nx,nz)) {
      // On a shallow graze, preserve the component along a clear edge.
      // A direct impact still stops the vehicle and lets it reverse out.
      const dx = nx - state.x, dz = nz - state.z;
      const alongX = Math.abs(dx) > 2 * Math.abs(dz);
      const alongZ = Math.abs(dz) > 2 * Math.abs(dx);
      const tangent = road && speed > 1 &&
        ((alongX && !contact(nx,state.z)) || (alongZ && !contact(state.x,nz)));
      const impact = tangent ? Math.min(Math.abs(dx), Math.abs(dz)) / dt : speed;
      if (!hitPause && impact > .7) {
        state.impactSpeed = impact;
        gameplay.impact();
        hitPause = .16;
        pitchRate -= clamp(direction * impact * .039, -.52, .82);
        bumpRate = Math.min(.48, impact * .042);
        if (road) impactKick = Math.min(.46, impact * .029);
        state.message = tangent ? 'Scraped the side. Steer clear.' :
          v > 0 ? 'Path blocked. Back up and steer clear.' : 'Path blocked. Pull forward.';
      }
      if (tangent) {
        if (alongX) state.x = nx;
        else state.z = nz;
        const axis = alongX ? -Math.sign(dx * direction) * Math.PI / 2 : dz * direction < 0 ? 0 : Math.PI;
        state.heading += shortest(axis - state.heading) * (1 - Math.exp(-dt * 14));
        state.speed *= Math.exp(-dt * 1.5);
      } else state.speed = -direction * Math.min(2.05, speed * .14);
      state.slip = 0;
      state.drifting = false;
      state.accel = 0;
    } else {
      state.x = nx;
      state.z = nz;
      state.heading = heading;
    }
    const dx = state.x - vehicle.position.x, dz = state.z - vehicle.position.z;
    vehicle.position.x = state.x;
    vehicle.position.z = state.z;
    vehicle.rotation.y = state.heading;
    suspension(dt, false, dx, dz);
    syncLights();

    // Time based follow, leaving manual look untouched for a beat. Yaw also
    // drives the player's compass and must advance during deterministic steps.
    const autoLook = !state.photo && state.time - (state.lastLook ?? -10) > 1.2;
    preview = decay(preview, road && autoLook && v > 0 ? yawRate * Math.min(speed * .09, 1.3) : 0, 5.5, dt);
    camSlip = decay(camSlip, road && autoLook ? state.slip * .12 : 0, 6, dt);
    impactKick = decay(impactKick, 0, 9, dt);
    if (autoLook) {
      const follow = 1 - Math.exp(-dt * (speed > 2 ? 6.8 : 4.6));
      state.yaw += shortest(state.heading - state.yaw) * follow;
      state.pitch = decay(state.pitch, .267 - (road ? vehicle.rotation.x * .45 : 0), 3.6, dt);
    }
    cameraSpeed = decay(cameraSpeed, Math.abs(state.speed), 3.1, dt);
  }

  function camera() {
    const rearView = keys.has('b');
    const yaw = rearView ? state.heading + Math.PI : state.yaw;
    const pitch = rearView ? .28 : state.pitch;
    const lift = profile.eye - profiles.suv.eye;
    const distance = (dirt || jump.airborne ? 9.55 : 7.55) + cameraSpeed * .046 + lift*1.68;
    const lead = rearView ? 0 : .68 + cameraSpeed * .064;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ground = Math.max(cameraY, vehicle.position.y - .42);
    const boom = distance * Math.cos(pitch);
    look.set(state.x - s * lead, ground + 1.34 + lift, state.z - c * lead);
    position.set(state.x + s * boom, ground + 1.7 + lift + distance * Math.sin(pitch), state.z + c * boom);
    if (!dirt && !jump.airborne && !rearView && !state.photo) {
      look.x -= c * preview;
      look.z += s * preview;
      position.x -= s * impactKick + c * camSlip;
      position.z -= c * impactKick - s * camSlip;
    }
    // Keep the full sight line above the lip even when the center of the
    // vehicle is already down in the trough on the far side.
    if (dirt || jump.airborne) {
      for (let i = 1; i <= 7; i++) {
        const t = i / 7;
        const x = look.x + (position.x - look.x) * t;
        const z = look.z + (position.z - look.z) * t;
        position.y = Math.max(position.y, look.y + (heightAt(x,z) + .62 + lift*.4 - look.y) / t);
      }
    }
    return { position, look, fov: (dirt || jump.airborne ? 62 : 56) + cameraSpeed * .32 };
  }

  setVehicle('suv');
  return { update, camera, reset, syncLights, setVehicle, capturePose, applyPose,
    setPaint(id) { rig.setPaint?.(id); },
    get profile() { return profile; }, get rig() { return rig; }
  };
}
