// node --test tests/road-driving.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/Coastal-Dreams/vendor/three.module.js';
import {createDriving} from '../games/Coastal-Dreams/driving.js';

function simulate({heading=0,speed=0,blocked=()=>false,heightAt=()=>0}={}) {
  const state = {heading,yaw:heading,pitch:.267,x:0,z:0,speed,time:0,driving:true};
  const vehicle = new T.Group(), keys = new Set(), hits=[];
  vehicle.add(new T.Mesh());
  vehicle.rotation.y=heading;
  const driving = createDriving({T,vehicle,state,keys,blocked,heightAt,
    gameplay:{steering:()=>1,maxSpeed:()=>22,impact:()=>hits.push(state.impactSpeed)},
    mat:color=>new T.MeshStandardMaterial({color})});
  function tick(frames,input='') {
    keys.clear();
    for (const key of input) keys.add(key);
    for (let i=0;i<frames;i++) {
      state.time+=1/60;
      driving.update(1/60);
      assert.ok(Number.isFinite(state.x+state.z+state.speed));
    }
  }
  return {state,driving,tick,hits};
}

test('Throttle, handbrake slide, countersteer and full stop',()=>{
  const {state,driving,tick}=simulate();
  tick(240,'w');
  assert.equal(state.speed,22);
  tick(20,'wa ');
  assert.ok(state.drifting && state.slip>4 && state.heading>0);
  assert.ok(driving.camera().look.x < state.x);
  tick(18,'d');
  assert.equal(state.drifting,false);
  tick(100,' ');
  assert.equal(state.speed,0);
  assert.equal(state.slip,0);
});

test('Head-on stop and reverse out',()=>{
  const {state,tick,hits}=simulate({speed:18,blocked:(x,z,r)=>z-r < -5});
  tick(15,'w');
  assert.ok(state.z > -2.72 && state.speed<0);
  assert.ok(hits.length===1 && hits[0]>16);
  tick(60,'s');
  assert.ok(state.z>0);
});

test('Glancing contact preserves forward motion',()=>{
  const {state,tick,hits}=simulate({heading:.18,speed:18,blocked:(x,z,r)=>x-r < -2});
  tick(30,'w');
  assert.ok(state.x>=-1.02 && state.z < -7 && state.speed>9);
  assert.ok(hits.length>=1 && hits[0]<5);
});

test('Suspension absorbs a seam, settles and resets without launching',()=>{
  const {state,tick,driving}=simulate({speed:10,heightAt:(x,z)=>z < -3 ? .12 : 0});
  tick(13);
  assert.ok(driving.capturePose().bodyY<-.003);
  assert.equal(state.jump.airborne,false);
  tick(120);
  assert.ok(Math.abs(driving.capturePose().bodyY)<.001);
  driving.reset();
  assert.equal(driving.capturePose().bodyY,0);
});
