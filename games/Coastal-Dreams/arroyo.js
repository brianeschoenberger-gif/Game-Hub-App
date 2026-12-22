// Santa Fe approach. Short foundation skirts meet the varying street grade.
export function createArroyo({T,scene,heightAt,obstacles,mergeGeometries,state}){
 let seed=17711;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
 const windows=new T.MeshStandardMaterial({color:'#304953',emissive:'#f1b568',roughness:.27});
 const tiles=[];
 const shape=new T.IcosahedronGeometry(1,0),cube=new T.BoxGeometry().toNonIndexed();
 const trunk=new T.CylinderGeometry(.13,.22,1,6).toNonIndexed();
 let parts;
 function add(base,color,x,y,z,w,h,d,tilt=0){
   const g=base.clone();g.scale(w,h,d);if(tilt)g.rotateX(tilt);g.translate(x,y,z);
   g.deleteAttribute('uv');
   if(color){
     const a=new Float32Array(g.attributes.position.count*3),rgb=new T.Color(color);
     for(let i=0;i<a.length;i+=3)rgb.toArray(a,i);
     g.setAttribute('color',new T.BufferAttribute(a,3));
   }
   parts[color?0:1].push(g);
 }
 function solid(x,z,w,d,height){
   obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height});
 }
 function tree(x,z){
   const y=heightAt(x,z),h=3.4+random()*5;
   add(trunk,'#715944',x,y+h*.47,z,1,h*1.15,1);
   const tall=random()<.35;
   for(let j=0;j<4;j++){
     const a=j*2.2,r=tall?.42:1.68;
     add(shape,['#355545','#476543','#637d4e','#879351'][j],x+Math.sin(a)*r,y+h+j*.47,z+Math.cos(a)*r,tall?1.16:2.61,tall?3.56:2.18,tall?1.26:2.48);
   }
   solid(x,z,.39,.39,h);
 }
 function cottage(x,z,side,index){
   const y=heightAt(x,z),w=12+random()*6,h=index%3===0?6.6:3.7;
   add(cube,['#dcc5a4','#b9c1af','#e7d7c8','#cebbae'][index%4],x,y+h/2-1.65,z,w,h+3.3,10);
   solid(x,z,w,10,h+1.5);
   // Close the gable ends under the pitched roof.
   const ends=new T.BufferGeometry();
   ends.setAttribute('position',new T.Float32BufferAttribute([
     .5,0,-.5,.5,1,0,.5,0,.5,-.5,0,.5,-.5,1,0,-.5,0,-.5
   ],3));
   ends.computeVertexNormals();
   add(ends,'#eedfc9',x,y+h,z,w,1.52,10);
   for(const s of [-1,1]){
     add(cube,index%2?'#96543e':'#565b60',x,y+h+.76,z+s*2.68,w+1.05,.24,5.74,s*.28);
     add(cube,'#ffebc9',x,y+h,z+s*5.26,w+.82,.26,.35);
   }
   add(cube,'#7f9987',x,y+1.21,z-side*5.04,1.5,2.42,.15);
   add(cube,'#f3e0c0',x,y+2.73,z-side*5.7,3,.18,1.62);
   for(const s of [-1,1])for(let j=0;j<(h>5?2:1);j++){
     const fx=x+w*.27*s,fy=y+1.78+2.84*j;
     add(cube,'#fff0d8',fx,fy,z-side*5.05,3.17,1.68,.2);
     add(cube,null,fx,fy,z-side*5.18,2.89,1.43,.09);
     add(cube,'#fff0d8',fx,fy,z-side*5.25,.1,1.5,.08);
   }
 }
 for(let i=0;i<5;i++){
   parts=[[],[]];
   const center=-442-i*84;
   for(const side of [-1,1]){
     if((side===1&&i!==1)||(side===-1&&i!==3)){
       cottage(center-20,400+side*(42+random()*12),side,2*i);
       cottage(center+10,400+side*(38+random()*12),side,2*i+1);
     }
     for(let j=0;j<9;j++){
       const x=center-38+j*9+random()*4;
       tree(x,400+side*(j%3===0?65+random()*19:23+random()*7));
       const bx=x+random()*4,bz=400+side*(21+random()*3);
       for(let k=0;k<6;k++){
         const sx=bx+random()*5-2.5,sz=bz+random()*2-1,h=.48+random()*.83;
         add(shape,['#62754b','#90995b','#728873','#8f8153','#6d884f','#af674c'][k],sx,heightAt(sx,sz)+h*.31,sz,1.6*h,h,1.3*h);
       }
     }
   }
   const tile=new T.Group();tiles.push({center,tile});scene.add(tile);
   parts.forEach((geos,j)=>{
     if(!geos.length)return;
     const mesh=new T.Mesh(mergeGeometries(geos,false),j?windows:finish);
     mesh.castShadow=!j;mesh.receiveShadow=true;tile.add(mesh);
     geos.forEach(g=>g.dispose());
   });
 }
 parts=null;
 function update(time,dusk){
   windows.emissiveIntensity=.03+.69*(Number(dusk)||0);
   for(const {center,tile} of tiles)tile.visible=Math.hypot(center-state.x,400-state.z)<325;
 }
 update(0,0);
 return {update};
}
