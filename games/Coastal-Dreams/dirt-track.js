// Stadium layout in local metres. The west lane runs north, the east lane south.
const cx=360, north=72, south=180, radius=32;
const straight=south-north, arc=Math.PI*radius;
const length=2*(straight+arc);

// Signed distance from the racing line, positive toward the outside berm.
export function trackOffset(x,z) {
  const dx=x-cx, dz=Math.max(north-z,0,z-south);
  return Math.sqrt(dx*dx+dz*dz)-radius;
}

function smooth(a,b,x) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

// Integrate a smooth increase in grade, holding the final slope for the
// wheelbase and a little more. A rolling backslope makes short jumps safe.
function kicker(distance,height,grade,lip,back) {
  if(distance>=0)return height*(1-smooth(0,back,distance));
  if(distance>=-lip)return height+grade*distance;
  const run=2*(height/grade-lip);
  const t=1+(distance+lip)/run;
  return t>0 ? grade*run*t*t*t*(1-t*.5) : 0;
}

export function trackRise(x,z) {
  if(x<316||x>404||z<28||z>224)return 0;
  const offset=trackOffset(x,z);
  if(offset>=12)return 0;
  const edge=Math.abs(offset);
  const bend=smooth(42,56,Math.abs(z-126));
  // Retain the easy inside line. The outer banking steepens progressively
  // above the racing groove and rolls over smoothly at the shoulder.
  const bank=bend*(1.32*smooth(0,8.5,offset)+.6*smooth(2.5,8.5,offset));
  const shoulder=.29*smooth(7.3,9.5,edge);
  let jump=0;
  if(z>north && z<south && edge<12) {
    if(x<cx) {
      jump=kicker(140-z,3,.47,4,9);
      // On the northbound straight the high line is left of the rider.
      // Both wheel pairs of a centred truck stay on the original profile.
      if(offset>1.75 && z>130 && z<157) {
        const high=kicker(140-z,3.95,.55,4.3,9.6);
        jump+=(high-jump)*smooth(1.75,4.25,offset);
      }
      // A 24 m lip-to-crest gap with a continuous floor and a long runout.
      jump+=2.7*smooth(123,116,z)*smooth(97,116,z);
    } else {
      jump=kicker(z-108,1.15,.24,2.5,8)+kicker(z-144,1.45,.28,2.5,9);
    }
  }
  return .16*smooth(12,9,offset)+(bank+shoulder)*smooth(12,8.5,edge)
    +jump*smooth(12,7,edge);
}

// Tile the long axis exactly twelve times around the loop. Wind the tire
// impressions along this axis so they follow the curves as well as the jumps.
function earthMaps(T) {
  const width=768, height=1024;
  let seed=419;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const soil=new Float32Array(width*height);
  // Periodic mottling from patches of clay down to clods and pea gravel.
  for(const [size,gain] of [[128,29],[32,24],[8,24],[2,28],[1,36]]) {
    const cols=width/size, rows=height/size;
    const cells=new Float32Array(cols*rows);
    for(let i=0;i<cells.length;i++)cells[i]=gain*(random()-.5);
    for(let y=0;y<height;y++) {
      const row=Math.floor(y/size), f=y/size-row;
      const a=row*cols, b=(row+1)%rows*cols;
      for(let x=0;x<width;x++) {
        const i=Math.floor(x/size), j=(i+1)%cols, t=x/size-i;
        soil[y*width+x]+=(cells[a+i]*(1-t)+cells[a+j]*t)*(1-f)
          +(cells[b+i]*(1-t)+cells[b+j]*t)*f;
      }
    }
  }
  const lane=new Uint8ClampedArray(soil.length*4), field=new Uint8ClampedArray(lane.length);
  const line=new Float32Array(width);
  for(let y=0;y<height;y++) {
    const angle=y*2*Math.PI/height;
    const drift=Math.sin(angle);
    // Pairs with different wheel gauges and smaller single bike grooves.
    line.fill(0);
    function rut(u,r,wear,phase) {
      const center=(u+13)*width/25;
      for(let i=Math.floor(center-2*r);i<=center+2*r;i++) {
        const d=(i-center)/r;
        const recess=smooth(1.42,.43,Math.abs(d));
        const ridge=smooth(.54,0,Math.abs(d-1.19));
        const lug=((y+phase+Math.abs(d)*2.2)%8)<3 ? 23 : 0;
        line[i]+=wear*(ridge*17-recess*(26+lug+6*Math.sin(y*.6+d)));
      }
    }
    for(const j of [-1,0,1]) {
      const mid=4.35*j+.46*Math.sin(angle+j*1.7)+.17*Math.cos(2*angle-j*.9);
      const wear=.71+.21*Math.sin(angle*3+j);
      for(const sign of [-1,1])rut(mid+sign*(.86+.09*j),5.6+j,wear,sign*5+9);
      rut(mid+.76*Math.cos(2*angle+j),2.4,.52,0);
    }
    for(let x=0;x<width;x++) {
      const i=y*width+x, k=4*i, u=25*x/width-13;
      const n=soil[i], side=smooth(6.5,9.7,Math.abs(u)+.013*n);
      const dust=18*Math.cos(1.44*u+drift)*(1-side);
      const dirt=n*(.76+.35*side)+line[x]+dust*.54;
      lane[k]=166-38*side+dirt;
      lane[k+1]=110-29*side+dirt*.85;
      lane[k+2]=72-17*side+dirt*.7;
      // Feather the outer edge with an irregular stipple against the turf.
      lane[k+3]=255*smooth(12,10.7,u+n*.01+(random()-.5)*.43);
      field[k]=135+n; field[k+1]=92+n*.87; field[k+2]=59+n*.61; field[k+3]=255;
    }
  }
  function map(pixels) {
    const texture=new T.DataTexture(new Uint8Array(pixels.buffer),width,height);
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=pixels===lane?T.ClampToEdgeWrapping:T.RepeatWrapping;
    texture.wrapT=T.RepeatWrapping;
    texture.magFilter=T.LinearFilter;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    return texture;
  }
  return [map(lane),map(field)];
}

export function buildDirtTrack({T,scene,groundAt}) {
  const [track,field]=earthMaps(T);
  // Each row contains a centre, outward normal and centreline distance.
  // Include the lip and crest coordinates exactly; flat runouts need fewer rows.
  const rows=[];
  for(const sign of [-1,1]) {
    const base=sign<0 ? 0 : straight+arc;
    for(let d=0;d<straight;) {
      const z=sign<0 ? south-d : north+d;
      rows.push([cx,z,sign,0,base+d]);
      d+=z>=96&&z<=154 ? .5 : 1;
    }
    for(let j=0;j<80;j++) {
      const angle=Math.PI*j/80;
      rows.push([cx,sign<0?north:south,sign*Math.cos(angle),sign*Math.sin(angle),
        base+straight+j*arc/80]);
    }
  }
  rows.push([cx,south,-1,0,length]);
  function surface(offsets,map,infield) {
    const positions=[], colors=[], uv=[], indices=[];
    const stride=offsets.length;
    for(const [x0,z0,nx,nz,d] of rows) {
      const wave=d/length*2*Math.PI;
      const drift=.5*Math.sin(5*wave)+.23*Math.cos(14*wave);
      for(const offset of offsets) {
        const r=radius+offset, x=x0+nx*r, z=z0+nz*r;
        const y=groundAt(x,z)+trackRise(x,z)+.085;
        positions.push(x,y,z);
        const gain=1+.073*Math.sin(x*.57+z*.32)+.048*Math.cos(x*.31-z*.22);
        colors.push(gain,gain,gain);
        if(infield)uv.push(x/25,z/33);
        else uv.push((offset+13+drift*smooth(9,6,Math.abs(offset)))/25,d*12/length);
      }
    }
    for(let row=0;row<rows.length-1;row++) {
      for(let j=0;j<stride-1;j++) {
        const a=row*stride+j, b=a+stride;
        // In the turns the innermost edge collapses to a triangle fan.
        if(!infield||rows[row][1]!==rows[row+1][1])indices.push(a,b,a+1);
        indices.push(a+1,b,b+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.98,
      alphaTest:infield?0:.42,bumpMap:map,bumpScale:.036});
    const mesh=new T.Mesh(geometry,material);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }
  // More cross-sections along the sloped shoulders than on the flat racing line.
  const offsets=[];
  for(let i=-13;i<=12;i+=i>=-6&&i<2 ? 2 : .5)offsets.push(i);
  surface(offsets,track,false);
  surface([-radius,-13],field,true);
}
