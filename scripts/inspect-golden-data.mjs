// Inspect public map geometry only. Do not request addresses, owners or building IDs.
const anchor = [-117.2803912,33.0398542];
const local = ([lon,lat]) => [(lon-anchor[0])*93318,(anchor[1]-lat)*111120];
const round=x=>Math.round(x*10)/10;
async function read(url){
  const res = await fetch(url, {signal:AbortSignal.timeout(25000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}
try {
  const buildings = await read('https://coemapservices.encinitasca.gov/hypegis/rest/services/publicservices/Building_Footprint/MapServer/0/query?geometry=-117.28084%2C33.03808%2C-117.28006%2C33.03922&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=true&outSR=4326&outFields=NumberOfFloors%2CBuildingHeight%2CRoofCover&geometryPrecision=6&f=geojson');
  if(!buildings.features)throw Error('No geometry available');
  const spans=[];
  for (const f of buildings.features){
    const {type,coordinates}=f.geometry;
    const ring=type==='Polygon'?coordinates[0]:coordinates[0][0];
    const vertices=ring.map(local);
    const xs=vertices.map(p=>p[0]),zs=vertices.map(p=>p[1]);
    const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
    if((b-a)*(d-c)<55)continue;
    spans.push([...([a,b,c,d].map(round)), f.properties.NumberOfFloors,f.properties.BuildingHeight,f.properties.RoofCover]);
    console.log('Shape', round(c),JSON.stringify(vertices.map(p=>p.map(round))));
  }
  console.log('Building extents in local meters',JSON.stringify(spans.sort((a,b)=>a[2]-b[2])));
} catch(e){console.warn('No city data',e.message)}
try {
  const points=[];
  for(let z=30;z<=240;z+=5)for(let x of [-4]){
    points.push([anchor[0]+x/93318,anchor[1]-z/111120].map(n=>+n.toFixed(7)));
  }
  const qs=new URLSearchParams({geometry:JSON.stringify({points,spatialReference:{wkid:4326}}),geometryType:'esriGeometryMultipoint',returnFirstValueOnly:'true',interpolation:'RSP_BilinearInterpolation',f:'json'});
  const dem=await read('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples?'+qs);
  if(!dem.samples)throw Error('No samples available');
  console.log('USGS heights in meters',JSON.stringify(dem.samples.map(s=>[...local([s.location.x,s.location.y]).map(round),+Number(s.value).toFixed(3)])));
}catch(e){console.warn('No USGS data',e.message)}

try {
 const trees=await read('https://coemapservices.encinitasca.gov/hypegis/rest/services/publicservices/PWSM_Trees/MapServer/0/query?geometry=-117.28084%2C33.03808%2C-117.28006%2C33.03922&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=true&outSR=4326&geometryPrecision=6&f=geojson');
 console.log('Municipal trees',JSON.stringify(trees.features.map(f=>local(f.geometry.coordinates).map(round))));
}catch(e){console.warn('No tree data',e.message)}
