// The jar has a fixed capacity. Excess marbles spill and keep piling down the page.
(() => {
  'use strict';
  const svgNS='http://www.w3.org/2000/svg', radius=7.6;
  const palette=['blue','amber','green','rose','teal','violet'];
  const random=seed=>{
    let v=(seed+1)*2654435761>>>0;
    v^=v>>>16;v=Math.imul(v,2246822507);v^=v>>>13;
    return (v>>>0)/4294967296;
  };
  function decorate(p,i) {
    return {x:p.x+(random(i*3)-.5)*radius*.23,
      y:p.y+(random(i*3+1)-.5)*radius*.14,
      r:radius*(.94+random(i*3+2)*.06),
      color:palette[Math.floor(random(i+1000)*palette.length)]};
  }
  const slots=[];
  for(let row=0;;row++){
    const y=214-radius-row*radius*1.73;
    if(y<44+radius)break;
    const half=y<64?50:y<85?50+(y-64)*.45:63;
    const step=radius*2.04;
    const cols=Math.floor(2*half/step);
    const layer=[];
    for(let j=0;j<cols;j++)layer.push({x:90+(j-(cols-1)/2)*step+(row%2?radius*.25:-radius*.25),y});
    layer.sort((a,b)=>Math.abs(a.x-90)-Math.abs(b.x-90));
    slots.push(...layer);
  }
  const capacity=slots.length;
  const spillSlots=[{x:8,y:230},{x:172,y:233},{x:8,y:214},{x:172,y:216}];
  const columns=11, rowsPerChunk=40, perChunk=columns*rowsPerChunk;
  function marbleLayout(total) {
    return slots.slice(0,Math.min(total,capacity)).map(decorate);
  }
  function spillLayout(total) {
    return spillSlots.slice(0,Math.max(0,Math.min(4,total-capacity))).map((p,i)=>decorate(p,capacity+i));
  }
  function overflowLayout(start,count) {
    // Stable marbles laid in successive rows; no total-sized allocation.
    return Array.from({length:count},(_,i)=>{
      const j=start+i, row=Math.floor(i/columns), col=i%columns;
      const x=90+(col-(columns-1)/2)*15.5+(row%2?radius*.5:-radius*.5), y=radius+row*radius*1.73;
      return decorate({x,y},capacity+4+j);
    });
  }
  function circle(p) {
    const c=document.createElementNS(svgNS,'circle');
    c.setAttribute('cx',p.x.toFixed(2));c.setAttribute('cy',p.y.toFixed(2));
    c.setAttribute('r',p.r.toFixed(2));c.setAttribute('fill','url(#marble-'+p.color+')');
    c.setAttribute('stroke','#24353e');c.setAttribute('stroke-opacity','.27');c.setAttribute('stroke-width','.65');
    return c;
  }
  function draw(figure,total,added) {
    if (figure.dataset.total===String(total)) return;
    figure.dataset.total=String(total);
    let group=figure.querySelector('#marble-heap'),spill=figure.querySelector('#marble-spill'),overflow=figure.querySelector('#marble-overflow');
    if(figure._marbleObserver)figure._marbleObserver.disconnect();
    group.replaceChildren();spill?.replaceChildren();overflow?.replaceChildren();
    const inside=marbleLayout(total);
    inside.forEach((p,i)=>{
      const c=circle(p);
      if(added&&total<=capacity&&i===inside.length-1){c.setAttribute('class','marble-drop');c.style.setProperty('--drop',(38-p.y)+'px');}
      group.appendChild(c);
    });
    spillLayout(total).forEach(p=>spill?.appendChild(circle(p)));
    const extra=Math.max(0,total-capacity-4);
    if(overflow&&extra>0){
      let loaded=0;
      const sentinel=document.createElement('div');sentinel.className='marble-sentinel';
      function loadChunk(){
        const count=Math.min(perChunk,extra-loaded);
        if(count<=0)return;
        const svg=document.createElementNS(svgNS,'svg');
        const height=radius*2+(Math.ceil(count/columns)-1)*radius*1.73;
        svg.setAttribute('viewBox','0 0 180 '+height);svg.setAttribute('aria-hidden','true');
        overflowLayout(loaded,count).forEach(p=>svg.appendChild(circle(p)));
        overflow.insertBefore(svg,sentinel.parentNode===overflow?sentinel:null);
        loaded+=count;
        if(loaded>=extra){sentinel.remove();figure._marbleObserver?.disconnect();}
      }
      overflow.appendChild(sentinel);loadChunk();
      if(loaded<extra){
        if('IntersectionObserver' in window){
          figure._marbleObserver=new IntersectionObserver(entries=>{
            if(entries.some(e=>e.isIntersecting)){
              figure._marbleObserver.unobserve(sentinel);loadChunk();
              if(loaded<extra)figure._marbleObserver.observe(sentinel);
            }
          },{rootMargin:'400px'});
          figure._marbleObserver.observe(sentinel);
        }else{
          const more=document.createElement('button');
          more.className='button';more.type='button';more.textContent='More marbles';
          more.addEventListener('click',()=>{loadChunk();if(loaded>=extra)more.remove();});
          overflow.appendChild(more);
        }
      }
    }
    figure.querySelector('figcaption').textContent=new Intl.NumberFormat().format(total);
    figure.removeAttribute('data-unavailable');
  }
  if(typeof module!=='undefined')module.exports={marbleLayout,spillLayout,overflowLayout,capacity,perChunk};
  if(typeof window!=='undefined') {
    window.drawMarbleJar=draw;
    const figure=document.querySelector('#visitor-jar');
    const button=figure?.querySelector('.jar-toggle');
    const popup=figure?.querySelector('figcaption');
    if(button&&popup) {
      function toggle(open) {popup.hidden=!open;button.setAttribute('aria-expanded',String(open));}
      button.addEventListener('click',()=>toggle(popup.hidden));
      document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false);});
      document.addEventListener('pointerdown',e=>{if(!figure.contains(e.target))toggle(false);});
    }
  }
})();
