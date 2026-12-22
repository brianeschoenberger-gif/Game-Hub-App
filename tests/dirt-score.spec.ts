import { expect, test } from '@playwright/test';
import { launchZone, scoreLanding } from '../games/Coastal-Dreams/dirt-score.js';
import { awardDirt, readGarage } from '../games/Coastal-Dreams/dirt-garage.js';
import { anchors, createTargets } from '../games/Coastal-Dreams/dirt-smash.js';
import { createReplay } from '../games/Coastal-Dreams/dirt-replay.js';
import { profiles } from '../games/Coastal-Dreams/vehicle-profiles.js';
import * as T from '../games/Coastal-Dreams/vendor/three.module.js';

const limit = 12 * Math.PI / 180;
const landing = { distance: 25, airtime: 1.4, impact: 9, pitchError: limit, rollError: -limit };

test('the clean landing example awards 420 points before the 50 point target', () => {
  expect(scoreLanding(landing)).toEqual({ clean: true, points: 420 });
  // Only complete metres and tenths count, even just below the next increment.
  expect(scoreLanding({ ...landing, distance: 25.99, airtime: 1.499 })).toEqual({ clean: true, points: 420 });
  expect(scoreLanding({ ...landing, distance: 24.99, airtime: 1.399 })).toEqual({ clean: true, points: 405 });
});

test('a hard impact or a tilt beyond either limit removes just the landing bonus', () => {
  for (const change of [{impact:9.01}, {pitchError:-limit-.001}, {rollError:limit+.001}]) {
    expect(scoreLanding({ ...landing, ...change })).toEqual({ clean: false, points: 320 });
  }
});

test('rewards are earned once and locked or invalid selections fall back safely', () => {
  const garage = readGarage({unlocks:['unknown'],paint:'sunset',selected:'trophy'});
  expect(garage).toEqual({unlocks:[],paint:'stock',selected:'monster'});
  expect(awardDirt(garage,{score:0,clean:0,hits:0})).toEqual([]);
  expect(awardDirt(garage,{score:470,clean:1,hits:1})).toEqual(['sunset']);
  expect(awardDirt(garage,{score:960,clean:3,hits:1})).toEqual([]);
  expect(awardDirt(garage,{score:1000,clean:2,hits:2})).toEqual([]);
  const fullLap = {score:1150,clean:3,hits:2};
  expect(awardDirt(garage,fullLap)).toEqual(['trophy']);
  expect(awardDirt(garage,fullLap)).toEqual([]);
  expect(readGarage({...garage, paint:'sunset', selected:'trophy'})).toEqual({
    unlocks:['sunset','trophy'],paint:'sunset',selected:'trophy',
  });
});

test('the two main lines share one scoring zone and backwards launches do not count', () => {
  for (const x of [322.5, 328]) {
    expect(launchZone({startX:x, startZ:140, z:115})).toBe('main');
    expect(launchZone({startX:x, startZ:140, z:150})).toBeNull();
  }
  expect(launchZone({startX:392, startZ:108, z:126})).toBe('double-a');
  expect(launchZone({startX:392, startZ:144, z:164})).toBe('double-b');
  expect(launchZone({startX:392, startZ:144, z:124})).toBeNull();
  expect(launchZone({startX:392, startZ:128, z:144})).toBeNull();
});

test('a high pass clears the stack and a swept ground strike scores only once per lap', () => {
  const scene = new T.Scene();
  const targets = createTargets({T,scene,heightAt:()=>0});
  const car = new T.Group();
  const {x,z} = anchors[0];
  const meshes = () => scene.children[0].children.length;
  const initial = meshes();
  let time=0;
  function driveBy(y:number) {
    for (const dz of [5,-5]) {
      car.position.set(x,y,z+dz);
      time+=.1;
      targets.update({x,z:z+dz,time,speed:22,heading:0},car,profiles.monster);
    }
  }
  for (let lap=0;lap<20;lap++) {
    targets.reset();
    driveBy(3);
    expect(targets.events).toHaveLength(0);
    driveBy(.1);
    driveBy(.1);
    expect(targets.events).toHaveLength(1);
    expect(targets.count).toBeGreaterThan(0);
    expect(targets.count).toBeLessThanOrEqual(64);
    expect(meshes()).toBe(initial);
  }
});

test('twenty laps and retries keep the rolling capture and highlight bounded', () => {
  let time = 0;
  const driving = {capturePose:()=>({time,x:0,y:1,z:-time,heading:0})};
  const replay = createReplay({T,driving,targets:{events:[]},heightAt:()=>0});
  for (let lap=0;lap<20;lap++) {
    for(let frame=0;frame<1200;frame++) {
      time+=1/60;
      replay.capture(time,frame===300?{distance:21+lap,airtime:1.5}:null);
    }
    const clip = replay.snapshot();
    expect(clip.ready).toBe(true);
    expect(clip.samples).toBeLessThanOrEqual(361);
    expect(clip.clipSamples).toBeGreaterThan(90);
    expect(clip.clipSamples).toBeLessThanOrEqual(361);
  }
  for(let retry=0;retry<20;retry++) {
    replay.clear();
    expect(replay.snapshot()).toMatchObject({active:false,ready:false,samples:0,clipSamples:0});
    replay.capture(time+=1/60,null);
  }
});
