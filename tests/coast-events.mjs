import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/Coastal-Dreams/vendor/three.module.js';
import {createCoastEvents} from '../games/Coastal-Dreams/coast-events.js';

function setup(kind){
  const state={x:-927,z:540,speed:0,yaw:0,pitch:.267,time:0,driving:true};
  const rewards=[],scene=new T.Scene(),keys=new Set();
  const game=createCoastEvents({T,scene,state,keys,reward:(amount,label)=>rewards.push(amount)});
  game.start(kind);
  function drive(speed,duration){
    state.speed=speed;
    for(let i=0;i<duration*60;i++){
      state.time+=1/60;
      state.z-=speed/60;
      game.update(1/60);
    }
  }
  return {state,rewards,game,scene,drive};
}

test('Sprint waits for throttle, pays once, and reuses rival on restart',()=>{
  const {drive,game,rewards,scene}=setup('race');
  drive(0,10);
  assert.equal(game.snapshot().seconds,0);
  drive(22,35);
  assert.deepEqual(rewards,[700]);
  assert.equal(game.active(),false);
  assert.equal(game.target(),null);
  assert.equal(scene.children[0].visible,false);
  game.start('race');
  assert.equal(scene.children.length,1);
  game.cancel();
  assert.equal(scene.children[0].visible,false);
});

test('Sprint loses to rival, disallows shortcuts and driver exit',()=>{
  for (const changes of [{},{x:-950},{driving:false}]) {
    const {game,state,rewards,drive}=setup('race');
    Object.assign(state,changes);
    drive(12,40);
    assert.deepEqual(rewards,[]);
    assert.equal(game.active(),false);
  }
});

test('Tour requires driving through all stops and parking',()=>{
  const {game,state,rewards}=setup('tour');
  for(let i=0;i<4;i++){
    Object.assign(state,game.target(),{speed:7});
    game.update(1/60);
  }
  assert.deepEqual(rewards,[]);
  state.speed=0;
  game.update(1/60);
  assert.deepEqual(rewards,[425]);
});

test('Photography requires correct location, speed, and camera aim',()=>{
  const {game,state,rewards}=setup('photo');
  game.key('c');
  Object.assign(state,game.target(),{speed:10});
  game.key('c');
  state.speed=0;
  state.yaw=Math.PI;
  game.key('c');
  assert.equal(game.snapshot().index,0);
  for(const yaw of [0,-.42,Math.PI/2]){
    Object.assign(state,game.target(),{yaw});
    assert.equal(game.key('c'),true);
  }
  assert.deepEqual(rewards,[550]);
  assert.equal(game.key('c'),false);
});
