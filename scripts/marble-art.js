// A deterministic heap so every reader sees the same marbles at the same total.
(() => {
  'use strict';
  const svgNS = 'http://www.w3.org/2000/svg';
  const palette = ['blue','amber','green','rose','teal','violet'];
  const random = seed => {
    let v = (seed + 1) * 2654435761 >>> 0;
    v ^= v >>> 16;
    v = Math.imul(v, 2246822507);
    v ^= v >>> 13;
    return (v >>> 0) / 4294967296;
  };
  // The jar has a finite capacity. At high totals, use finer marbles, then a full jar.
  function marbleLayout(total) {
    let radius = 7.6, places = [];
    function slots(r) {
      const result = [];
      const stepY = r * 1.73, stepX = r * 2.04;
      for (let row = 0; ; row++) {
        const y = 214 - r - row * stepY;
        if (y < 65 + r) break;
        const halfWidth = y < 85 ? 49 + (y - 64) * .45 : 63;
        const columns = Math.floor((2 * halfWidth) / stepX);
        const layer = [];
        for (let col = 0; col < columns; col++) {
          const x = 90 + (col - (columns - 1)/2) * stepX +
            (row % 2 ? r * .28 : -r * .28);
          layer.push({x,y});
        }
        layer.sort((a,b) => Math.abs(a.x - 90) - Math.abs(b.x - 90));
        result.push(...layer);
      }
      return result;
    }
    places = slots(radius);
    // Stay at a given scale for as long as possible, then choose finer marbles.
    while (total > places.length && radius > 3.4) {
      radius = Math.max(3.4, radius - .35);
      places = slots(radius);
    }
    return places.slice(0,total).map((p,i) => ({
      x:p.x + (random(i*3)-.5)*radius*.36,
      y:p.y + (random(i*3+1)-.5)*radius*.19,
      r:radius*(.93+random(i*3+2)*.08),
      color:palette[Math.floor(random(i+1000)*palette.length)]
    }));
  }

  function draw(figure, total, added) {
    const group = figure.querySelector('#marble-heap');
    group.replaceChildren();
    const positions = marbleLayout(total);
    positions.forEach((p,i) => {
      const marble = document.createElementNS(svgNS,'circle');
      marble.setAttribute('cx', p.x.toFixed(2));
      marble.setAttribute('cy', p.y.toFixed(2));
      marble.setAttribute('r', p.r.toFixed(2));
      marble.setAttribute('fill', 'url(#marble-' + p.color + ')');
      marble.setAttribute('stroke','#24353e');
      marble.setAttribute('stroke-opacity','.27');
      marble.setAttribute('stroke-width','.65');
      if (added && i === positions.length - 1 && total <= positions.length) {
        marble.setAttribute('class','marble-drop');
        marble.style.setProperty('--drop', (38 - p.y) + 'px');
      }
      group.appendChild(marble);
    });
    figure.querySelector('figcaption').textContent =
      new Intl.NumberFormat().format(total) + (total === 1 ? ' visit' : ' visits');
    figure.querySelector('svg').setAttribute('aria-label','Glass jar representing '+total+' website visits.');
    figure.removeAttribute('data-unavailable');
  }
  if (typeof module !== 'undefined') module.exports = {marbleLayout};
  if (typeof window !== 'undefined') window.drawMarbleJar = draw;
})();
