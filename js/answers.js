// Answer checking: forgiving about case, accents, punctuation, articles,
// plurals, spacing ("icecream") and small typos.
(function (global) {
  'use strict';

  const IGNORED_WORDS = new Set(['a', 'an', 'the', 'some', 'my']);

  function singular(word) {
    if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
    if (word.length > 4 && /(ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
  }

  function normalize(text) {
    return String(text)
      .normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w && !IGNORED_WORDS.has(w))
      .map(singular)
      .join(' ');
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // How many typos we forgive, based on answer length.
  function tolerance(length) {
    if (length <= 3) return 0;
    if (length <= 6) return 1;
    return 2;
  }

  function containsWords(haystack, needle) {
    for (let i = 0; i + needle.length <= haystack.length; i++) {
      if (needle.every((w, j) => haystack[i + j] === w)) return true;
    }
    return false;
  }

  const compact = (text) => normalize(text).replace(/ /g, '');

  function exactlyOneOf(text, list) {
    const c = compact(text);
    return c !== '' && list.some((item) => compact(item) === c);
  }

  /**
   * @param guess the player's guess
   * @param acceptedAnswers the answer and any other accepted answers
   * @param lookalikes other real answers that would otherwise pass as a typo
   *   ("carrot" for "parrot", "hot dog" for "dog"); guessing one is wrong.
   */
  function isMatch(guess, acceptedAnswers, lookalikes = []) {
    const g = normalize(guess);
    if (!g) return false;
    if (exactlyOneOf(guess, acceptedAnswers)) return true;
    if (exactlyOneOf(guess, lookalikes)) return false;
    const gCompact = g.replace(/ /g, '');
    const gWords = g.split(' ');

    for (const accepted of acceptedAnswers) {
      const a = normalize(accepted);
      if (!a) continue;
      const aCompact = a.replace(/ /g, '');
      if (levenshtein(gCompact, aCompact) <= tolerance(aCompact.length)) return true;

      // The answer inside a short guess, e.g. "slice of pizza" for "pizza".
      const aWords = a.split(' ');
      if (gWords.length <= aWords.length + 2 && containsWords(gWords, aWords)) return true;
    }
    return false;
  }

  // "pizza, pizza slice" -> ["pizza", "pizza slice"]
  function splitList(text) {
    return String(text || '').split(',').map((s) => s.trim()).filter(Boolean);
  }

  // Which of the known answers (of all the other pictures) would be wrongly
  // accepted for this one?
  function findLookalikes(acceptedAnswers, knownAnswers) {
    const seen = new Set();
    const result = [];
    for (const known of knownAnswers) {
      const c = compact(known);
      if (!c || seen.has(c)) continue;
      seen.add(c);
      if (!exactlyOneOf(known, acceptedAnswers) && isMatch(known, acceptedAnswers)) result.push(known);
    }
    return result;
  }

  global.Answers = { normalize, isMatch, splitList, findLookalikes };
})(window);
