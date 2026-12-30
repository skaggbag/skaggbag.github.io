// Anonymous page and event counts; no analytics on local or preview copies.
(() => {
  "use strict";
  if (!["johnskaggs.me", "www.johnskaggs.me"].includes(location.hostname)) return;

  const events = new Map([
    ["jorinda-start", "Jorinda: started"],
    ["jorinda-finish", "Jorinda: finished"]
  ]);

  // The story preloads its scene in a hidden iframe. Count actual events
  // through the parent, never a pageview just because the iframe loaded.
  if (window.parent !== window) {
    window.siteAnalyticsEvent = name => {
      if (!events.has(name)) return;
      try { window.parent.siteAnalyticsEvent?.(name); } catch (_) {}
    };
    return;
  }

  const pending = [];
  const send = name => {
    try {
      if (typeof window.goatcounter?.count !== "function") return false;
      window.goatcounter.count({path: name, title: events.get(name), event: true});
      return true;
    } catch (_) { return false; }
  };
  window.siteAnalyticsEvent = name => {
    if (events.has(name) && !send(name)) pending.push(name);
  };

  const script = document.createElement("script");
  script.async = true;
  script.setAttribute("data-goatcounter", "https://johnskaggs.goatcounter.com/count");
  script.src = "https://gc.zgo.at/count.js";
  script.addEventListener("load", () => {
    pending.splice(0).forEach(send);
  }, {once: true});
  document.head.appendChild(script);
})();
