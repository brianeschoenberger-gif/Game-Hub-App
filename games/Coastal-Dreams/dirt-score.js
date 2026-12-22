// Physics reports metres, seconds, radians and landing speed relative to the slope.
export function scoreLanding({distance,airtime,impact,pitchError,rollError}) {
  const clean=impact<=9 && Math.max(Math.abs(pitchError),Math.abs(rollError))<=Math.PI/15;
  const points=10*Math.floor(distance)+5*Math.floor(airtime*10+1e-8)+(clean?100:0);
  return {clean,points};
}

export function launchZone(event) {
  const {startX:x,startZ:z}=event;
  if(x<360 && z>=134 && z<=147 && event.z<z) return 'main';
  if(x>360 && event.z>z) {
    if(z>=103 && z<=113) return 'double-a';
    if(z>=139 && z<=149) return 'double-b';
  }
  return null;
}
