/*
 * Автокорректор — движок исправлений (чистая логика, без DOM).
 * Загружается в расширении до content.js; используется также в тестах (Node.js).
 *
 * computeCorrection(text, caret, prefix, settings, dict) →
 *   null | { start, end, replacement, caret }
 *   text  — строка, в которой набирается слово (значение поля или текстовый узел),
 *   caret — позиция каретки после введённого символа,
 *   prefix — текст, стоящий ДО text (для contenteditable: предыдущие узлы),
 *   settings — { enabled, capitalize, fixTypos, userMap, exceptionsSet },
 *   dict — словарь AC_DICT.
 *
 * computeDoubleSpace(text, caret) →
 *   null | { start, end, replacement, caret }  — замена двойного пробела на «. »
 */
var ACEngine = (function () {
  'use strict';

  var WORD_CHARS = /[\p{L}\p{M}'’\-]/u;      // буквы, апострофы, дефис
  var WS = /\s/;
  var OPENERS = /[«“'(\[]/u;                  // открывающие кавычки/скобки
  var CLOSERS = /[»”'’)\]]/u;                // закрывающие кавычки/скобки
  var TERMINATORS = /[.!?…]/;                // конец предложения
  var TOKEN_CHARS = /[\p{L}\p{N}._\-–—]/u;   // для проверки доменов/версий
  var LOWER_RE = /\p{Ll}/u;
  var LETTER_RE = /\p{L}/u;

  function isWordChar(ch) {
    return !!ch && WORD_CHARS.test(ch);
  }

  // Слово, в которое только что введён символ (оканчивается на caret)
  function findWord(text, caret) {
    if (typeof text !== 'string' || typeof caret !== 'number') return null;
    if (caret <= 0 || caret > text.length) return null;
    if (!WORD_CHARS.test(text.charAt(caret - 1))) return null;

    var start = caret - 1;
    var guard = 0;
    while (start >= 0 && guard++ < 200 && WORD_CHARS.test(text.charAt(start))) start--;
    start++;
    if (start >= caret) return null;

    var end = caret;
    guard = 0;
    while (end < text.length && guard++ < 200 && WORD_CHARS.test(text.charAt(end))) end++;

    return { start: start, end: end, word: text.slice(start, end) };
  }

  /*
   * Начало ли предложения для слова, начинающегося на позиции pos.
   * Учитает: начало текста, перенос строки, . ! ? … (в т.ч. с кавычками),
   * и НЕ считает началом предложения точки в доменах (vk.com), версиях (1.2.3)
   * и сокращениях (т.д., т.п.).
   */
  function isSentenceStart(text, pos) {
    var i = pos - 1;

    // 1) пропускаем пробелы и открывающие кавычки/скобки перед словом
    var sawSpace = false;
    var sawNewline = false;
    var guard = 0;
    while (i >= 0 && guard++ < 300) {
      var ch = text.charAt(i);
      if (WS.test(ch)) {
        sawSpace = true;
        if (ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029') sawNewline = true;
        i--;
        continue;
      }
      if (OPENERS.test(ch)) { i--; continue; }
      break;
    }
    if (i < 0) return true;
    if (sawNewline) return true;

    // 2) пропускаем закрывающие кавычки/скобки после знака конца предложения
    guard = 0;
    while (i >= 0 && guard++ < 300) {
      var ch2 = text.charAt(i);
      if (WS.test(ch2)) {
        if (ch2 === '\n' || ch2 === '\r') return true; // абзац после кавычки
        i--;
        continue;
      }
      if (CLOSERS.test(ch2)) { i--; continue; }
      break;
    }
    if (i < 0) return true;
    if (!TERMINATORS.test(text.charAt(i))) return false;
    // знак конца предложения должен быть отделён от слова пробелом,
    // иначе это «vk.com/там» или «word.word», а не новое предложение
    if (!sawSpace) return false;

    // 3) многоточие «ладно...» — конец предложения (серия точек)
    if (text.charAt(i) === '.' && i > 0 && (text.charAt(i - 1) === '.' || text.charAt(i - 1) === '…')) {
      return true;
    }

    // 4) защита: домены (site.com), версии (1.2.3), сокращения (т.д) — не конец предложения
    var k = i - 1;
    var token = '';
    var g2 = 0;
    while (k >= 0 && g2++ < 40 && TOKEN_CHARS.test(text.charAt(k))) {
      token = text.charAt(k) + token;
      k--;
    }
    if (token && (token.indexOf('.') >= 0 || token.indexOf('…') >= 0)) return false;
    return true;
  }

  // Перенос регистра образца на замену
  function matchCase(sample, replacement) {
    var letters = [];
    for (var i = 0; i < sample.length; i++) {
      if (LETTER_RE.test(sample.charAt(i))) letters.push(sample.charAt(i));
    }
    if (!letters.length) return replacement;
    var upperCount = 0;
    for (var j = 0; j < letters.length; j++) {
      var ch = letters[j];
      if (ch !== ch.toLowerCase()) upperCount++;
    }
    if (upperCount === letters.length) return replacement.toUpperCase(); // ПРЕВЕТ → ПРИВЕТ
    if (upperCount === 1 && /\p{Lu}/u.test(sample.charAt(0))) return upperFirst(replacement);
    return replacement; // всё строчными или странный регистр — оставляем как есть
  }

  function upperFirst(s) {
    var arr = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (LETTER_RE.test(ch)) {
        arr.push(ch.toUpperCase());
        if (i + 1 < s.length) arr.push(s.slice(i + 1));
        return arr.join('');
      }
      arr.push(ch);
    }
    return s;
  }

  /*
   * Спасение слов с буквами из чужой раскладки:
   *  а) смешанные «пpивет» (p латинская) — визуально похожие буквы;
   *  б) «ghbdtn» — слово целиком в чужой раскладке (ЙЦУКЕН ↔ QWERTY).
   * Заменяем только если результат есть в списке «проверенных» слов — это исключает ложные срабатывания.
   */
  var LOOKALIKE_LAT2CYR = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' };
  var LOOKALIKE_CYR2LAT = { а: 'a', в: 'b', с: 'c', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', т: 't', х: 'x', у: 'y' };
  var KEYBOARD_LAT2CYR = { q: 'й', w: 'ц', e: 'у', r: 'к', t: 'е', y: 'н', u: 'г', i: 'ш', o: 'щ', p: 'з', a: 'ф', s: 'ы', d: 'в', f: 'а', g: 'п', h: 'р', j: 'о', k: 'л', l: 'д', z: 'я', x: 'ч', c: 'с', v: 'м', b: 'и', n: 'т', m: 'ь' };
  var KEYBOARD_CYR2LAT = { й: 'q', ц: 'w', у: 'e', к: 'r', е: 't', н: 'y', г: 'u', ш: 'i', щ: 'o', з: 'p', ф: 'a', ы: 's', в: 'd', а: 'f', п: 'g', р: 'h', о: 'j', л: 'k', д: 'l', я: 'z', ч: 'x', с: 'c', м: 'v', и: 'b', т: 'n', ь: 'm' };

  function convertByMap(word, map) {
    var out = '';
    var changed = false;
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i);
      var low = ch.toLowerCase();
      if (map[low]) { out += map[low]; changed = true; }
      else { out += ch; }
    }
    return changed ? out : null;
  }

  function rescueMixedLayout(word, dict) {
    if (!dict) return null;
    var cyr = 0, lat = 0;
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i);
      if (/\p{Script=Cyrl}/u.test(ch)) cyr++;
      else if (/\p{Script=Latn}/u.test(ch)) lat++;
    }
    var i, conv, convLower;

    if (cyr > 0 && lat > 0) {
      // визуально похожие буквы: направляем в преобладающий алфавит
      var map = cyr > lat ? LOOKALIKE_LAT2CYR : LOOKALIKE_CYR2LAT;
      var set = cyr > lat ? dict.knownGoodRu : dict.knownGoodEn;
      conv = convertByMap(word, map);
      if (conv) {
        convLower = conv.toLowerCase();
        if (set.has(convLower)) {
          return Object.prototype.hasOwnProperty.call(dict.all, convLower) ? dict.all[convLower] : conv;
        }
      }
      return null;
    }

    if (lat > 0 && cyr === 0 && word.length >= 5) {
      // слово целиком латиницей: возможно, забыл переключить раскладку → русский
      conv = convertByMap(word, KEYBOARD_LAT2CYR);
      if (conv) {
        convLower = conv.toLowerCase();
        if (dict.knownGoodRu.has(convLower)) {
          return Object.prototype.hasOwnProperty.call(dict.all, convLower) ? dict.all[convLower] : conv;
        }
      }
      return null;
    }

    if (cyr > 0 && lat === 0 && word.length >= 5) {
      // слово целиком кириллицей: возможно, нужна была латинская раскладка
      conv = convertByMap(word, KEYBOARD_CYR2LAT);
      if (conv) {
        convLower = conv.toLowerCase();
        if (dict.knownGoodEn.has(convLower)) {
          return Object.prototype.hasOwnProperty.call(dict.all, convLower) ? dict.all[convLower] : conv;
        }
      }
    }
    return null;
  }

  // Главная функция: вычисляет замену для текущего слова
  function computeCorrection(text, caret, prefix, settings, dict) {
    if (!settings || !settings.enabled) return null;
    prefix = prefix || '';

    var w = findWord(text, caret);
    if (!w) return null;
    var raw = w.word;
    if (!raw) return null;
    var lower = raw.toLowerCase();

    var sentStart = settings.capitalize
      ? isSentenceStart(prefix + text, prefix.length + w.start)
      : false;

    // 1) Заглавная для первого символа нового предложения (мгновенно, при вводе буквы)
    if (settings.capitalize && sentStart && raw.length === 1 && LOWER_RE.test(raw)) {
      return { start: w.start, end: w.end, replacement: raw.toUpperCase(), caret: w.start + 1, orig: raw };
    }

    if (!settings.fixTypos) return null;

    // 2) Слова-исключения пользователя никогда не исправляются
    if (settings.exceptionsSet && settings.exceptionsSet.has(lower)) return null;

    // 3) Свои автозамены пользователя (приоритет выше словаря)
    var repl = null;
    if (settings.userMap && Object.prototype.hasOwnProperty.call(settings.userMap, lower)) {
      repl = settings.userMap[lower];
    } else if (raw.length >= 3 && dict && dict.all && Object.prototype.hasOwnProperty.call(dict.all, lower)) {
      // 4) Встроенный словарь опечаток
      repl = dict.all[lower];
    }

    if (repl) {
      var replacement = matchCase(raw, repl);
      if (sentStart) replacement = upperFirst(replacement);
      return { start: w.start, end: w.end, replacement: replacement, caret: w.start + replacement.length, orig: raw };
    }

    // 5) Спасение при неправильной раскладке (только с подтверждением по словарю)
    if (raw.length >= 4) {
      var rescued = rescueMixedLayout(raw, dict);
      if (rescued) {
        var replacement2 = matchCase(raw, rescued);
        if (sentStart) replacement2 = upperFirst(replacement2);
        return { start: w.start, end: w.end, replacement: replacement2, caret: w.start + replacement2.length, orig: raw };
      }
    }

    return null;
  }

  // Двойной пробел → «. » (как на Android)
  function computeDoubleSpace(text, caret) {
    if (typeof text !== 'string' || typeof caret !== 'number') return null;
    if (caret < 3) return null;
    if (text.charAt(caret - 1) !== ' ' || text.charAt(caret - 2) !== ' ') return null;
    var prev = text.charAt(caret - 3);
    // заменяем только после букв, цифр, закрывающих скобок и кавычек
    if (!/[\p{L}\p{N})\]»”"’]/u.test(prev)) return null;
    return { start: caret - 2, end: caret, replacement: '. ', caret: caret, orig: '  ' };
  }

  return {
    isWordChar: isWordChar,
    findWord: findWord,
    isSentenceStart: isSentenceStart,
    matchCase: matchCase,
    upperFirst: upperFirst,
    rescueMixedLayout: rescueMixedLayout,
    computeCorrection: computeCorrection,
    computeDoubleSpace: computeDoubleSpace
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ACEngine;
}
