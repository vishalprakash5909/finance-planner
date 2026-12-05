// Loads saved planner data from the server (when allowed), mirrors every ff_* localStorage write back to it,
// then starts the app. If the server storage is unavailable the app simply keeps using this browser's storage.
(function () {
  var API = '/api/state', PINKEY = 'planner_pin', DIRTY = 'planner_dirty';
  var badge = document.getElementById('sync-badge'), serverOn = false, timer = null;
  var rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem, rawClear = Storage.prototype.clear;

  function say(msg, err) {
    if (!badge) return;
    badge.textContent = msg; badge.className = 'show' + (err ? ' err' : '');
    clearTimeout(say.t); say.t = setTimeout(function () { badge.className = ''; }, err ? 5000 : 1500);
  }
  function snapshot() {
    var d = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('ff_') === 0) d[k] = localStorage.getItem(k); }
    return d;
  }
  function headers(extra) {
    var h = extra || {}, pin = localStorage.getItem(PINKEY);
    if (pin) h['X-Planner-Key'] = pin;
    return h;
  }
  function push() {
    if (!serverOn) return Promise.resolve();
    return fetch(API, { method: 'PUT', keepalive: true, headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ data: snapshot() }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); rawRemove.call(localStorage, DIRTY); say('Saved'); })
      .catch(function () { rawSet.call(localStorage, DIRTY, '1'); say('Save failed - will retry', true); });
  }
  function schedule() { rawSet.call(localStorage, DIRTY, '1'); clearTimeout(timer); timer = setTimeout(push, 700); }
  function isFF(k) { return typeof k === 'string' && k.indexOf('ff_') === 0; }
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && isFF(k) && localStorage.getItem(k) === String(v)) return;   // no-op writes: skip
    rawSet.call(this, k, v); if (this === localStorage && isFF(k) && serverOn) schedule();
  };
  Storage.prototype.removeItem = function (k) { rawRemove.call(this, k); if (this === localStorage && isFF(k) && serverOn) schedule(); };
  Storage.prototype.clear = function () { var was = this === localStorage; rawClear.call(this); if (was && serverOn) { rawSet.call(localStorage, DIRTY, '1'); push(); } };
  window.addEventListener('pagehide', function () { if (serverOn && localStorage.getItem(DIRTY)) push(); });

  function fetchState(tries) {
    return fetch(API, { headers: headers(), cache: 'no-store' }).then(function (r) {
      if (r.status === 401 && tries < 3) {
        var pin = window.prompt('Enter your planner PIN to sync saved data (Cancel = use this browser only):');
        if (!pin) return { enabled: false };
        rawSet.call(localStorage, PINKEY, pin);
        return fetchState(tries + 1);
      }
      if (r.status === 401) { rawRemove.call(localStorage, PINKEY); return { enabled: false }; }
      if (!r.ok) return { enabled: false };
      return r.json();
    });
  }
  function start() {
    var s = document.createElement('script'); s.src = '/app.js'; document.body.appendChild(s);
  }
  fetchState(0).then(function (st) {
    if (!st || !st.enabled) return;
    serverOn = true;
    var keys = Object.keys(st.data || {}), dirty = localStorage.getItem(DIRTY), local = snapshot();
    if (keys.length && !dirty) {
      Object.keys(local).forEach(function (k) { if (!(k in st.data)) rawRemove.call(localStorage, k); });
      keys.forEach(function (k) { rawSet.call(localStorage, k, st.data[k]); });
    } else if (Object.keys(local).length) {
      return push();           // first run on server, or unsynced local edits: this browser's data wins
    }
  }).catch(function () {}).then(start);
})();
