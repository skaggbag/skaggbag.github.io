/*
 * A paper theatre in world space. The camera travels on a circle around the
 * bench; all geometry belongs to a fixed world coordinate system. The distant
 * views remain painted plates. Human contours are five-view cutouts, while
 * the wooden bench and the living branches have actual spatial geometry.
 */
window.createOrbitTheatre = function(stage, assets, W, H) {
  const TAU=2*Math.PI,PI=Math.PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,v)=>{let s=clamp((v-a)/(b-a));return s*s*(3-2*s)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=v=>{let n=Math.hypot(...v)||1;return mul(v,1/n)};
  const canvas=document.createElement("canvas");canvas.id="orbitForeground";canvas.setAttribute("aria-hidden","true");
  canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;opacity:0";
  stage.appendChild(canvas);
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false,depth:true,preserveDrawingBuffer:false});
  if(!gl){canvas.remove();return null;}
  const vert=`
  attribute vec3 pos;
  attribute vec2 uv;
  attribute float shade;
  uniform vec3 eye,right,up,forward;
  uniform float warp;
  varying vec2 vuv;
  varying float vshade;
  varying float vdepth;
  void main(){
    vec3 d=pos-eye;
    float z=dot(d,forward);
    float x=dot(d,right)*.855;
    float y=dot(d,up)*1.635;
    // When the castle takes possession of the frame, the space between the
    // two lovers widens optically as well as physically.
    float xx=x/max(.10,z);
    x*=1.+warp*.19*exp(-3.*xx*xx);
    y=y-.235*z;
    y*=1.+warp*.06;
    gl_Position=vec4(x,y,z*1.002-.05,z);
    vuv=uv;vshade=shade;vdepth=z;
  }`;
  const frag=`
  precision mediump float;
  uniform sampler2D texA,texB;
  uniform float kind,blendView,flipA,flipB;
  varying vec2 vuv;
  varying float vshade;
  varying float vdepth;
  void main(){
    if(kind<.5){
      vec3 c=texture2D(texA,vuv).rgb;
      float l=dot(c,vec3(.21,.72,.07));
      c=mix(c,vec3(l)*vec3(.98,.90,.78),.45);
      gl_FragColor=vec4(c*.40*vshade,1.);
    }else if(kind<1.5){
      vec4 a=texture2D(texA,vec2(mix(vuv.x,1.-vuv.x,flipA),vuv.y));
      vec4 b=texture2D(texB,vec2(mix(vuv.x,1.-vuv.x,flipB),vuv.y));
      float al=mix(a.a,b.a,blendView);
      if(al<.32)discard;
      float edge=smoothstep(.32,.68,al);
      vec3 c=mix(a.rgb,b.rgb,blendView)*.36+vec3(.006,.005,.006);
      gl_FragColor=vec4(c,edge);
    }else if(kind<2.5){
      float near=smoothstep(.70,1.86,vdepth);if(near<.04)discard;
      gl_FragColor=vec4(vec3(.042,.034,.029)*vshade,near);
    }else {
      float r=length((vuv-.5)*2.);
      float al=.32*(1.-smoothstep(.1,1.,r));
      if(al<.006)discard;
      gl_FragColor=vec4(.012,.010,.01,al);
    }
  }`;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vert));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of [["pos",3,0],["uv",2,3],["shade",1,5]]){let loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,24,offset*4)}
  const un={};for(let n of ["eye","right","up","forward","warp","texA","texB","kind","blendView","flipA","flipB"])un[n]=gl.getUniformLocation(program,n);
  gl.uniform1i(un.texA,0);gl.uniform1i(un.texB,1);
  const texture=(src)=>{let t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);return t};
  const makeCanvas=(w,h)=>{let c=document.createElement("canvas");c.width=w;c.height=h;return c};
  let timber=makeCanvas(512,128);
  timber.getContext("2d").drawImage(assets.empty,620,653,360,76,0,0,512,128);
  const wood=texture(timber);
  // Matching young-adult profiles in a two-by-two turnaround, retaining
  // the original painting's rear-view contours for the opening.
  const crop={
    front:[[238,5,266,614],[777,41,193,578]],
    side:[[173,0,372,607],[764,34,321,574]],
    "quarter-rear":[[192,598,354,601],[778,636,322,563]],
    "quarter-front":[[217,630,316,621],[766,666,258,585]],
    rear:[[305,134,531,711],[836,212,477,633]]
  };
  function fitSprite(source,rect,person,view){
    let c=makeCanvas(512,768),g=c.getContext("2d");
    let h=734,w=h*rect[2]/rect[3];
    if(view==="side"||view.startsWith("quarter"))w=Math.min(445,w);
    else w=Math.min(390,w);
    let dx=(512-w)/2,dy=16;
    g.drawImage(source,...rect,dx,dy,w,h);
    // The rows of the side atlas nearly touch. Exclude the adjacent
    // shoe/hair fringe outside the actual character, without losing a sole.
    const clearSource=(x,y,ww,hh)=>g.clearRect(dx+(x-rect[0])*w/rect[2],dy+(y-rect[1])*h/rect[3],ww*w/rect[2],hh*h/rect[3]);
    if(person===0&&view==="side")clearSource(173,600,227,8);
    if(person===0&&view==="quarter-rear")clearSource(400,598,146,10);
    return c;
  }
  let sprites=[[],[]];
  for(let k=0;k<2;k++){
    let f=fitSprite(assets["adult-front-atlas"],crop.front[k],k,"front");
    let s=fitSprite(assets["adult-side-atlas"],crop.side[k],k,"side");
    let r=makeCanvas(512,768),g=r.getContext("2d");
    // The lower legs are largely occluded by the back of the real bench.
    g.drawImage(f,0,0);
    g.clearRect(0,0,512,489);
    let a=crop.rear[k],rh=k===0?474:470,rw=k===0?406:366;
    g.drawImage(assets.figures,...a,(512-rw)/2,18,rw,rh);
    let qRear=fitSprite(assets["adult-side-atlas"],crop["quarter-rear"][k],k,"quarter-rear");
    let qFront=fitSprite(assets["adult-front-atlas"],crop["quarter-front"][k],k,"quarter-front");
    sprites[k]=[texture(r),texture(qRear),texture(s),texture(qFront),texture(f)];
  }
  function push(v,p,u,vv,s){v.push(...p,u,vv,s)}
  function quad(v,a,b,c,d,shade=1){push(v,a,0,1,shade);push(v,b,1,1,shade);push(v,c,1,0,shade);push(v,a,0,1,shade);push(v,c,1,0,shade);push(v,d,0,0,shade)}
  function box(v,x,y,z,w,h,d){
    let x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
    let a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y1,z0],e=[x0,y1,z0],f=[x0,y0,z1],g=[x1,y0,z1],j=[x1,y1,z1],k=[x0,y1,z1];
    quad(v,a,b,c,e,.98);quad(v,b,g,j,c,.70);quad(v,g,f,k,j,.83);quad(v,f,a,e,k,.73);quad(v,e,c,j,k,1.15);quad(v,f,g,b,a,.47);
  }
  let bench=[];
  // The old timber back, seat, legs and support are true oriented solids.
  box(bench,0,.426,.025,2.20,.11,.57);
  box(bench,0,.734,-.286,2.22,.30,.083);
  box(bench,0,.551,-.286,2.19,.075,.082);
  for(let x of [-.90,.90]){
    box(bench,x,.217,-.205,.115,.435,.135);
    box(bench,x,.217,.225,.105,.435,.125);
    box(bench,x,.597,-.258,.112,.45,.122);
    box(bench,x,.320,0,.11,.085,.52);
  }
  box(bench,0,.236,-.17,1.90,.06,.055);
  bench=new Float32Array(bench);
  const draw=(verts,kind,texA=wood,texB=texA,blend=0,flipA=0,flipB=0)=>{
    if(!verts.length)return;
    gl.uniform1f(un.kind,kind);gl.uniform1f(un.blendView,blend);gl.uniform1f(un.flipA,flipA);gl.uniform1f(un.flipB,flipB);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texA);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texB);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,verts instanceof Float32Array?verts:new Float32Array(verts),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
  };
  function catmull(points,i,u){let a=points[Math.max(0,i-1)],b=points[i],c=points[Math.min(points.length-1,i+1)],d=points[Math.min(points.length-1,i+2)];return [0,1,2].map(j=>.5*((2*b[j])+(-a[j]+c[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(-a[j]+3*b[j]-3*c[j]+d[j])*u*u*u))}
  function pathAt(p,f){let k=clamp(f)*(p.length-1),i=Math.min(p.length-2,Math.floor(k));return catmull(p,i,k-i)}
  function tube(mesh,points,width,g,phase,end,index){
    let f=smooth(phase,end,g);if(f<.008)return;
    let steps=Math.max(5,Math.ceil(32*f)),sides=7,prev=null;
    for(let j=0;j<=steps;j++){
      let u=f*j/steps,c=pathAt(points,u),tangent=norm(sub(pathAt(points,Math.min(1,u+.009)),pathAt(points,Math.max(0,u-.009))));
      let q=norm(cross(tangent,Math.abs(tangent[1])>.95?[0,0,1]:[0,1,0])),r=norm(cross(tangent,q));
      let rad=width*Math.pow(Math.max(.002,1-u),.83)*Math.pow(Math.max(.0001,1-j/steps),.21)*(1+.12*Math.sin(u*52+index)+.065*Math.sin(u*115+index));
      let ring=[];for(let k=0;k<sides;k++){let a=TAU*k/sides;ring.push(add(c,add(mul(q,Math.cos(a)*rad),mul(r,Math.sin(a)*rad))))}
      if(prev)for(let k=0;k<sides;k++)quad(mesh,prev[k],prev[(k+1)%sides],ring[(k+1)%sides],ring[k],.61+.43*(.5+.5*Math.sin(k*TAU/sides+.35)));
      prev=ring;
    }
  }
  function vines(growth,sep){
    let mesh=[];
    if(growth<.004)return mesh;
    for(let dir of [-1,1]){
      const s=dir,mirror=p=>[p[0]*s,p[1]+(s<0?.14*Math.sin(p[0]*1.6+.7):-.09*Math.sin(p[0]*2.1)),p[2]+.10*Math.sin(p[0]*1.3+s*.9)];
      // Limbs reach through the center before hooking toward each sweetheart.
      let p=[ [5.65,2.30,.05],[2.55,1.67,-.38],[1.74,1.27,-.25],[.94,1.12,.08],[.14,1.22,.17],[.07,1.41,.07],[.32+sep*.32,1.27,-.035] ].map(mirror);
      tube(mesh,p,.091,growth,.015,.80,s+3);
      let q=[[5.4,.03,.63],[2.08,.54,.53],[1.30,.79,.42],[.54,.92,.38],[.07,1.09,.25],[.32+sep*.47,1.23,.18]].map(mirror);
      tube(mesh,q,.109,growth,.14,.93,s+14);
      let t=[[5.7,3.55,-.78],[2.25,2.35,-.42],[1.67,1.85,.02],[.95,1.61,.18],[.24,1.43,.31],[.12,1.13,.22]].map(mirror);
      tube(mesh,t,.061,growth,.20,.995,s+29);
      // Subordinate twigs start only after the parent limb has reached them.
      for (const [root,phase,delta,idx] of [[p,.44,[.22,.42,-.19],0],[p,.66,[.12,.40,.14],1],[q,.36,[.32,-.39,.23],2],[q,.64,[.25,.35,.17],3],[t,.75,[.18,.38,-.13],4]]){
        let at=pathAt(root,idx===0?.43:idx===1?.70:idx===2?.35:idx===3?.68:.68);
        const twig=[at,add(at,[s*delta[0]*.4,delta[1]*.38,delta[2]*.35]),add(at,[s*delta[0],delta[1],delta[2]])];
        tube(mesh,twig,.037,growth,phase,Math.min(1,phase+.29),idx+s*5);
      }
      // Slender hooked fingers visibly encircle the shoulder, while the
      // camera can move to either side and see their true depth.
      let h=[[.10,1.19,-.06],[.28,1.17,-.19],[.48+sep*.42,1.16,-.17],[.65+sep*.44,1.31,-.07]].map(mirror);
      tube(mesh,h,.050,growth,.58,1,16+s);
    }
    return mesh;
  }
  function resize(){
    const r=stage.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.8,Math.sqrt(1000000/Math.max(1,r.width*r.height)));
    canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));gl.viewport(0,0,canvas.width,canvas.height);
  }
  let lastVisible=false,cachedVines=[],cacheGrowth=-1;
  function render({angle,growth,warp=0,opacity=1,pitch=0}){
    canvas.style.opacity=String(opacity);
    if(opacity<=.0001){lastVisible=false;return}
    const a=angle;
    // Literal circle in world coordinates, not a rotation of a static view.
    const radius=3.20,eye=[-Math.sin(a)*radius,1.67,-Math.cos(a)*radius];
    const target=[0,1.045+pitch*.15,0],forward=norm(sub(target,eye)),right=norm(cross([0,1,0],forward)),up=norm(cross(forward,right));
    gl.uniform3fv(un.eye,eye);gl.uniform3fv(un.forward,forward);gl.uniform3fv(un.right,right);gl.uniform3fv(un.up,up);gl.uniform1f(un.warp,warp);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    let shadow=[];quad(shadow,[-1.65,.014,-.79],[1.65,.014,-.79],[1.65,.014,.94],[-1.65,.014,.94]);gl.depthMask(false);draw(shadow,3);gl.depthMask(true);
    draw(bench,0);
    let sep=smooth(.17,.96,growth),spread=.41+sep*.72+warp*.06;
    if(Math.abs(growth-cacheGrowth)>.001||growth===1&&cacheGrowth!==1){cachedVines=new Float32Array(vines(growth,sep));cacheGrowth=growth;}
    draw(cachedVines,2);
    let turn=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))/PI*4;
    let k0=Math.min(3,Math.floor(turn)),k1=k0+1,blend=smooth(0,1,turn-k0);
    // Occlusion is governed by the projected depth. Sorting the translucent
    // paper fringe is supplemental; opaque interiors write to the depth buffer.
    let order=[{k:0,x:-spread,h:1.67},{k:1,x:spread,h:1.54}].sort((a,b)=>((b.x-eye[0])*forward[0])-((a.x-eye[0])*forward[0]));
    let r=[right[0],0,right[2]];
    for(let {k,x,h} of order){
      let z=.08+(k===0?-1:1)*(.055+sep*.19),center=[x,0,z];
      let width=k===0?1.13:1.04;
      let left=add(center,mul(r,-width/2)),rightp=add(center,mul(r,width/2));
      let bottom=.025,top=h;
      // A seated body cannot be a single flat plane through the bench.
      // Let the thighs and calves project forward of the seat in depth:
      // from the rear they disappear behind the backrest, but when the
      // audience reaches the front the adult legs are visibly in front.
      const radial=[-Math.sin(a),0,-Math.cos(a)];
      const reach=-Math.cos(a)*.55;
      function point(p,t){const d=reach*smooth(.46,.66,t);return [p[0]+radial[0]*d,mix(top,bottom,t),p[2]+radial[2]*d]}
      let v=[];
      for(let j=0;j<12;j++){
        let t0=j/12,t1=(j+1)/12;
        let a0=point(left,t0),b0=point(rightp,t0),a1=point(left,t1),b1=point(rightp,t1);
        push(v,a1,0,t1,1);push(v,b1,1,t1,1);push(v,b0,1,t0,1);
        push(v,a1,0,t1,1);push(v,b0,1,t0,1);push(v,a0,0,t0,1);
      }
      const flip=(view)=>view===0?0:view===4?1:(Math.sin(a)>0?1:0);
      draw(v,1,sprites[k][k0],sprites[k][k1],blend,flip(k0),flip(k1));
    }
    lastVisible=true;
  }
  resize();
  return {render,resize,remove:()=>canvas.remove()};
};
