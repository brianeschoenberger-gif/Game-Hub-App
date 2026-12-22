// Local metres, east +x and south +z, from the game's OpenStreetMap origin.
// Frontage extents simplified from City of Encinitas Building Footprint, layer 0.
// Each row is [street-facing x, north end, south end, model depth, style, drive z].
// Roofs, driveways and finishes are original designs. The west-side duplex
// occupies the frontage between the two neighbors at z=93.4 and z=126.3.
const fronts = [
  [-21.2, 56.4, 70.7, 13.1, 0, 60.2],
  [-17.2, 80.4, 93.4, 11.3, 1, 83.2],
  [-21.6,126.3,141.4, 15.2, 3,129.6],
  [-19.5,146.1,156.4, 14.9, 6,153.8],
  [-19.9,166.8,181.7, 11.7, 0,170.1],
  [-20.9,187.3,200.9, 12.8, 5,197.8],
  [ 14.6, 72.5, 89.5, 15.7, 3, 85.8],
  [ 11.2, 95.3,112.5, 10.4, 0, 98.5],
  [ 12.0,122.9,137.1, 10.8, 4,124.55],
  [  7.5,148.9,162.3, 12.1, 2,159.6],
  [  9.0,164.0,176.1,  9.8, 7,173.2],
  [  8.1,189.3,201.4, 10.1, 1,192.2]
];
export function makeLots(center) {
  const lots = fronts.map(([front,start,end,depth,style,garageZ]) => {
    const side=Math.sign(front);
    return {x:front+side*depth/2,z:(start+end)/2,width:end-start,depth,side,style,garageZ};
  });
  lots.push({front:-18.2,x:-31.61,z:110.1,width:8.6,depth:26.82,side:-1,player:true,garageZ:119});
  return lots;
}

// USGS 3DEP bilinear samples. The street transect at x=-4 is sampled
// every 5 m starting at z=30, with 10 m cross sections on each side.
const road = [60.288,60.204,60.129,60.049,59.965,59.907,59.828,59.75,59.669,59.604,59.553,59.484,59.416,59.361,59.321,59.276,59.241,59.219,59.186,59.165,59.128,59.081,59.041,58.998,58.939,58.878,58.814,58.794,58.841,58.919,58.959,58.989,59.034,59.095,59.143,59.207,59.268,59.32,59.408,59.468,59.526,59.592,59.626];
const west = [58.881,58.699,58.674,58.72,58.605,58.48,58.438,58.342,58.504,58.298,58.157,58.159,58.264,58.245,58.423,58.548,58.58,58.596,58.906,58.832,59.214,59.224];
const east = [61.436,61.284,61.134,61.132,60.902,60.437,60.418,60.087,60.052,59.968,60.071,60.066,59.429,59.496,59.957,60.015,59.91,59.917,60.305,60.416,60.505,60.545];
function sample(values,offset) {
  const i=Math.floor(offset), t=offset-i;
  return values[i]+(values[i+1]-values[i])*t;
}
function ease(t) {
  t=Math.min(1,Math.max(0,t));
  return t*t*(3-2*t);
}
export function blockElevation(x,z,coarse) {
  if(z<=30 || z>=240 || x<=-55 || x>=55)return coarse;
  const across=x+4;
  const crown=sample(road,(z-30)/5);
  const yard=sample(x<-4?west:east,(z-30)/10);
  const edge=Math.abs(across);
  const fall=Math.min(1,edge/6)*.07;
  const grade=crown-fall+(yard-crown+fall)*ease((edge-5)/(x<-4?16:24));
  const mix=ease((z-30)/32)*ease((240-z)/32)*ease((55-Math.abs(x))/27);
  return coarse+(grade-coarse)*mix;
}

// Concentrate triangles in the graded driveways and front yards without
// tessellating all of Encinitas at street-level resolution.
export function districtGround(T) {
  function axis(min,left,right,max) {
    const a=[];
    function span(start,end,step) {
      const n=Math.ceil((end-start)/step);
      for(let i=0;i<n;i++)a.push(start+(end-start)*i/n);
    }
    span(min,left,6);
    span(left,right,.95);
    span(right,max,6);
    return [...a,max];
  }
  const xs=axis(-1180,-54,46,1100), zs=axis(-500,45,215,900);
  const geo=new T.PlaneGeometry(1800,1400,xs.length-1,zs.length-1);
  const {position,uv}=geo.attributes;
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++) {
    const k=j*xs.length+i;
    position.setXYZ(k,xs[i]-200,200-zs[j],0);
    uv.setXY(k,(xs[i]+700)/1800,(900-zs[j])/1400);
  }
  return geo;
}
