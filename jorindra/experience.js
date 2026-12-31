(() => {
"use strict";
const $=id=>document.getElementById(id);
const main=$("experience"),stage=$("stage"),picture=$("overlook"),canvas=$("painting"),score=$("score"),opening=$("opening"),controls=$("controls"),pause=$("pause"),mute=$("mute"),status=$("status"),hint=$("lookHint");
const W=1672,H=941, PI=Math.PI, TAU=PI*2, release=100, reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,x)=>a+(b-a)*x;
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
let mode="opening",t=0,last=0,renderer=null,ready=false,idle,unlocked=false,yaw=0,pitch=0,targetYaw=0,targetPitch=0,drag=null,hintTimer,assetError=false,scoreError=false;
const storyWords=$("storyWords"),storyPassage=$("storyPassage");
const passages=[
 [0,"It was a lovely evening. The sunshine glanced between the tree-trunks of the dark green-wood, while the turtle-doves sang plaintively in the old beech-trees."],
 [26,"Yet Jorinda sat down in the sunshine, and could not help weeping and bewailing, while Joringel, too, soon became just as mournful. They both felt as miserable as if they had been going to die."],
 [57,"Half the sun still appeared above the mountain; half had sunk below."],
 [81,"Gazing round them, they found they had lost their way, and did not know how they should find the path home."]
];
const castlePassage="Joringel peered into the bushes and saw the old walls of the castle quite close to them; he was terror-struck, and became pale as death.";
let displayedPassage="",hasLooked=false,lastAdvance=-Infinity;
const advanceButton=$("advance"), nextBeats=[26,57,81,100];
function updatePassage(){
 let next="";
 if(mode!=="ended"&&warpAt===null){
   if(locked)next=castlePassage;
   else if(!hasLooked){
     next=passages[0][1];for(const [at,words] of passages)if(t>=at)next=words;
   }
 }
 if(next!==displayedPassage){
   displayedPassage=next;storyPassage.textContent=next;
   storyWords.classList.toggle("visible",!!next);
 }
}
function beganLooking(){if(!hasLooked){hasLooked=true;updatePassage();hint.classList.remove("visible")}}
let lastPaint=null,theatre=null,growth=0,travel=0,energy=0,velocity=0,locked=false,lockAt=0,lockFrom=0,lockAim=0,entryAt=null;
let whirlpool=null,warpAt=null,warpDone=false,castleReady=false,scoreLoopStart=64;
const castleTarget=$("castleTarget"),veil=$("veil");
const query=new URLSearchParams(location.search),embedded=query.has("embedded")&&window.parent!==window;
let pageStartRequested=query.has("autoplay"),audioBlocked=false;
function playScore(){
  if(scoreError||warpDone||score.muted)return;
  score.play().then(()=>{audioBlocked=false;buttons()}).catch(error=>{
    if(error?.name==="NotAllowedError"){audioBlocked=true;score.muted=true;buttons();showControls()}
    else if(error?.name!=="AbortError")scoreError=true;
  });
}
window.startFromStory=()=>{
  pageStartRequested=true;opening.classList.add("dismissed");
  if(ready){renderer?.resize();theatre?.resize();paint(t,true);start()}
};
window.resetFromStory=()=>{pageStartRequested=false;audioBlocked=false;reset()};
if(embedded||pageStartRequested)opening.classList.add("dismissed");

const orbitMinTravel=1.25*TAU, orbitMinTime=9, warpDuration=reduced?2:5;
const asset={overlook:picture};
const load=(name)=>new Promise((res,rej)=>{let im=new Image();im.onload=()=>{asset[name]=im;res()};im.onerror=rej;im.src="assets/"+name+".webp"});
function createRenderer(){
 const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});if(!gl)return null;
 const vs=`attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=vec2(p.x*.5+.5,.5-p.y*.5);}`;
 const fs=`
 precision mediump float; varying vec2 uv;
 uniform sampler2D original,lefttex,righttex,castle,blank;
 uniform float zoom,lens,dusk,transition,yaw,pitch,pan;
 const float PI=3.14159265359;
 const float aspect=1.776833;
 float angle(float a){return atan(sin(a),cos(a));}
 vec2 coords(float a,float h,float center){float d=angle(a-center);return vec2(.5+.5*tan(d)/1.35,.5+h/(1.35/aspect));}
 float weight(float a,float center){return 1.-smoothstep(.62,.96,abs(angle(a-center)));}
 vec3 grade(vec3 c,vec2 p,float special){
   float lum=dot(c,vec3(.2126,.7152,.0722));float twilight=smoothstep(.08,1.,dusk);
   // Crush shadows into the deep brown of paper-cut theatre, while the sky
   // and distant mountains keep their legibility and the last amber light.
   float foreground=smoothstep(.55,.98,p.y);
   vec3 cool=mix(c,vec3(lum)*vec3(.85,.95,1.12),twilight*.42);
   cool*=mix(1.,.46+.18*smoothstep(.23,.8,lum),twilight);
   float darks=(1.-smoothstep(.065,.40,lum))*twilight;
   cool=mix(cool,vec3(.016,.015,.019),darks*(.65+.29*foreground));
   cool*=1.-foreground*dusk*.39;
   cool*=1.+special*.16*dusk;
   return cool;
 }
 void main(){
   vec3 c; vec2 coord;
   if(pan<.999){
      vec2 focus=vec2(.486,.563);
      vec2 camera=mix(vec2(.5),focus,smoothstep(1.,2.,zoom));
      coord=camera+(uv-.5)/zoom;vec2 d=coord-focus;vec2 metric=d*vec2(aspect,1.);
      float local=exp(-dot(metric,metric)/(.155*.155));
      vec2 s=focus+d*(vec2(1.)-vec2(.56,.34)*lens*local);
      vec3 a=texture2D(original,s).rgb;
      c=grade(a,s,0.);
      float lum=dot(a,vec3(.2126,.7152,.0722));
      // Make the original figures become ink-dark by grading the same pixels,
      // not by fading into a second, differently shaped painting.
      float couple=smoothstep(.355,.41,s.x)*(1.-smoothstep(.595,.64,s.x))*smoothstep(.405,.46,s.y)*(1.-smoothstep(.687,.76,s.y));
      float ink=couple*(1.-smoothstep(.11,.40,lum))*transition;
      c=mix(c,vec3(.008,.008,.009),ink*.91);
      c*=1.-.14*lens*smoothstep(.032,.25,length(metric));
   } else { c=vec3(0.); }
   if(pan>.001){
      float a=yaw+atan((uv.x-.5)*2.7);
      float h=((uv.y-.5)*(1.-abs(pitch)*.7)+pitch*.35)*1.35/aspect;
      vec2 q0=coords(a,h,0.);vec2 q1=coords(a,h,PI*.5);vec2 q2=coords(a,h,PI);vec2 q3=coords(a,h,-PI*.5);
      float w0=weight(a,0.);float w1=weight(a,PI*.5);float w2=weight(a,PI);float w3=weight(a,-PI*.5);
      vec3 c0=grade(texture2D(blank,clamp(q0,0.,1.)).rgb,q0,0.);
      vec3 c1=grade(texture2D(righttex,clamp(q1,0.,1.)).rgb,q1,0.);
      vec3 c2=grade(texture2D(castle,clamp(q2,0.,1.)).rgb,q2,1.);
      vec3 c3=grade(texture2D(lefttex,clamp(q3,0.,1.)).rgb,q3,0.);
      vec3 orbitColor=(c0*w0+c1*w1+c2*w2+c3*w3)/max(.01,w0+w1+w2+w3);
      // The scene edges become the darkness beneath the canopy.
      float seam=abs(sin(a*2.));orbitColor*=1.-.19*pow(seam,12.);
      float glow=exp(-dot((uv-vec2(.5,.60))*vec2(1.3,1.),(uv-vec2(.5,.60))*vec2(1.3,1.))/.11);
      orbitColor=orbitColor*(1.+.17*glow)+vec3(.017,.016,.017)*glow;
      float side=sin(yaw)*sin(yaw);
      orbitColor=mix(orbitColor,vec3(.165,.15,.135),glow*side*.43);
      c=mix(c,orbitColor,pan);
      c*=1.-.14*4.*pan*(1.-pan)*smoothstep(.4,.86,uv.y);
   }
   float vignette=smoothstep(.21,.72,length((uv-.5)*vec2(1.,.85)));
   c*=1.-vignette*(.12+.13*dusk);
   gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const geom=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,geom);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);let p=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
 let textures={};for(const [i,[name,source]] of [["original",asset.overlook],["lefttex",asset.left],["righttex",asset.right],["castle",asset.castle],["blank",asset.blank]].entries()){
  let tex=gl.createTexture();textures[name]={tex,i};gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.uniform1i(gl.getUniformLocation(program,name),i);
 }
 const un={};for(let k of ["zoom","lens","dusk","transition","yaw","pitch","pan"])un[k]=gl.getUniformLocation(program,k);
 function resize(){const rect=stage.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.7,Math.sqrt(1300000/Math.max(rect.width*rect.height,1)));canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));gl.viewport(0,0,canvas.width,canvas.height)}
 function render(params){for(let k in un)gl.uniform1f(un[k],params[k]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 resize();return {resize,render};
}
let fallback=null;
function fallbackRender(params){
 if(!fallback){fallback=document.createElement("canvas");fallback.width=W;fallback.height=H;fallback.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:2";stage.appendChild(fallback)}
 let g=fallback.getContext("2d");g.clearRect(0,0,W,H);g.filter=`brightness(${1-params.dusk*.46}) saturate(${1-params.dusk*.36})`;
 if(!params.pan){let z=params.zoom,x=(W-W*z)*.486,y=(H-H*z)*.563;g.drawImage(asset.overlook,x,y,W*z,H*z);}
 else{let n=((params.yaw/PI*2)%4+4)%4,i=Math.floor(n),f=n-i,imgs=[asset.blank,asset.right,asset.castle,asset.left];g.drawImage(imgs[i],-f*W,0,W,H);g.drawImage(imgs[(i+1)%4],(1-f)*W,0,W,H)}
 g.filter="none";
}
function paint(time,force=false){
 if(!ready)return;
 if(whirlpool&&warpAt!==null){
   const p=clamp((time-warpAt)/warpDuration);
   whirlpool.render(p);
   if(p>=1&&!warpDone){
     warpDone=true;mode="ended";score.pause();controls.hidden=true;window.siteAnalyticsEvent?.("jorinda-finish");
     status.textContent="Returning to the story.";
     // Let the final dark warp frame paint before leaving the scene.
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       if(warpDone&&mode==="ended"){if(embedded)window.parent.postMessage({type:"jorinda-return"},location.origin);else location.replace("../jorindra-story.html#story-continues");}
     }));
   }
   return;
 }
 // An orbit only begins once the audience actually turns. In the close-up
 // there is no matching-cutout crossfade, no frame-shaped stepping, and no
 // pose change. The first moving turn dissolves spatial layers slowly.
 let pan=entryAt===null?0:smooth(0,2.6,time-entryAt);
 let close=smooth(3,76,time)*(1-smooth(81,98,time));
 let night=smooth(5,85,time);
 let transition=smooth(45,92,time);
 const params={zoom:reduced?1:1+1.98*close,lens:reduced?0:smooth(25,76,time)*(1-smooth(81,98,time)),dusk:night,transition,yaw:wrap(yaw),pitch,pan};
 const snapshot=[...Object.values(params),growth];
 if(!force&&lastPaint&&snapshot.every((v,i)=>Math.abs(v-lastPaint[i])<.00010))return;
 lastPaint=snapshot;
 if(renderer)renderer.render(params);else fallbackRender(params);
 theatre?.render({angle:yaw,growth,warp:0,opacity:pan,pitch});
}
async function prepare(){try{await Promise.all([picture.complete&&picture.naturalWidth?Promise.resolve():new Promise((res,rej)=>{picture.onload=res;picture.onerror=rej}),...["empty","figures","left","right","castle","blank","adult-front-atlas","adult-side-atlas"].map(load)]);ready=true;try{renderer=createRenderer()}catch(e){console.warn(e);renderer=null}if(renderer)canvas.classList.add("ready");try{theatre=window.createOrbitTheatre(stage,asset,W,H)}catch(e){console.warn("Spatial foreground not available",e)}paint(0,true);$("begin").disabled=false;if(pageStartRequested)start();}catch(e){assetError=true;opening.classList.remove("dismissed");$("begin").textContent="Reload to begin";$("begin").disabled=false;status.textContent="Some artwork could not be loaded."}}
$("begin").disabled=true;prepare();
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();renderer=null;canvas.classList.remove("ready");paint(t,true)});
canvas.addEventListener("webglcontextrestored",()=>{try{renderer=createRenderer();fallback?.remove();fallback=null;canvas.classList.add("ready");paint(t,true)}catch(e){}});
window.addEventListener("resize",()=>{renderer?.resize();theatre?.resize();paint(t,true)});
function showControls(){if(mode==="opening"||mode==="ended")return;controls.hidden=false;controls.classList.add("visible");clearTimeout(idle);if(mode==="playing"&&!audioBlocked)idle=setTimeout(()=>{if(!controls.contains(document.activeElement))controls.classList.remove("visible")},2700)}
function buttons(){pause.classList.toggle("playing-paused",mode==="paused");pause.setAttribute("aria-label",mode==="paused"?"Resume":"Pause");pause.title=mode==="paused"?"Resume":"Pause";mute.classList.toggle("muted",score.muted);mute.setAttribute("aria-label",score.muted?"Unmute sound":"Mute sound");mute.title=score.muted?"Unmute sound":"Mute sound"}
function start(){if(assetError){location.reload();return}if(!ready||mode==="playing")return;if(mode==="opening"){window.siteAnalyticsEvent?.("jorinda-start");t=0;score.currentTime=0;try{score.volume=1}catch(e){}opening.classList.add("dismissed")}mode="playing";updatePassage();last=performance.now();if(!warpDone&&!scoreError)playScore();showControls();buttons();status.textContent="The experience has begun. Tap or press A to advance.";updateAdvance()}
function stop(){if(mode!=="playing")return;mode="paused";score.pause();buttons();showControls();status.textContent="Paused";updateAdvance()}
function toggle(){if(mode==="playing")stop();else if(mode==="paused")start()}
function unlock(){if(unlocked)return;unlocked=true;stage.classList.add("free");hint.textContent="Drag to look around, or tap to continue";stage.setAttribute("aria-label","A mountain overlook at twilight. Drag or use the left and right arrow keys to circle around the lovers.");status.textContent="You can now circle around the lovers. Drag, or use the left and right arrow keys.";hint.classList.add("visible");clearTimeout(hintTimer)}
function reset(){growth=travel=energy=velocity=0;locked=false;lockAt=lockFrom=lockAim=0;entryAt=null;castleReady=false;warpAt=null;warpDone=false;whirlpool?.remove();whirlpool=null;castleTarget.hidden=true;veil.style.opacity=0;score.pause();score.currentTime=0;try{score.volume=1}catch(e){};mode="opening";t=0;lastAdvance=-Infinity;hasLooked=false;updatePassage();yaw=pitch=targetYaw=targetPitch=0;unlocked=false;drag=null;stage.classList.remove("free","dragging","locked","warping");stage.setAttribute("aria-label","Two young lovers sit very still on a bench, looking into a mountain valley at sunset.");hint.textContent="Drag left or right to look around";hint.classList.remove("visible");clearTimeout(hintTimer);opening.classList.remove("dismissed");controls.hidden=true;updateAdvance();paint(0,true)}
function lockCastle(castle=PI+TAU*Math.round((yaw-PI)/TAU)){
 locked=true;lockAt=t;lockFrom=yaw;lockAim=castle;entryAt??=t-2.6;
 beganLooking();drag=null;stage.classList.remove("free","dragging");stage.classList.add("locked");
 hint.classList.remove("visible");status.textContent="The castle holds the view.";
}
function updateAdvance(){
 const visible=mode==="playing"&&!warpDone&&warpAt===null;
 advanceButton.hidden=!visible;
 if(visible){const label=locked?"Enter castle":unlocked?"Continue":"Next", span=advanceButton.querySelector("span");if(span.textContent!==label)span.textContent=label;}
}
function advance(){
 if(mode!=="playing"||warpDone||warpAt!==null||performance.now()-lastAdvance<160)return;
 lastAdvance=performance.now();
 if(!unlocked){t=nextBeats.find(at=>at>t+.1)??release;if(t>=release)unlock();updatePassage();paint(t,true);}
 else if(!locked){lockCastle();updatePassage();paint(t,true);}
 else if(castleReady)enterCastle();
 else {t=Math.max(t,lockAt+1.5);yaw=lockAim;castleReady=true;paint(t,true);enterCastle();}
 updateAdvance();showControls();
}
function enterCastle(){
 if(!castleReady||warpAt!==null||mode!=="playing")return;
 castleTarget.hidden=true;castleReady=false;hint.classList.remove("visible");clearTimeout(hintTimer);
 stage.classList.add("warping");
 // Draw both buffers now, then freeze them into a single optical image
 // while they are still available for the capture in this task.
 paint(t,true);
 try{whirlpool=window.createWhirlpool(stage,renderer?canvas:(fallback||picture),document.getElementById("orbitForeground"),reduced);whirlpool.render(0);}
 catch(e){console.warn("Whirlpool fallback",e);whirlpool={render(p){veil.style.opacity=String(p)},remove(){veil.style.opacity=0}}}
 warpAt=t;updatePassage();status.textContent="The enchanted world dissolves.";
 showControls();
}
function tick(now){
 let dt=clamp((now-last)/1000,0,1.0);last=now;
 if(mode==="playing"){
  // The original visual timeline runs faster, independently of the score.
  if(t<release)t=Math.min(release,t+dt*2.65);else t+=dt;
  if(t>=release)unlock();
 }
 if(unlocked&&mode==="playing"&&warpAt===null){
  if(!locked){
   let previous=yaw,age=t-release;
   let difference=targetYaw-yaw;
   if(entryAt===null&&Math.abs(difference)>.001)entryAt=t;
   let entry=entryAt===null?0:smooth(0,2.6,t-entryAt);
   let maxRate=mix(.46,2.65,entry);
   yaw+=clamp(difference*(1-Math.exp(-dt*7)),-dt*maxRate,dt*maxRate);
   pitch=mix(pitch,targetPitch,1-Math.exp(-dt*8));
   // A little movement, like a leaf slowly unfurling, is hard to notice.
   // Speed adds a *nonlinear* force to the enchantment. Reversals contribute,
   // because attempts to escape the event cannot undo it.
   let arc=Math.abs(yaw-previous);
   travel+=arc;
   let speed=dt>.0001?arc/dt:0;
   velocity=mix(velocity,speed,1-Math.exp(-dt*6));
   let panic=clamp(velocity/2.25);
   let stealth=smooth(3,17,age);
   energy=clamp(energy+dt*(.0015+.006*stealth)+arc*(.034+.088*panic*panic)*(.25+.75*stealth),0,1.45);
   let cap=(.09+.91*smooth(TAU*.18,TAU*1.15,travel))*smooth(1,9,age);
   const slowCreep=smooth(3,18,age)*(.09+.53*smooth(TAU*.2,TAU*1.3,travel));
   const desired=Math.min(1,cap,Math.max(energy,slowCreep));
   growth=Math.max(growth,mix(growth,desired,1-Math.exp(-dt*mix(1.25,4.8,panic))));
   // Let the audience complete several circles. Even when ready, surrender
   // control only when the actual direction next aligns with the castle.
   let castle=PI+TAU*Math.round((yaw-PI)/TAU);
   let crossing=(previous-castle)*(yaw-castle)<=0;
   if(travel>=orbitMinTravel&&age>=orbitMinTime&&growth>=.60&&(Math.abs(yaw-castle)<.13||crossing)){lockCastle(castle)}
  }else{
   yaw=mix(lockFrom,lockAim,smooth(0,1.5,t-lockAt));
   pitch=mix(pitch,0,1-Math.exp(-dt*5));
   growth=Math.max(growth,mix(growth,1,1-Math.exp(-dt*1.9)));
   if(t-lockAt>=1.25&&!castleReady){
     castleReady=true;castleTarget.hidden=false;hint.textContent="Touch the castle";hint.classList.add("visible");
     clearTimeout(hintTimer);
     status.textContent="The castle holds the view. Select the castle to enter.";
   }
  }
 }
 if(mode==="playing"&&warpAt!==null&&!warpDone){
   try{score.volume=1-smooth(0,warpDuration,t-warpAt)*.92}catch(e){}
 }
 updatePassage();
 updateAdvance();
 if(mode!=="opening")paint(t);
 requestAnimationFrame(tick)
}
castleTarget.addEventListener("click",enterCastle);
$("begin").addEventListener("click",()=>{$("begin").blur();start()});
pause.addEventListener("click",()=>{toggle();pause.blur()});
mute.addEventListener("click",()=>{score.muted=!score.muted;if(!score.muted&&mode==="playing"){audioBlocked=false;try{score.currentTime=Math.min(t/2.65,score.duration||t)}catch(_){}playScore()}buttons();mute.blur();showControls()});
$("reset").addEventListener("click",()=>{reset();if(embedded||query.has("autoplay"))start();else $("begin").focus({preventScroll:true})});
$("full").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await main.requestFullscreen?.()}catch(e){}$("full").blur();showControls()});if(!main.requestFullscreen)$("full").hidden=true;
stage.addEventListener("pointerdown",e=>{if(!unlocked||locked||mode!=="playing")return;if(e.target.closest("button")||!e.isPrimary||e.button!==0)return;drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,id:e.pointerId};stage.setPointerCapture(e.pointerId);stage.classList.add("dragging");e.preventDefault()});
stage.addEventListener("pointermove",e=>{if(!drag||locked||mode!=="playing"||e.pointerId!==drag.id)return;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>10)beganLooking();else if(!hasLooked)return;let w=stage.clientWidth;targetYaw=clamp(targetYaw-(e.clientX-drag.x)*5.9/w,yaw-TAU*.95,yaw+TAU*.95);drag.x=e.clientX;drag.y=e.clientY});
const endDrag=()=>{drag=null;stage.classList.remove("dragging")};stage.addEventListener("pointerup",endDrag);stage.addEventListener("pointercancel",endDrag);stage.addEventListener("lostpointercapture",endDrag);
let tap=null;
main.addEventListener("pointerdown",e=>{showControls();if(e.isPrimary&&e.button===0&&!e.target.closest("button"))tap={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}});
main.addEventListener("pointermove",e=>{showControls();if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)tap.moved=true});
main.addEventListener("pointerup",e=>{if(tap?.id!==e.pointerId)return;const stationary=!tap.moved&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=10;tap=null;if(stationary&&!e.target.closest("button"))advance()});
main.addEventListener("pointercancel",()=>{tap=null});
advanceButton.addEventListener("click",()=>{advance();advanceButton.blur()});
document.addEventListener("keydown",e=>{if(mode==="opening"||e.target.tagName==="BUTTON")return;if(e.key==="Enter"||e.key.toLowerCase()==="a"){e.preventDefault();if(!e.repeat)advance()}else if(e.code==="Space"){e.preventDefault();toggle()}else if(e.key.toLowerCase()==="m"){score.muted=!score.muted;buttons()}else if(unlocked&&!locked&&mode==="playing"&&["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();if(e.key==="ArrowLeft")targetYaw=Math.max(yaw-TAU*.95,targetYaw-.30);if(e.key==="ArrowRight")targetYaw=Math.min(yaw+TAU*.95,targetYaw+.30);beganLooking()}showControls()});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&mode==="playing")stop()});score.addEventListener("error",()=>{scoreError=true});score.addEventListener("ended",()=>{if(mode==="playing"&&!warpDone&&score.duration>scoreLoopStart+5){score.currentTime=scoreLoopStart;score.play().catch(()=>{scoreError=true})}});document.addEventListener("fullscreenchange",()=>{let msg=document.fullscreenElement?"Exit fullscreen":"Enter fullscreen";$("full").setAttribute("aria-label",msg);$("full").title=msg;renderer?.resize();theatre?.resize();paint(t,true)});
requestAnimationFrame(tick);
})();
