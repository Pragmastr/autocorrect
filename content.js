/*
 * Автокорректор — контентный скрипт.
 * Слушает ввод во ВСЕХ полях сайтов: input[type=text|search], textarea и contenteditable
 * (в т.ч. в iframe). Исправления применяются мгновенно, при вводе каждого символа.
 * Замена выполняется отложенно (setTimeout 0) через document.execCommand('insertText') —
 * благодаря этому работает Ctrl+Z: отмена возвращает набранное слово до автозамены.
 */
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

  var settings = null;

  function normalizeSettings(s) {
    var st = {};
    for (var k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) st[k] = DEFAULTS[k];
    }
    if (s) {
      for (var k2 in s) {
        if (Object.prototype.hasOwnProperty.call(s, k2) && s[k2] !== undefined && s[k2] !== null) st[k2] = s[k2];
      }
    }
    // свои автозамены: ключи к нижнему регистру, без пробелов по краям
    st.userMap = {};
    if (st.userReplacements && typeof st.userReplacements === 'object') {
      for (var key in st.userReplacements) {
        if (!Object.prototype.hasOwnProperty.call(st.userReplacements, key)) continue;
        var kk = String(key).trim().toLowerCase();
        var vv = String(st.userReplacements[key]).trim();
        if (kk && vv) st.userMap[kk] = vv;
      }
    }
    st.exceptionsSet = new Set();
    if (Array.isArray(st.exceptions)) {
      for (var i = 0; i < st.exceptions.length; i++) {
        var e = String(st.exceptions[i]).trim().toLowerCase();
        if (e) st.exceptionsSet.add(e);
      }
    }
    return st;
  }

  function loadSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(DEFAULTS, function (s) {
        settings = normalizeSettings(s || {});
      });
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === 'sync' || area === 'local') {
          chrome.storage.sync.get(DEFAULTS, function (s) {
            settings = normalizeSettings(s || {});
          });
        }
      });
    } else {
      // нет chrome.storage (например, страница-тест без расширения)
      settings = normalizeSettings({});
    }
  }

  function refreshTestSettings() {
    // только для локальной страницы-теста (chrome.storage недоступен):
    // настройки можно менять на лету через window.__AC_TEST_SETTINGS
    var noExt = typeof chrome === 'undefined' || !chrome.storage;
    if (noExt && typeof window !== 'undefined' && window.__AC_TEST_SETTINGS) {
      var merged = {};
      for (var k in DEFAULTS) merged[k] = DEFAULTS[k];
      for (var k2 in window.__AC_TEST_SETTINGS) merged[k2] = window.__AC_TEST_SETTINGS[k2];
      settings = normalizeSettings(merged);
    }
  }

  // ---- Какие элементы обрабатываем -----------------------------------------

  function shouldProcess(el) {
    if (!el) return false;
    if (el.nodeType !== 1) {
      if (el.nodeType === 3) el = el.parentElement;
      if (!el || el.nodeType !== 1) return false;
    }
    var tag = el.tagName;
    if (!tag) return false;

    if (tag === 'TEXTAREA') {
      return !(el.disabled || el.readOnly);
    }
    if (tag === 'INPUT') {
      var t = (el.getAttribute('type') || 'text').toLowerCase();
      // пароли, e-mail, url, телефоны и числа не трогаем: там автозамена вредна
      if (t !== 'text' && t !== 'search') return false;
      if (el.disabled || el.readOnly) return false;
      return el.getAttribute('spellcheck') !== 'false';
    }
    if (el.isContentEditable) {
      // редакторы кода помечают spellcheck="false" — не мешаем им
      var n = el;
      var guard = 0;
      while (n && n !== document.body && guard++ < 15) {
        if (n.getAttribute && n.getAttribute('spellcheck') === 'false') return false;
        n = n.parentElement;
      }
      return true;
    }
    return false;
  }

  // ---- input / textarea -----------------------------------------------------

  function handleEditable(el) {
    var text = el.value;
    var caret = el.selectionStart;
    if (typeof caret !== 'number' || text === null || text === undefined) return;

    var lastChar = text.charAt(caret - 1);

    if (lastChar === ' ' && settings.doubleSpacePeriod) {
      var patchSpace = ACEngine.computeDoubleSpace(text, caret);
      if (patchSpace) { scheduleEditable(el, patchSpace); return; }
    }

    if (ACEngine.isWordChar(lastChar)) {
      var patch = ACEngine.computeCorrection(text, caret, '', settings, AC_DICT);
      if (patch) scheduleEditable(el, patch);
    }
  }

  /* Замены применяются отложенно (setTimeout 0), а не внутри события input:
   * 1) вложенный execCommand ломает стек undo — с отложенным применением
   *    Ctrl+Z корректно откатывает автозамену, возвращая набранное слово;
   * 2) клавиатура пользователя успевает обработать событие без помех.
   * Перед применением проверяем, что слово не изменилось (patch.orig). */
  function scheduleEditable(el, patch) {
    setTimeout(function () {
      try {
        if (!shouldProcess(el)) return;
        if (el.value.slice(patch.start, patch.end) !== patch.orig) return; // текст уже другой — не вмешиваемся
        applying = true;
        try { applyPatchToEditable(el, patch); } finally { applying = false; }
      } catch (e) {}
    }, 0);
  }

  function applyPatchToEditable(el, patch) {
    // Слово успело вырасти (продолжили набирать до применения) — не заменяем
    if (ACEngine.isWordChar(el.value.charAt(patch.end))) return;

    // Актуальная каретка: если пользователь успел что-то набрать после слова,
    // сохраняем её позицию со сдвигом вместо устаревшей patch.caret
    var cur = el.selectionStart;
    if (typeof cur !== 'number') cur = patch.end;
    var delta = patch.replacement.length - (patch.end - patch.start);
    var newCaret;
    if (cur >= patch.end) newCaret = cur + delta;
    else if (cur <= patch.start) newCaret = cur;
    else newCaret = patch.start + patch.replacement.length;

    el.focus();
    try { el.setSelectionRange(patch.start, patch.end); } catch (e) { return; }
    var ok = false;
    try { ok = document.execCommand('insertText', false, patch.replacement); } catch (e2) { ok = false; }
    if (!ok) {
      // запасной путь, если execCommand недоступен
      try {
        el.setRangeText(patch.replacement, patch.start, patch.end, 'end');
        el.dispatchEvent(new Event('input', { bubbles: false }));
      } catch (e3) {}
    }
    try { el.setSelectionRange(newCaret, newCaret); } catch (e4) {}
  }

  // ---- contenteditable -------------------------------------------------------

  var BLOCK_TAGS = {
    DIV: 1, P: 1, LI: 1, UL: 1, OL: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1,
    BLOCKQUOTE: 1, TD: 1, TH: 1, PRE: 1, SECTION: 1, ARTICLE: 1
  };

  // Текст, идущий до текущего текстового узла (для проверки начала предложения)
  function precedingText(node, limit) {
    limit = limit || 400;
    var parts = [];
    var total = 0;
    var stop = false;
    var cur = node;
    var guard = 0;
    while (cur && !stop && total < limit && guard++ < 40) {
      var sib = cur.previousSibling;
      while (sib) {
        if (sib.nodeType === 3) {
          parts.unshift(sib.data);
          total += sib.data.length;
        } else if (sib.nodeType === 1) {
          if (sib.tagName === 'BR') {
            parts.unshift('\n');
            total += 1;
          } else {
            var t = sib.textContent || '';
            if (t) { parts.unshift(t); total += t.length; }
            if (BLOCK_TAGS[sib.tagName]) { parts.unshift('\n'); total += 1; stop = true; }
          }
        }
        if (stop || total >= limit) break;
        sib = sib.previousSibling;
      }
      if (stop || total >= limit) break;
      cur = cur.parentNode;
      if (!cur || cur.nodeType !== 1) break;
      if (BLOCK_TAGS[cur.tagName] || cur.tagName === 'BODY') {
        parts.unshift('\n');
        break;
      }
    }
    return parts.join('');
  }

  function handleContentEditable() {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
    var node = sel.anchorNode;
    if (!node || node.nodeType !== 3) return; // работаем внутри текстового узла
    var offset = sel.anchorOffset;
    var data = node.data;
    if (offset <= 0 || offset > data.length) return;

    var lastChar = data.charAt(offset - 1);

    if (lastChar === ' ' && settings.doubleSpacePeriod) {
      if (offset >= 3 && data.charAt(offset - 2) === ' ') {
        var prev = data.charAt(offset - 3);
        if (/[\p{L}\p{N})\]»”"’]/u.test(prev)) {
          scheduleContentEditable(node, { start: offset - 2, end: offset, replacement: '. ', caret: offset, orig: '  ' });
          return;
        }
      }
    }

    if (ACEngine.isWordChar(lastChar)) {
      var prefix = precedingText(node);
      var patch = ACEngine.computeCorrection(data, offset, prefix, settings, AC_DICT);
      if (patch) scheduleContentEditable(node, patch);
    }
  }

  function scheduleContentEditable(node, patch) {
    setTimeout(function () {
      try {
        if (!node.parentNode) return; // узел уже удалён из DOM
        if (node.data.slice(patch.start, patch.end) !== patch.orig) return;
        applying = true;
        try { applyPatchToCE(node, patch); } finally { applying = false; }
      } catch (e) {}
    }, 0);
  }

  function applyPatchToCE(node, patch) {
    // Слово успело вырасти — не заменяем
    if (ACEngine.isWordChar(node.data.charAt(patch.end))) return;
    // Актуальная каретка в этом же текстовом узле?
    var sel = window.getSelection();
    var curOff = (sel && sel.isCollapsed && sel.anchorNode === node) ? sel.anchorOffset : null;

    replaceRange(node, patch.start, patch.end, patch.replacement);

    // Ставим каретку с учётом актуальной позиции пользователя
    var delta = patch.replacement.length - (patch.end - patch.start);
    var newOff;
    if (curOff == null) newOff = patch.start + patch.replacement.length;
    else if (curOff >= patch.end) newOff = curOff + delta;
    else if (curOff <= patch.start) newOff = curOff;
    else newOff = patch.start + patch.replacement.length;
    try {
      var doc = node.ownerDocument || document;
      var r = doc.createRange();
      r.setStart(node, newOff);
      r.collapse(true);
      var s2 = window.getSelection();
      s2.removeAllRanges();
      s2.addRange(r);
    } catch (e) {}
  }

  function replaceRange(node, start, end, replacement) {
    var doc = node.ownerDocument || document;
    try {
      var range = doc.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      var ok = false;
      try { ok = doc.execCommand('insertText', false, replacement); } catch (e) { ok = false; }
      if (!ok) throw new Error('execCommand failed');
    } catch (err) {
      // запасной путь: правим содержимое узла напрямую
      try {
        node.data = node.data.slice(0, start) + replacement + node.data.slice(end);
        var sel2 = window.getSelection();
        var r2 = doc.createRange();
        r2.setStart(node, start + replacement.length);
        r2.collapse(true);
        sel2.removeAllRanges();
        sel2.addRange(r2);
      } catch (e2) {}
    }
  }

  // ---- Главный обработчик ------------------------------------------------------

  var applying = false;

  function onInput(e) {
    if (applying) return; // наши собственные замены не обрабатываем повторно
    refreshTestSettings();
    if (!settings || !settings.enabled) return;
    if (e.isComposing) return; // не мешаем IME-вводу

    var it = e.inputType || '';
    if (it && it !== 'insertText' && it !== 'insertLineBreak' && it !== '') return;
    // вставку из буфера (paste), drag&drop и автозаполнение не исправляем — так безопаснее

    var t = e.target;
    if (!shouldProcess(t)) return;

    applying = true;
    try {
      if (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') {
        handleEditable(t);
      } else if (t.nodeType === 1 && t.isContentEditable) {
        handleContentEditable();
      } else if (t.nodeType === 3 && t.parentElement && t.parentElement.isContentEditable) {
        handleContentEditable();
      }
    } finally {
      applying = false;
    }
  }

  function init() {
    loadSettings();
    document.addEventListener('input', onInput, true); // capture: ловим всё, включая iframe
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
