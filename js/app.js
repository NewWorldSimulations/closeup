// Screens and hot-seat play. All game rules live in logic.js; this file only
// turns the state into HTML and turns clicks into moves.
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const { ZOOM_LEVELS, POINTS } = CloseUp;
  const SAVE_KEY = 'closeup.game';
  const SETTINGS_KEY = 'closeup.settings';
  const RECENT_KEY = 'closeup.recent';

  const viewer = new Viewer($('viewer'));
  let state = null;
  // What the viewer is currently showing, so we know when to zoom.
  let shown = { roundIndex: -1, stage: -1, phase: null };
  let bannerTimer = null;

  // ---------- helpers ----------
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function countPhotos(n) {
    return n + (n === 1 ? ' photo' : ' photos');
  }

  function points(n) {
    return n + (n === 1 ? ' point' : ' points');
  }

  function showScreen(name) {
    for (const s of document.querySelectorAll('.screen')) {
      s.classList.toggle('hidden', s.id !== 'screen-' + name);
    }
    $('btn-quit').classList.toggle('hidden', name !== 'play');
  }

  // ---------- setup screen ----------
  function addPlayerRow(name = '') {
    const list = $('player-list');
    const li = el('li');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 20;
    input.value = name;
    input.addEventListener('input', saveSettings);
    const remove = el('button', 'icon', '✕');
    remove.type = 'button';
    remove.title = 'Remove player';
    remove.addEventListener('click', () => {
      if (list.children.length > 1) li.remove();
      updatePlaceholders();
      saveSettings();
    });
    li.append(input, remove);
    list.append(li);
    updatePlaceholders();
    return input;
  }

  function updatePlaceholders() {
    [...$('player-list').querySelectorAll('input')].forEach((input, i) => {
      input.placeholder = 'Player ' + (i + 1);
    });
  }

  function playerNames() {
    return [...$('player-list').querySelectorAll('input')].map((i) => i.value.trim() || i.placeholder);
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      players: [...$('player-list').querySelectorAll('input')].map((i) => i.value.trim()),
      useDemo: $('use-demo').checked,
      usePhotos: $('use-photos').checked,
      useSoftKeys: $('use-soft-keys').checked,
      keyPopup: $('use-key-popup').checked,
      rounds: Number($('rounds').value) || 6,
    }));
  }

  async function readyPhotos() {
    const photos = await Pictures.PhotoStore.all();
    return photos.filter((p) => p.answer && p.answer.trim());
  }

  async function refreshSetup() {
    $('demo-count').textContent = Pictures.demoCount;
    const ready = await readyPhotos();
    $('photo-count').textContent = ready.length;
    const saved = readJson(SAVE_KEY, null);
    $('btn-resume').classList.toggle('hidden', !saved || saved.phase === 'gameOver');
    $('setup-error').textContent = '';
  }

  function ownerIndices(owner, names) {
    const owners = Answers.splitList(owner).map((o) => o.toLowerCase());
    return names.map((n, i) => (owners.includes(n.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
  }

  async function startGame() {
    const error = $('setup-error');
    error.textContent = '';
    const names = playerNames();
    const lower = names.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) {
      error.textContent = 'Two players have the same name. Give everyone a different name.';
      return;
    }

    const pool = [];
    if ($('use-demo').checked) pool.push(...Pictures.demoIds());
    if ($('use-photos').checked) pool.push(...(await readyPhotos()).map((p) => 'photo:' + p.id));
    if (pool.length === 0) {
      error.textContent = $('use-photos').checked && !$('use-demo').checked
        ? 'None of your photos has an answer yet. Add some under "Add or edit my photos".'
        : 'Choose at least one set of pictures.';
      return;
    }

    // Prefer pictures that weren't used in recent games.
    const recent = new Set(readJson(RECENT_KEY, []));
    shuffle(pool);
    pool.sort((a, b) => recent.has(a) - recent.has(b));

    const count = Math.max(1, Math.min(Number($('rounds').value) || 6, pool.length));
    const btn = $('btn-start');
    btn.disabled = true;
    try {
      // Every answer we know of, so a guess like "carrot" isn't taken as a
      // typo of "parrot".
      const known = [
        ...Pictures.demoAnswers(),
        ...(await readyPhotos()).flatMap((p) => [p.answer, ...Answers.splitList(p.aliases)]),
      ];
      const rounds = [];
      for (const id of pool.slice(0, count)) {
        const picture = await Pictures.get(id);
        const accepted = [picture.answer, ...picture.aliases];
        rounds.push({
          pictureId: id,
          answer: picture.answer,
          aliases: picture.aliases,
          lookalikes: Answers.findLookalikes(accepted, known),
          focus: Pictures.chooseFocus(picture),
          excluded: ownerIndices(picture.owner, names),
        });
      }
      const used = rounds.map((r) => r.pictureId);
      localStorage.setItem(RECENT_KEY, JSON.stringify(
        [...used, ...[...recent].filter((id) => !used.includes(id))].slice(0, 150)));
      beginPlaying(CloseUp.createGame(names, rounds));
    } catch (e) {
      error.textContent = 'Could not start the game: ' + e.message;
    } finally {
      btn.disabled = false;
    }
  }

  function beginPlaying(newState) {
    state = newState;
    shown = { roundIndex: -1, stage: -1, phase: null };
    save();
    showScreen('play');
    render();
  }

  function resumeGame() {
    const saved = readJson(SAVE_KEY, null);
    if (saved) beginPlaying(saved);
  }

  function save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  }

  // ---------- play ----------
  function dispatch(move) {
    try {
      state = CloseUp.applyMove(state, move);
    } catch (e) {
      console.warn(e);
      return;
    }
    save();
    render();
  }

  function render() {
    if (state.phase === 'gameOver') {
      showResults();
      return;
    }
    updateViewer();
    renderPanels();
  }

  async function updateViewer() {
    const round = CloseUp.currentRound(state);
    const level = state.phase === 'guessing' ? ZOOM_LEVELS[state.stage] : 1;

    if (shown.roundIndex !== state.roundIndex) {
      shown = { roundIndex: state.roundIndex, stage: state.stage, phase: state.phase };
      hideBanner();
      if (softKeys()) document.querySelector('main').scrollTop = 0; // picture back in view
      let picture;
      try {
        picture = await Pictures.get(round.pictureId);
      } catch (e) {
        alert('This game uses a picture that is no longer available (' + e.message + '). Start a new game.');
        localStorage.removeItem(SAVE_KEY);
        backToMenu();
        return;
      }
      viewer.setPicture(picture, level, round.focus);
      return;
    }

    if (state.phase === 'roundOver' && shown.phase !== 'roundOver') {
      hideBanner();
      viewer.zoomTo(1, round.focus, 1500);
    } else if (state.phase === 'guessing' && state.stage !== shown.stage) {
      showBanner('Nobody got it, zooming out!', 'Now worth ' + points(POINTS[state.stage]));
      viewer.zoomTo(level, round.focus);
    }
    shown.stage = state.stage;
    shown.phase = state.phase;
  }

  function showBanner(title, detail) {
    const banner = $('banner');
    banner.replaceChildren(el('strong', '', title), el('span', '', detail));
    banner.classList.remove('hidden');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, 1800);
  }

  function hideBanner() {
    clearTimeout(bannerTimer);
    $('banner').classList.add('hidden');
  }

  function renderPanels() {
    const round = CloseUp.currentRound(state);
    const guessing = state.phase === 'guessing';
    const roundOver = state.phase === 'roundOver';

    $('round-label').textContent = 'Picture ' + (state.roundIndex + 1) + ' of ' + state.rounds.length;
    $('worth-label').textContent = guessing ? 'Worth ' + points(POINTS[state.stage]) : '';
    $('zoom-dots').replaceChildren(...ZOOM_LEVELS.map((_, i) => {
      const done = roundOver || i < state.stage;
      return el('span', 'dot' + (done ? ' done' : i === state.stage ? ' now' : ''));
    }));

    // Whose turn
    $('turn-panel').classList.toggle('hidden', !guessing);
    if (guessing) {
      const name = state.players[CloseUp.currentPlayer(state)].name;
      const label = $('turn-player');
      if (label.textContent !== name) {
        label.textContent = name;
        label.parentElement.classList.remove('pulse');
        void label.offsetWidth; // restart the animation
        label.parentElement.classList.add('pulse');
      }
      const input = $('guess-input');
      input.value = '';
      showGuess();
      // With the on-screen keyboard we never focus the box: on a phone that
      // would open the phone's own keyboard.
      if (!softKeys()) input.focus();
      // and keep the picture in view for every new turn
      else document.querySelector('main').scrollTop = 0;
    }

    // Last wrong guess, with the "that counts" button
    const last = state.guesses[state.guesses.length - 1];
    const canOverrule = last && !last.correct && !last.pass && !(roundOver && state.result.winner !== null);
    // Keeps its space when empty so the picture doesn't jump.
    $('last-guess').classList.toggle('invisible', !canOverrule);
    if (canOverrule) {
      $('last-guess-text').textContent = '✗ ' + state.players[last.player].name + ' guessed “' + last.text + '”';
    }

    // Round result
    $('round-over-panel').classList.toggle('hidden', !roundOver);
    if (roundOver) {
      const { winner, points: won } = state.result;
      const winning = state.guesses.find((g) => g.correct);
      $('round-scores').textContent = state.players.map((p) => p.name + ': ' + p.score).join('  ·  ');
      $('round-over-title').textContent = winner === null
        ? 'Nobody got it!'
        : '🎉 ' + state.players[winner].name + ' got it!';
      $('round-over-detail').textContent =
        'It was “' + round.answer + '”.' +
        (winner === null ? '' : ' +' + points(won) + ' at zoom ' + (winning.stage + 1) + ' of ' + ZOOM_LEVELS.length +
          (winning.overruled ? ' (the group agreed).' : '.'));
      const next = $('btn-next');
      next.textContent = state.roundIndex === state.rounds.length - 1 ? 'See final scores' : 'Next picture';
      // A short pause so a held Enter key doesn't skip the reveal.
      next.disabled = true;
      setTimeout(() => {
        next.disabled = false;
        next.focus();
      }, 700);
    }

    renderScoreboard();
    renderGuessLog();
  }

  function renderScoreboard() {
    const current = CloseUp.currentPlayer(state);
    const excluded = CloseUp.currentRound(state).excluded || [];
    const sittingOut = CloseUp.eligiblePlayers(state).length < state.players.length;
    $('scoreboard').replaceChildren(...state.players.map((p, i) => {
      const li = el('li', i === current ? 'current' : '');
      const name = el('span', 'name', p.name);
      if (sittingOut && excluded.includes(i)) name.append(el('small', 'muted', ' sitting out (added this photo)'));
      li.append(name, el('span', 'score', String(p.score)));
      return li;
    }));
  }

  function renderGuessLog() {
    const items = [];
    let stage = -1;
    for (const g of state.guesses) {
      if (g.stage !== stage) {
        stage = g.stage;
        items.push(el('li', 'stage', 'Zoom ' + (stage + 1) + ' · ' + points(POINTS[stage])));
      }
      const li = el('li', g.correct ? 'right' : 'wrong');
      li.append(el('span', 'who', state.players[g.player].name));
      li.append(g.pass ? el('em', 'muted', 'passed') : el('span', 'what', g.text));
      if (!g.pass) li.append(el('span', 'mark', g.correct ? '✓' : '✗'));
      items.push(li);
    }
    if (items.length === 0) items.push(el('li', 'muted', 'No guesses yet.'));
    $('guess-log').replaceChildren(...items);
    const log = $('guess-log');
    log.scrollTop = log.scrollHeight;
  }

  // ---------- results ----------
  function showResults() {
    showScreen('results');
    const ranked = state.players.map((p) => p).sort((a, b) => b.score - a.score);
    const top = ranked[0].score;
    const winners = ranked.filter((p) => p.score === top);
    $('winner-title').textContent = state.players.length === 1
      ? 'You scored ' + points(top) + '!'
      : winners.length === 1
        ? '🏆 ' + winners[0].name + ' wins!'
        : '🤝 It’s a tie: ' + winners.map((p) => p.name).join(' & ') + '!';
    const medals = ['🥇', '🥈', '🥉'];
    let rank = 0;
    $('final-scores').replaceChildren(...ranked.map((p, i) => {
      if (i > 0 && p.score < ranked[i - 1].score) rank = i;
      const li = el('li', rank === 0 ? 'winner' : '');
      li.append(el('span', 'medal', medals[rank] || ''), el('span', 'name', p.name), el('span', 'score', points(p.score)));
      return li;
    }));
  }

  function backToMenu() {
    viewer.cancel();
    hideBanner();
    showScreen('setup');
    refreshSetup();
  }

  // ---------- on-screen keyboard ----------
  const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

  function softKeys() {
    return document.body.classList.contains('soft-keys');
  }

  function applyKeyboardMode() {
    const soft = $('use-soft-keys').checked;
    document.body.classList.toggle('soft-keys', soft);
    const input = $('guess-input');
    input.readOnly = soft; // can't be typed into, so the phone keyboard never opens
    input.inputMode = soft ? 'none' : 'text';
    $('use-key-popup').disabled = !soft;
    document.body.classList.toggle('key-popups', soft && $('use-key-popup').checked);
    showGuess();
  }

  // With the on-screen keyboard the guess is shown as plain text, not in the
  // text box: some phone browsers only repaint a text box once the finger
  // lifts, so letters seemed to wait for the release.
  function showGuess() {
    const box = $('guess-display');
    const text = $('guess-input').value;
    if (text) box.replaceChildren(el('span', 'typed', text));
    else box.replaceChildren(el('span', 'placeholder', $('guess-input').placeholder));
    box.scrollLeft = box.scrollWidth; // keep the end of a long guess in view
  }

  function buildSoftKeyboard() {
    const board = $('soft-keyboard');
    const key = (label, value, className = '') => {
      const b = el('button', 'key ' + className, label);
      b.type = 'button';
      b.dataset.key = value;
      return b;
    };
    KEY_ROWS.forEach((letters, i) => {
      const row = el('div', 'kb-row');
      for (const ch of letters) row.append(key(ch.toUpperCase(), ch));
      if (i === KEY_ROWS.length - 1) {
        const back = key('⌫', 'back', 'wide');
        back.setAttribute('aria-label', 'Delete');
        row.append(back);
      }
      board.append(row);
    });
    const bottom = el('div', 'kb-row');
    bottom.append(key('Pass', 'pass', 'wide'), key('space', ' ', 'space'), key('Guess', 'enter', 'wide primary'));
    board.append(bottom);

    // Keys type on touch-down, not on click: a click only fires when the
    // finger lifts, and the browser drops it if the finger slid a little or
    // the next finger landed first, so fast typing lost letters. Guess and
    // Pass still wait for the finger to lift on the key, so a stray touch
    // can't end a turn.
    const ACT_ON_RELEASE = new Set(['enter', 'pass']);
    let repeatTimer = null;
    const stopRepeat = () => { clearTimeout(repeatTimer); repeatTimer = null; };

    // Feedback a finger can feel and see, like a phone keyboard: the letter
    // pops up above the key (the finger hides the key itself), the key stays
    // lit long enough to notice on a quick tap, and Android phones give a
    // tiny buzz.
    const popup = el('div', 'key-popup');
    popup.setAttribute('aria-hidden', 'true');
    board.append(popup);
    let popupKey = null;
    const MIN_LIT_MS = 90;
    const effects = () => document.body.classList.contains('key-popups');
    const press = (b) => {
      clearTimeout(b.unlightTimer);
      b.litAt = performance.now();
      b.classList.add('pressed');
      if (effects() && b.dataset.key.length === 1 && b.dataset.key !== ' ') {
        const k = b.getBoundingClientRect();
        const kb = board.getBoundingClientRect();
        popup.textContent = b.textContent;
        popup.style.width = Math.round(k.width + 16) + 'px';
        popup.style.left = Math.round(k.left - kb.left - 8) + 'px';
        popup.style.top = Math.round(k.top - kb.top) + 'px';
        popup.classList.add('show');
        popupKey = b;
      }
      if (navigator.vibrate) navigator.vibrate(8);
    };
    const unpress = (b) => {
      const wait = effects() ? Math.max(0, MIN_LIT_MS - (performance.now() - (b.litAt || 0))) : 0;
      clearTimeout(b.unlightTimer);
      b.unlightTimer = setTimeout(() => {
        b.classList.remove('pressed');
        if (popupKey === b) { popup.classList.remove('show'); popupKey = null; }
      }, wait);
    };

    board.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button[data-key]');
      if (!b || e.button > 0) return;
      e.preventDefault(); // no focus change, text selection or long-press menu
      press(b);
      const k = b.dataset.key;
      if (ACT_ON_RELEASE.has(k)) return;
      softKey(k);
      if (k === 'back') { // hold delete to keep deleting
        stopRepeat();
        const again = (delay) => { repeatTimer = setTimeout(() => { softKey('back'); again(70); }, delay); };
        again(450);
      }
    });
    const release = (e, cancelled) => {
      const b = e.target.closest('button[data-key]');
      if (!b) return;
      unpress(b);
      if (b.dataset.key === 'back') stopRepeat();
      if (cancelled || !ACT_ON_RELEASE.has(b.dataset.key)) return;
      // Touch pointers stay captured by the key they started on, so check
      // the finger is still over it.
      const over = document.elementFromPoint(e.clientX, e.clientY);
      if (over && b.contains(over)) softKey(b.dataset.key);
    };
    board.addEventListener('pointerup', (e) => release(e, false));
    board.addEventListener('pointercancel', (e) => release(e, true));
    board.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') release(e, true);
    }, true);
    // Keys pressed with Enter/Space or a screen reader arrive as a click with
    // no pointer press (detail 0); real taps were already handled above.
    board.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-key]');
      if (b && e.detail === 0) softKey(b.dataset.key);
    });
    board.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function softKey(k) {
    if (!state || state.phase !== 'guessing') return;
    const input = $('guess-input');
    if (k === 'back') input.value = input.value.slice(0, -1);
    else if (k === 'enter') submitGuess();
    else if (k === 'pass') dispatch({ type: 'pass' });
    else if (k === ' ' && (input.value === '' || input.value.endsWith(' '))) return;
    else if (input.value.length < input.maxLength) input.value += k;
    showGuess();
  }

  // An empty guess does nothing (a nudge, not a pass), so nobody loses their
  // turn by tapping Guess too early. Passing is its own button.
  function submitGuess() {
    const input = $('guess-input');
    const text = input.value.trim();
    if (text) {
      dispatch({ type: 'guess', text });
      return;
    }
    for (const box of [input, $('guess-display')]) {
      box.classList.remove('nudge');
      void box.offsetWidth; // restart the animation
      box.classList.add('nudge');
    }
  }

  // ---------- photo library ----------
  const thumbUrls = [];

  async function openLibrary() {
    showScreen('library');
    await renderLibrary();
  }

  async function renderLibrary(focusId) {
    const photos = (await Pictures.PhotoStore.all()).sort((a, b) => a.added - b.added);
    thumbUrls.splice(0).forEach((u) => URL.revokeObjectURL(u));

    const ready = photos.filter((p) => p.answer && p.answer.trim()).length;
    $('library-status').textContent = photos.length === 0
      ? 'No photos yet. Add some from your computer.'
      : countPhotos(photos.length) + ', ' + ready + ' ready to play' +
        (ready < photos.length ? ' (the others need an answer).' : '.');

    $('photo-grid').replaceChildren(...photos.map((photo) => {
      const card = el('div', 'photo-card' + (photo.answer ? '' : ' needs-answer'));
      const url = URL.createObjectURL(photo.blob);
      thumbUrls.push(url);
      const img = el('img', 'thumb');
      img.src = url;
      img.alt = '';
      img.addEventListener('click', () => img.classList.toggle('peek')); // tap to peek on phones
      card.append(img);

      const field = (label, key, placeholder) => {
        const wrap = el('label', 'field');
        wrap.append(el('span', '', label));
        const input = el('input');
        input.type = 'text';
        input.value = photo[key] || '';
        input.placeholder = placeholder;
        input.dataset.key = key;
        input.addEventListener('change', async () => {
          photo[key] = input.value.trim();
          await Pictures.PhotoStore.put(photo);
          Pictures.forget('photo:' + photo.id);
          card.classList.toggle('needs-answer', !photo.answer);
          if (key === 'answer') renderLibraryStatusOnly();
        });
        wrap.append(input);
        return wrap;
      };
      card.append(
        field('Answer', 'answer', 'e.g. the Eiffel Tower'),
        field('Also accept', 'aliases', 'e.g. Eiffel, tower'),
        field('Added by', 'owner', 'player name'),
      );

      const del = el('button', 'link danger', 'Delete');
      del.type = 'button';
      del.addEventListener('click', async () => {
        if (!confirm('Delete this photo from the game?')) return;
        await Pictures.PhotoStore.remove(photo.id);
        Pictures.forget('photo:' + photo.id);
        renderLibrary();
      });
      card.append(del);
      card.dataset.id = photo.id;
      return card;
    }));

    if (focusId) {
      const input = document.querySelector('.photo-card[data-id="' + focusId + '"] input[data-key="answer"]');
      if (input) input.focus();
    }
  }

  async function renderLibraryStatusOnly() {
    const photos = await Pictures.PhotoStore.all();
    const ready = photos.filter((p) => p.answer && p.answer.trim()).length;
    $('library-status').textContent = countPhotos(photos.length) + ', ' + ready + ' ready to play' +
      (ready < photos.length ? ' (the others need an answer).' : '.');
  }

  async function addFiles(files) {
    const status = $('library-status');
    const failed = [];
    let firstId = null;
    let i = 0;
    for (const file of files) {
      i++;
      status.textContent = 'Adding photo ' + i + ' of ' + files.length + '…';
      try {
        const photo = await Pictures.addPhotoFile(file);
        if (!firstId && !photo.answer) firstId = photo.id;
      } catch (e) {
        failed.push(file.name);
      }
    }
    await renderLibrary(firstId);
    if (failed.length) {
      status.textContent += ' Could not read: ' + failed.join(', ') + ' (try JPG or PNG).';
    }
  }

  // ---------- wiring ----------
  function init() {
    const settings = readJson(SETTINGS_KEY, {});
    const names = settings.players && settings.players.length ? settings.players : ['', ''];
    names.forEach((n) => addPlayerRow(n));
    $('use-demo').checked = settings.useDemo ?? true;
    $('use-photos').checked = settings.usePhotos ?? false;
    $('rounds').value = settings.rounds || 6;
    // On by default on phones and tablets (touch is the main way to point).
    $('use-soft-keys').checked = settings.useSoftKeys ?? matchMedia('(pointer: coarse)').matches;
    $('use-key-popup').checked = settings.keyPopup ?? false;
    buildSoftKeyboard();
    applyKeyboardMode();
    for (const id of ['use-soft-keys', 'use-key-popup']) {
      $(id).addEventListener('change', () => {
        applyKeyboardMode();
        saveSettings();
      });
    }

    $('btn-add-player').addEventListener('click', () => {
      addPlayerRow().focus();
      saveSettings();
    });
    for (const id of ['use-demo', 'use-photos', 'rounds']) $(id).addEventListener('change', saveSettings);
    $('btn-start').addEventListener('click', startGame);
    $('btn-resume').addEventListener('click', resumeGame);
    $('btn-library').addEventListener('click', openLibrary);
    $('btn-library-done').addEventListener('click', backToMenu);
    $('photo-input').addEventListener('change', (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      if (files.length) addFiles(files);
    });

    $('guess-form').addEventListener('submit', (e) => {
      e.preventDefault();
      submitGuess();
    });
    // A real keyboard still works when the on-screen one is showing
    // (tablets with a keyboard, touchscreen laptops).
    document.addEventListener('keydown', (e) => {
      if (!softKeys() || !state || state.phase !== 'guessing') return;
      if ($('screen-play').classList.contains('hidden') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') softKey('enter');
      else if (e.key === 'Backspace') softKey('back');
      else if (/^[a-z0-9' -]$/i.test(e.key)) softKey(e.key.toLowerCase());
      else return;
      e.preventDefault();
    });
    $('btn-pass').addEventListener('click', () => dispatch({ type: 'pass' }));
    $('btn-overrule').addEventListener('click', () => dispatch({ type: 'overrule' }));
    $('btn-next').addEventListener('click', () => dispatch({ type: 'nextRound' }));
    $('btn-quit').addEventListener('click', () => {
      if (confirm('Leave this game? You can resume it from the menu.')) backToMenu();
    });
    $('btn-menu').addEventListener('click', backToMenu);
    $('btn-again').addEventListener('click', () => {
      showScreen('setup');
      startGame();
    });

    refreshSetup();
  }

  init();
})();
