// One anonymous marble per browser-tab session, shared across the site.
(() => {
  'use strict';
  if (!['www.johnskaggs.me', 'johnskaggs.me'].includes(location.hostname) || window.parent !== window) return;
  const api = 'https://johnskaggs-marble-jar.johnskaggs.workers.dev/visits';
  const storageKey = 'johnskaggs.marble-visit';
  const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  let session = null;
  try {
    session = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (!session || !/^[a-f0-9]{32}$/.test(session.id)) {
      session = { id: makeId(), counted: false };
      sessionStorage.setItem(storageKey, JSON.stringify(session));
    }
  } catch {
    // Storage unavailable: count this page only in memory.
    session = {id: makeId(), counted: false};
  }
  const jar = document.querySelector('#visitor-jar');
  const request = async () => {
    if (session.counted && !jar) return;
    const options = session.counted ? {} : {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id:session.id}), keepalive:true
    };
    const response = await fetch(api, {...options, credentials: 'omit', cache:'no-store', signal: AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('counter unavailable');
    const result = await response.json();
    if (!Number.isSafeInteger(result.total) || result.total < 0) throw new Error('invalid count');
    session.counted = true;
    try { sessionStorage.setItem(storageKey, JSON.stringify(session)); } catch {}
    if (jar) window.drawMarbleJar(jar, result.total, result.added === true);
  };
  request().catch(() => {
    if (jar) {
      jar.querySelector('figcaption').textContent = 'Marble jar temporarily unavailable.';
      jar.setAttribute('data-unavailable','');
    }
  });
})();
