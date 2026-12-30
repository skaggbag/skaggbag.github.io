const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const code = fs.readFileSync(path.join(__dirname, '../scripts/analytics.js'), 'utf8');
function run(hostname, parent) {
  const window = {};
  window.parent = parent || window;
  const scripts = [], counts = [];
  const document = {
    createElement(tag) {
      assert.equal(tag, 'script');
      return { attrs: {}, on: {}, setAttribute(k,v) { this.attrs[k]=v; },
        addEventListener(k,v) { this.on[k]=v; } };
    },
    head: { appendChild(script) { scripts.push(script); } }
  };
  vm.runInNewContext(code, {window, location: {hostname}, document});
  return {window, scripts, counts, load() {
    window.goatcounter = {count: x => counts.push({...x})};
    scripts[0].on.load();
  }};
}

test('only the production site enables analytics', () => {
  assert.equal(run('localhost').scripts.length, 0);
  assert.equal(run('johnskaggs.me').scripts.length, 1);
  const {scripts} = run('www.johnskaggs.me');
  assert.equal(scripts[0].attrs['data-goatcounter'], 'https://johnskaggs.goatcounter.com/count');
  assert.equal(scripts[0].src, 'https://gc.zgo.at/count.js');
  assert.equal(scripts[0].async, true);
});
test('queue events until the tracker loads and ignore unrecognized events', () => {
  const parent = run('www.johnskaggs.me');
  parent.window.siteAnalyticsEvent('jorinda-start');
  parent.window.siteAnalyticsEvent('unrecognized');
  parent.load();
  parent.window.siteAnalyticsEvent('jorinda-finish');
  assert.deepEqual(parent.counts.map(x=>[x.path,x.event]), [['jorinda-start',true],['jorinda-finish',true]]);
});
test('hidden scene preloading does not send a pageview; events go to parent', () => {
  const parent = run('www.johnskaggs.me');
  const frame = run('www.johnskaggs.me', parent.window);
  assert.equal(frame.scripts.length, 0);
  frame.window.siteAnalyticsEvent('jorinda-start');
  parent.load();
  frame.window.siteAnalyticsEvent('jorinda-finish');
  assert.deepEqual(parent.counts.map(x=>x.path), ['jorinda-start','jorinda-finish']);
});
test('all public content pages load analytics and the old redirect does not double count', () => {
  for(const name of ['index.html','projects.html','dogs.html','woodworking.html','stained_glass.html','sketchbook.html','jorindra-story.html','jorindra/index.html']) {
    const page=fs.readFileSync(path.join(__dirname,'..',name),'utf8');
    assert.equal((page.match(/scripts\/analytics\.js/g)||[]).length,1,name);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../coding.html'),'utf8'), /analytics\.js/);
});
