// A pair of low-resolution elevations for the reflections. Sampling these
// along the reflected view ray lets roofs and trees slide across the panes
// as you walk by. This avoids rendering a second scene for each window.
export function createGlazing(T, lots, base) {
  const strip=document.createElement('canvas');
  strip.width=2048;
  strip.height=512;
  const c=strip.getContext('2d');
  let seed=281;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(const side of [-1,1]){
    c.save();
    c.translate(0,side<0?200:456);
    c.scale(8,-8);
    c.fillStyle='#a9c5de';
    c.fillRect(0,0,256,25);
    c.fillStyle='#605e4d';
    c.fillRect(0,-7,256,7);
    function crown(x,y,w){
      c.fillStyle='#273a35';
      c.fillRect(x-.12,0,.25,y);
      for(let i=0;i<94;i++){
        const a=6.28*rand(), r=w*rand();
        c.fillStyle=['#273733','#384639','#48513b','#344635'][i%4];
        c.beginPath();
        c.arc(x+r*Math.cos(a),y+1.12*r*Math.sin(a),w*(.04+.38*rand()),0,2*Math.PI);
        c.fill();
      }
    }
    for(let i=0;i<34;i++)crown(rand()*256,3+rand()*5,1.4+rand()*2.2);
    for(const lot of lots.filter(l=>l.side===side)){
      const {z,width:w,garageZ}=lot;
      const wall=['#ae9f83','#bcbaac','#a8af9e','#979d99'][(lot.style||0)%4];
      c.fillStyle=wall;
      c.fillRect(z-w/2,0,w,3.1);
      c.fillStyle='#433f3a';
      c.beginPath();
      c.moveTo(z-w/2-.5,3);c.lineTo(z,4.6);c.lineTo(z+w/2+.5,3);c.fill();
      c.fillStyle='#303b3e';
      c.fillRect(z-1,1,2,1.2);
      if(!lot.player){c.fillStyle='#6a6c66';c.fillRect(garageZ-1.8,0,3.6,2.4);}
      crown(z+(garageZ<z?1:-1)*w*.46,3+rand()*5,1.7+rand()*2);
    }
    c.restore();
  }
  const map=new T.CanvasTexture(strip);
  map.colorSpace=T.SRGBColorSpace;
  map.flipY=false;
  const evening={value:0};
  function pane(occupied){
    const glass=base.clone();
    glass.color.set('#18252b');
    glass.roughness=.2;
    glass.clearcoat=.15;
    glass.envMapIntensity=.27;
    glass.onBeforeCompile=shader=>{
      shader.uniforms.fronts={value:map};
      shader.uniforms.evening=evening;
      shader.uniforms.occupied={value:occupied};
      shader.vertexShader='varying vec2 paneUV; varying vec3 streetPoint;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          paneUV=uv;
          streetPoint=(modelMatrix * vec4(position,1.)).xyz;`);
      shader.fragmentShader=`
        uniform sampler2D fronts;
        uniform float evening, occupied;
        varying vec2 paneUV;
        varying vec3 streetPoint;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye=normalize(cameraPosition-streetPoint);
        vec3 reflected=reflect(-eye,inverseTransformDirection(normal,viewMatrix));
        float travel=min(65.,(abs(streetPoint.x)+16.)/max(.22,abs(reflected.x)));
        vec3 hit=streetPoint+reflected*travel;
        float row=reflected.x>0.?456.:200.;
        vec2 st=vec2(hit.z/256.,(row-8.*clamp(hit.y+.9,-6.,24.))/512.);
        vec3 outside=texture2D(fronts,st).rgb;
        outside*=mix(vec3(.53,.57,.62),vec3(.16,.12,.17),evening);
        // Blinds sit a short distance behind the glass. Soften the fine
        // slats at a distance and darken the recess under each sash.
        vec3 facing=inverseTransformDirection(normal,viewMatrix);
        vec2 lateral=vec2(dot(eye.xz,vec2(facing.z,-facing.x)),eye.y);
        vec2 inside=paneUV-.042*lateral/max(.4,abs(dot(eye,facing)));
        float height=inside.y*18.;
        float slats=1.-.28*smoothstep(.73,.98,fract(height))*
                    (1.-smoothstep(.12,.75,fwidth(height)));
        float curtain=smoothstep(.24,.36,abs(inside.x-.5));
        float folds=.8+.2*cos(inside.x*98.);
        float light=.32+.87*exp(-7.*dot(inside-vec2(.64,.64),inside-vec2(.64,.64)));
        vec3 room=vec3(.028,.031,.029)+evening*occupied*light*vec3(1.16,.53,.175);
        room=mix(room*slats,(room+vec3(.083,.076,.065))*folds,curtain);
        vec2 edge=min(paneUV,1.-paneUV);
        room*=.58+.42*smoothstep(.0,.09,min(edge.x,edge.y));
        float fresnel=.17+.72*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight=outgoingLight*.45+room*(1.-fresnel)+outside*fresnel;
        #include <opaque_fragment>`);
    };
    return glass;
  }
  return {day:pane(0), lit:pane(1), bungalow:pane(.67), update(dusk){evening.value=dusk?1:0}};
}
