// Small helper the page is written against: loads the data, keeps the filters, recalculates and redraws.
(() => {
  const file = {status: 'loading', data: null}, calcs = {}, drawings = [], listeners = [];
  let params = {}, cache = {}, queued = false;
  const data = id => {
    if (id === 'contrib') return file;
    if (file.status !== 'ok') return {status: file.status, data: []};
    return cache[id] ??= {status: 'ok', data: calcs[id].fn(...calcs[id].inputs.map(k => data(k).data))};
  };
  const run = () => {
    queued = false; cache = {};
    listeners.forEach(f => f());
    drawings.forEach(([name, f]) => document.querySelectorAll(`[data-draw="${name}"]`).forEach(f));
  };
  const queue = () => { if (!queued) { queued = true; setTimeout(run); } };
  window.dash = {
    colors: ['light-dark(#2468b8,#6aa5ee)', 'light-dark(#b85c00,#f0964a)', 'light-dark(#177a56,#4fbf93)', 'light-dark(#7a4db3,#b790ea)'],
    params: () => params,
    setParams: p => { params = {...params, ...p}; queue(); },
    resetParams: () => { params = {}; queue(); },
    calc: (id, c) => { calcs[id] = c; },
    draw: (name, f) => { drawings.push([name, f]); queue(); },
    onData: f => { listeners.push(f); queue(); },
    data
  };
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; queue(); } });
  fetch('contributions.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
    .then(d => { file.data = d; file.status = 'ok'; }, () => { file.status = 'error'; }).then(queue);
})();
