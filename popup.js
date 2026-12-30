/* Автокорректор — логика попапа настроек */
(function () {
  'use strict';

  var DEFAULTS = {
    enabled: true,
    fixTypos: true,
    capitalize: true,
    doubleSpacePeriod: true,
    userReplacements: {},
    exceptions: []
  };

  var $ = function (id) { return document.getElementById(id); };
  var current = null;

  function get(cb) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(DEFAULTS, cb);
    } else {
      cb(JSON.parse(JSON.stringify(DEFAULTS)));
    }
  }

  function save(next, cb) {
    current = next;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set(next, function () {
        if (cb) cb(chrome.runtime && chrome.runtime.lastError ? chrome.runtime.lastError : null);
      });
    } else if (cb) {
      cb(null);
    }
  }

  // ---- отрисовка списков -----------------------------------------------------

  function renderReplacements() {
    var ul = $('repList');
    ul.textContent = '';
    var keys = Object.keys(current.userReplacements).sort();
    $('repEmpty').style.display = keys.length ? 'none' : 'block';
    keys.forEach(function (k) {
      var li = document.createElement('li');

      var pair = document.createElement('span');
      pair.className = 'pair';
      var b = document.createElement('b');
      b.textContent = k;
      pair.appendChild(b);
      pair.appendChild(document.createTextNode(' → ' + current.userReplacements[k]));

      var del = document.createElement('button');
      del.className = 'del';
      del.title = 'Удалить';
      del.textContent = '×';
      del.addEventListener('click', function () {
        delete current.userReplacements[k];
        save(current, renderAll);
      });

      li.appendChild(pair);
      li.appendChild(del);
      ul.appendChild(li);
    });
  }

  function renderExceptions() {
    var ul = $('excList');
    ul.textContent = '';
    var arr = current.exceptions.slice().sort();
    $('excEmpty').style.display = arr.length ? 'none' : 'block';
    arr.forEach(function (w) {
      var li = document.createElement('li');

      var pair = document.createElement('span');
      pair.className = 'pair';
      pair.textContent = w;

      var del = document.createElement('button');
      del.className = 'del';
      del.title = 'Удалить';
      del.textContent = '×';
      del.addEventListener('click', function () {
        current.exceptions = current.exceptions.filter(function (x) { return x !== w; });
        save(current, renderAll);
      });

      li.appendChild(pair);
      li.appendChild(del);
      ul.appendChild(li);
    });
  }

  function renderToggles() {
    $('master').checked = current.enabled;
    $('fixTypos').checked = current.fixTypos;
    $('capitalize').checked = current.capitalize;
    $('doubleSpacePeriod').checked = current.doubleSpacePeriod;
    $('toggles').classList.toggle('off', !current.enabled);
    $('statusHint').textContent = current.enabled
      ? 'работает во всех полях сайтов'
      : 'расширение выключено';
  }

  function renderAll() {
    renderToggles();
    renderReplacements();
    renderExceptions();
  }

  // ---- обработчики -------------------------------------------------------------

  function bindToggle(id, key) {
    $(id).addEventListener('change', function () {
      current[key] = this.checked;
      save(current, renderAll);
    });
  }

  function addReplacement() {
    var from = $('repFrom');
    var to = $('repTo');
    var k = from.value.trim().toLowerCase().replace(/\s+/g, '');
    var v = to.value.trim();
    if (!k || !v) {
      if (!k) from.classList.add('err');
      if (!v) to.classList.add('err');
      setTimeout(function () { from.classList.remove('err'); to.classList.remove('err'); }, 600);
      return;
    }
    current.userReplacements[k] = v;
    from.value = '';
    to.value = '';
    save(current, renderAll);
  }

  function addException() {
    var inp = $('excInput');
    var words = inp.value.trim().toLowerCase().split(/[\s,;]+/).filter(Boolean);
    if (!words.length) {
      inp.classList.add('err');
      setTimeout(function () { inp.classList.remove('err'); }, 600);
      return;
    }
    words.forEach(function (w) {
      if (current.exceptions.indexOf(w) === -1) current.exceptions.push(w);
    });
    inp.value = '';
    save(current, renderAll);
  }

  // ---- запуск -------------------------------------------------------------------

  get(function (s) {
    // защита от битых данных в хранилище
    if (!s.userReplacements || typeof s.userReplacements !== 'object') s.userReplacements = {};
    if (!Array.isArray(s.exceptions)) s.exceptions = [];
    current = s;

    bindToggle('master', 'enabled');
    bindToggle('fixTypos', 'fixTypos');
    bindToggle('capitalize', 'capitalize');
    bindToggle('doubleSpacePeriod', 'doubleSpacePeriod');
    $('repAdd').addEventListener('click', addReplacement);
    $('excAdd').addEventListener('click', addException);
    $('repFrom').addEventListener('keydown', function (e) { if (e.key === 'Enter') addReplacement(); });
    $('repTo').addEventListener('keydown', function (e) { if (e.key === 'Enter') addReplacement(); });
    $('excInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') addException(); });

    renderAll();
  });
})();
