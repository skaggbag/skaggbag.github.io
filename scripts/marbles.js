// One qualified visit per anonymous browser session (30 minutes idle).
// The session is shared across tabs and no IP, identity, or fingerprint is collected.
(() => {
  'use strict';
  const WINDOW = 30 * 60 * 1000;
  const valid = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
  const active = (s, now) => s && valid(s.id) && Number.isFinite(s.lastActive) &&
    now >= s.lastActive && now - s.lastActive < WINDOW;
  function selectSession(previous, now, createId) {
    return active(previous, now)
      ? {...previous,lastActive:now}
      : {id:createId(),lastActive:now,counted:false};
  }
  if (typeof module !== 'undefined') { module.exports = {selectSession,active,WINDOW}; return; }
  if (!['www.johnskaggs.me','johnskaggs.me'].includes(location.hostname) || window.parent !== window) return;
  const api = 'https://johnskaggs-marble-jar.johnskaggs.workers.dev/visits';
  const key = 'johnskaggs.marble-visit-v2';
  const jar = document.querySelector('#visitor-jar');
  const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
  const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');
  let testing = new URLSearchParams(location.search).get('jar-test') === '1';
  try {
    if (testing) sessionStorage.setItem('johnskaggs.marble-test','1');
    testing ||= sessionStorage.getItem('johnskaggs.marble-test') === '1';
  } catch {}
  const notHuman = testing || navigator.webdriver ||
    /bot|crawler|spider|headless|preview|facebookexternalhit|slackbot|discordbot/i.test(navigator.userAgent || '');
  const read = () => JSON.parse(localStorage.getItem(key) || 'null');
  const save = s => localStorage.setItem(key,JSON.stringify(s));
  const render = result => {
    if (jar && typeof window.drawMarbleJar === 'function') {
      window.drawMarbleJar(jar,result.total,result.added === true);
    }
  };
  const request = async options => {
    const response=await fetch(api,{...options,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('counter unavailable');
    const result=await response.json();
    if (!Number.isSafeInteger(result.total)||result.total<0) throw new Error('invalid count');
    render(result);
    return result;
  };
  const fail = () => {
    if (jar && !jar.dataset.loaded) {
      jar.querySelector('figcaption').textContent='—';
      jar.setAttribute('data-unavailable','');
    }
  };
  // GET is read-only; render the jar immediately even for build previews and bots.
  if (jar) request({}).then(()=>jar.dataset.loaded='1').catch(fail);
  if (notHuman) return;
  // Skip counting if persistent shared browser storage is unavailable.
  try { localStorage.getItem(key); } catch { return; }
  let busy=false,lastAttempt=0,dwellTimer;
  async function qualify() {
    if (busy || document.visibilityState !== 'visible') return;
    if (Date.now()-lastAttempt<60000) return;
    busy=true;lastAttempt=Date.now();
    const run = async () => {
      if (document.visibilityState !== 'visible') return;
      let s;
      try {
        const previous=read();
        s=selectSession(previous,Date.now(),makeId);
        save(s);
        // If Web Locks isn't supported, settle simultaneous first writes and reuse the winning nonce.
        if (!navigator.locks?.request && previous?.id!==s.id) {
          await wait(80);
          const winner=read();
          if(active(winner,Date.now())) { s={...winner,lastActive:Date.now()};save(s); }
        }
      } catch { return; }
      if (s.counted) {if(jar) await request({});return;}
      const result=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({v:2,id:s.id}),keepalive:true});
      const current=read();
      if(current?.id===s.id) save({...current,counted:true,lastActive:Date.now()});
      if (jar) jar.dataset.loaded='1';
      return result;
    };
    try {
      if (navigator.locks?.request) await navigator.locks.request(key,run);
      else await run();
    } catch {fail();}
    finally {busy=false;}
  }
  function onVisibility() {
    clearTimeout(dwellTimer);
    if (document.visibilityState==='visible') dwellTimer=setTimeout(qualify,8000);
  }
  // A genuine interaction qualifies immediately; otherwise require eight seconds visible.
  for(const event of ['pointerdown','touchstart','keydown','wheel']) {
    addEventListener(event,e=>{if(e.isTrusted) qualify();},{passive:true});
  }
  document.addEventListener('visibilitychange',onVisibility);
  onVisibility();
})();
