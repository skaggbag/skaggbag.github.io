/* The click captures the completed tableau. A single shader distorts the
   composited painting and three-dimensional foreground together, rather than
   pushing the castle forward while the actors remain unaffected. */
window.createWhirlpool = function(stage,background,foreground,reduced){
  const snap=document.createElement("canvas");
  snap.width=Math.max(640,background.width||Math.round(stage.clientWidth*devicePixelRatio));
  snap.height=Math.round(snap.width*941/1672);
  const sc=snap.getContext("2d",{alpha:false});
  sc.fillStyle="#111510";sc.fillRect(0,0,snap.width,snap.height);
  sc.drawImage(background,0,0,snap.width,snap.height);
  if(foreground)sc.drawImage(foreground,0,0,snap.width,snap.height);
  let canvas=document.createElement("canvas");canvas.id="whirlpool";canvas.setAttribute("aria-hidden","true");
  canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none";
  canvas.width=snap.width;canvas.height=snap.height;
  stage.appendChild(canvas);
  const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false});
  if(!gl){
    const ctx=canvas.getContext("2d",{alpha:false});
    return {render(p){ctx.fillStyle="#101411";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=1-p;ctx.save();ctx.translate(canvas.width*.53,canvas.height*.33);if(!reduced){ctx.rotate(p*3.14);ctx.scale(1-p*.76,1-p*.76)}ctx.drawImage(snap,-canvas.width*.53,-canvas.height*.33);ctx.restore();ctx.globalAlpha=1;},remove(){canvas.remove()}};
  }
  const vs=`attribute vec2 pos;varying vec2 uv;void main(){gl_Position=vec4(pos,0.,1.);uv=vec2(.5+pos.x*.5,.5-pos.y*.5);}`;
  const fs=`
  precision highp float;
  varying vec2 uv;uniform sampler2D scene;uniform float progress;uniform float reduced;
  const float aspect=1.776833;
  const float PI=3.14159265;
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  void main(){
    float p=clamp(progress,0.,1.);
    vec2 eye=vec2(.535,.335);
    // Tightening circular currents. Initially the tower barely moves, then
    // the entire spatial composition is pulled through the vortex's mouth.
    vec2 d=(uv-eye)*vec2(aspect,1.);
    float r=length(d);
    float turn=pow(smoothstep(.02,.89,p),1.36);
    float inner=pow(max(0.,1.-r/1.33),1.42);
    float twist=turn*(1.60+10.7*inner);
    float spiral=1.+2.7*pow(smoothstep(.27,.98,p),2.9);
    float ripple=.035*sin(r*40.-p*22.)*sin(PI*p)*turn;
    vec2 q=rot((1.-reduced)*twist)*d*(1.+ripple);
    q*=mix(spiral,1.,reduced);
    vec2 sampleAt=eye+q/vec2(aspect,1.);
    float edge=min(min(sampleAt.x,1.-sampleAt.x),min(sampleAt.y,1.-sampleAt.y));
    vec3 ink=vec3(.035,.044,.035);
    vec3 col=texture2D(scene,clamp(sampleAt,0.,1.)).rgb;
    col=mix(ink,col,smoothstep(-.015,.025,edge+(1.-p)*.022));
    // The vortex darkens from the core outward, like an iris closing.
    float core=smoothstep(.36,.91,p)*(1.-smoothstep(.02,.18+1.17*p,r));
    col*=1.-core*.80;
    float fade=smoothstep(.73,1.,p);
    col=mix(col,ink,fade);
    gl_FragColor=vec4(col,1.);
  }`;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(pr,"pos");gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,snap);
  gl.uniform1i(gl.getUniformLocation(pr,"scene"),0);gl.uniform1f(gl.getUniformLocation(pr,"reduced"),reduced?1:0);let u=gl.getUniformLocation(pr,"progress");gl.viewport(0,0,canvas.width,canvas.height);
  let last=-1;
  return {render(progress){if(Math.abs(progress-last)<.0001)return;last=progress;gl.uniform1f(u,progress);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);},remove(){canvas.remove();gl.deleteTexture(tex);gl.deleteProgram(pr);gl.deleteBuffer(buffer)}};
};
