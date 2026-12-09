// Picture sources: a built-in emoji demo pack (drawn as vectors, so it stays
// sharp at any zoom) and the players' own photos saved in this browser.
//
// Every picture has: { id, answer, aliases[], owner, width, height,
//                      draw(ctx, sx, sy, sw, sh, dw, dh) }
// draw() paints the source rectangle (sx, sy, sw, sh) into (0, 0, dw, dh).
(function (global) {
  'use strict';

  // ---------- Demo pack ----------
  // [emoji, answer, other accepted answers]
  const EMOJI = [
    ['🍕', 'pizza', ['pizza slice']],
    ['🦒', 'giraffe', []],
    ['🚲', 'bicycle', ['bike', 'push bike']],
    ['🍍', 'pineapple', []],
    ['🐙', 'octopus', []],
    ['🎸', 'guitar', ['electric guitar']],
    ['🚀', 'rocket', ['spaceship', 'rocket ship']],
    ['🍉', 'watermelon', ['melon']],
    ['🌵', 'cactus', ['cacti']],
    ['🐌', 'snail', []],
    ['🍔', 'hamburger', ['burger', 'cheeseburger']],
    ['☂️', 'umbrella', ['brolly']],
    ['🐧', 'penguin', []],
    ['🍓', 'strawberry', []],
    ['🌋', 'volcano', []],
    ['🦀', 'crab', []],
    ['🎈', 'balloon', []],
    ['🎷', 'saxophone', ['sax']],
    ['🌻', 'sunflower', []],
    ['🦋', 'butterfly', []],
    ['🥐', 'croissant', []],
    ['🦓', 'zebra', []],
    ['🦚', 'peacock', []],
    ['🥑', 'avocado', []],
    ['🍦', 'ice cream', ['ice cream cone', 'soft serve', 'whippy']],
    ['🧸', 'teddy bear', ['teddy']],
    ['⏰', 'alarm clock', ['clock']],
    ['🚜', 'tractor', []],
    ['⛄', 'snowman', []],
    ['🍄', 'mushroom', ['toadstool']],
    ['🥦', 'broccoli', []],
    ['🦉', 'owl', []],
    ['🦔', 'hedgehog', []],
    ['📷', 'camera', []],
    ['🧀', 'cheese', []],
    ['🐢', 'turtle', ['tortoise']],
    ['🦜', 'parrot', ['macaw']],
    ['🍩', 'doughnut', ['donut']],
    ['🚁', 'helicopter', []],
    ['🎻', 'violin', ['fiddle']],
    ['🌈', 'rainbow', []],
    ['🦈', 'shark', []],
    ['🐝', 'bee', ['bumblebee', 'honeybee']],
    ['🍋', 'lemon', []],
    ['🎃', 'pumpkin', ['jack o lantern']],
    ['🐞', 'ladybird', ['ladybug']],
    ['🦞', 'lobster', []],
    ['🧁', 'cupcake', ['fairy cake', 'muffin']],
    // Only add new entries at the end: a picture's id is its position here.

    // Faces and symbols
    ['😂', 'laughing', ['tears of joy', 'crying laughing', 'laughing face', 'lol']],
    ['😍', 'heart eyes', ['in love', 'heart eyes face']],
    ['😎', 'sunglasses', ['cool', 'cool face', 'shades']],
    ['😭', 'crying', ['sobbing', 'crying face', 'sad']],
    ['🤔', 'thinking', ['thinking face', 'hmm']],
    ['😴', 'sleeping', ['sleepy', 'asleep', 'zzz', 'sleeping face']],
    ['😱', 'screaming', ['scream', 'shocked', 'screaming face']],
    ['🤡', 'clown', []],
    ['💩', 'poo', ['poop', 'pile of poo']],
    ['👻', 'ghost', []],
    ['💀', 'skull', []],
    ['👽', 'alien', []],
    ['🤖', 'robot', []],
    ['👀', 'eyes', []],
    ['💋', 'kiss', ['lips', 'kiss mark']],
    ['👋', 'waving hand', ['wave', 'hello', 'hand']],
    ['💪', 'muscle', ['flexed biceps', 'bicep', 'flex', 'arm', 'strong arm']],
    ['❤️', 'heart', ['red heart', 'love']],
    ['🔥', 'fire', ['flame', 'flames']],
    ['👍', 'thumbs up', ['thumb', 'like']],
    ['👏', 'clapping', ['clap', 'clapping hands', 'applause']],
    ['🙏', 'praying hands', ['pray', 'prayer', 'please', 'thank you', 'high five', 'folded hands']],
    ['💯', 'hundred', ['100', 'one hundred', 'hundred points']],
    ['🎉', 'party popper', ['party', 'popper', 'tada']],

    // Nature and weather
    ['☀️', 'sun', ['sunny', 'sunshine']],
    ['🌙', 'moon', ['crescent moon', 'crescent']],
    ['⭐', 'star', []],
    ['⚡', 'lightning', ['lightning bolt', 'thunder', 'zap', 'bolt']],
    ['❄️', 'snowflake', []],
    ['🌊', 'ocean wave', ['wave', 'sea', 'tsunami']],
    ['☁️', 'cloud', []],
    ['🌪️', 'tornado', ['twister', 'whirlwind']],
    ['🌍', 'earth', ['globe', 'world', 'planet earth']],
    ['🪐', 'saturn', ['ringed planet', 'planet']],
    ['🌹', 'rose', []],
    ['🌷', 'tulip', []],
    ['🌲', 'pine tree', ['tree', 'evergreen', 'fir tree', 'fir']],
    ['🍁', 'maple leaf', ['leaf', 'autumn leaf']],
    ['🍀', 'four leaf clover', ['clover', 'shamrock', 'lucky clover']],
    ['🌴', 'palm tree', ['palm']],

    // Animals
    ['🐶', 'dog', ['puppy', 'dog face']],
    ['🐱', 'cat', ['kitten', 'cat face']],
    ['🐭', 'mouse', []],
    ['🐹', 'hamster', []],
    ['🐰', 'rabbit', ['bunny']],
    ['🦊', 'fox', []],
    ['🐻', 'bear', []],
    ['🐼', 'panda', []],
    ['🐨', 'koala', []],
    ['🐯', 'tiger', []],
    ['🦁', 'lion', []],
    ['🐮', 'cow', []],
    ['🐷', 'pig', []],
    ['🐸', 'frog', []],
    ['🐵', 'monkey', []],
    ['🐔', 'chicken', ['hen']],
    ['🦆', 'duck', []],
    ['🦅', 'eagle', []],
    ['🐺', 'wolf', []],
    ['🐴', 'horse', ['pony']],
    ['🦄', 'unicorn', []],
    ['🐛', 'caterpillar', ['bug', 'worm']],
    ['🕷️', 'spider', []],
    ['🐍', 'snake', []],
    ['🦎', 'lizard', ['gecko']],
    ['🦖', 'dinosaur', ['t rex', 'trex', 'tyrannosaurus']],
    ['🐡', 'pufferfish', ['blowfish', 'puffer fish']],
    ['🐠', 'tropical fish', ['fish']],
    ['🐬', 'dolphin', []],
    ['🐳', 'whale', []],
    ['🐊', 'crocodile', ['alligator', 'croc']],
    ['🐆', 'leopard', ['cheetah', 'jaguar']],
    ['🦘', 'kangaroo', []],
    ['🐘', 'elephant', []],
    ['🦏', 'rhino', ['rhinoceros']],
    ['🐪', 'camel', []],
    ['🦙', 'llama', ['alpaca']],
    ['🐿️', 'squirrel', ['chipmunk']],
    ['🦇', 'bat', []],
    ['🐑', 'sheep', ['lamb', 'ewe']],
    ['🦌', 'deer', ['reindeer', 'stag']],
    ['🦍', 'gorilla', ['ape']],
    ['🦩', 'flamingo', []],
    ['🦥', 'sloth', []],

    // Food and drink
    ['🍎', 'apple', []],
    ['🍌', 'banana', []],
    ['🍇', 'grapes', []],
    ['🍒', 'cherries', []],
    ['🍑', 'peach', []],
    ['🥝', 'kiwi', ['kiwi fruit']],
    ['🥥', 'coconut', []],
    ['🍆', 'aubergine', ['eggplant']],
    ['🥕', 'carrot', []],
    ['🌽', 'corn', ['sweetcorn', 'corn on the cob', 'maize']],
    ['🌶️', 'chilli', ['chili', 'hot pepper', 'chilli pepper', 'pepper']],
    ['🍅', 'tomato', []],
    ['🥔', 'potato', []],
    ['🧅', 'onion', []],
    ['🍞', 'bread', ['loaf']],
    ['🥖', 'baguette', ['french bread', 'french stick']],
    ['🥞', 'pancakes', ['pancake stack']],
    ['🥓', 'bacon', []],
    ['🍗', 'chicken leg', ['drumstick', 'chicken drumstick']],
    ['🌭', 'hot dog', []],
    ['🍟', 'fries', ['chips', 'french fries']],
    ['🌮', 'taco', []],
    ['🌯', 'burrito', ['wrap']],
    ['🍝', 'spaghetti', ['pasta']],
    ['🍜', 'noodles', ['ramen', 'noodle soup']],
    ['🍣', 'sushi', []],
    ['🍤', 'prawn', ['shrimp', 'fried shrimp', 'tempura']],
    ['🍪', 'cookie', ['biscuit']],
    ['🎂', 'birthday cake', ['cake']],
    ['🍫', 'chocolate', ['chocolate bar']],
    ['🍭', 'lollipop', ['lolly']],
    ['🍯', 'honey', ['honey pot']],
    ['☕', 'coffee', ['tea', 'hot drink', 'mug']],
    ['🍺', 'beer', ['pint', 'beer mug']],
    ['🍷', 'wine', ['red wine', 'wine glass']],
    ['🍿', 'popcorn', []],
    ['🥚', 'egg', []],
    ['🍳', 'fried egg', ['frying pan']],

    // Vehicles and places
    ['🚗', 'car', []],
    ['🚌', 'bus', []],
    ['🚒', 'fire engine', ['fire truck', 'firetruck']],
    ['🚑', 'ambulance', []],
    ['🚓', 'police car', []],
    ['🏎️', 'racing car', ['race car', 'formula 1', 'f1 car']],
    ['🏍️', 'motorbike', ['motorcycle']],
    ['🚂', 'train', ['steam train', 'locomotive', 'steam engine']],
    ['✈️', 'aeroplane', ['airplane', 'plane', 'jet']],
    ['⛵', 'sailboat', ['sailing boat', 'boat', 'yacht']],
    ['🛸', 'ufo', ['flying saucer']],
    ['🏠', 'house', ['home']],
    ['🏰', 'castle', []],
    ['🎡', 'ferris wheel', ['big wheel']],
    ['🎢', 'roller coaster', ['rollercoaster']],
    ['🚦', 'traffic light', ['traffic lights']],

    // Things
    ['⚽', 'football', ['soccer ball', 'soccer', 'ball']],
    ['🏀', 'basketball', []],
    ['🎲', 'dice', ['die']],
    ['🏆', 'trophy', ['cup']],
    ['👑', 'crown', []],
    ['💎', 'diamond', ['gem', 'jewel']],
    ['🎁', 'present', ['gift', 'wrapped gift']],
    ['🎄', 'christmas tree', ['xmas tree']],
    ['🔑', 'key', []],
    ['💡', 'light bulb', ['bulb', 'lightbulb', 'idea']],
    ['📱', 'mobile phone', ['phone', 'smartphone', 'cell phone', 'iphone']],
    ['💻', 'laptop', ['computer']],
    ['🎧', 'headphones', []],
    ['🎮', 'game controller', ['controller', 'joystick', 'gamepad', 'video game']],
  ];

  const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  const BACKGROUNDS = ['#f7e8d0', '#dcefe6', '#e4e1f5', '#f6dede', '#dde9f6', '#f3f0d2'];
  const EMOJI_SIZE = 1000; // logical canvas size of an emoji picture

  function demoIds() {
    return EMOJI.map((_, i) => 'demo:' + i);
  }

  // Every answer and accepted answer in the demo pack.
  function demoAnswers() {
    return EMOJI.flatMap(([, answer, aliases]) => [answer, ...aliases]);
  }

  function makeEmojiPicture(index) {
    const [char, answer, aliases] = EMOJI[index];
    const fontPx = 760;
    const font = fontPx + 'px ' + EMOJI_FONT;

    // Measure once so the glyph is centred exactly.
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const m = probe.measureText(char);
    const glyphW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const x = EMOJI_SIZE / 2 - glyphW / 2 + m.actualBoundingBoxLeft;
    const y = EMOJI_SIZE / 2 - glyphH / 2 + m.actualBoundingBoxAscent;

    return {
      id: 'demo:' + index,
      answer,
      aliases,
      owner: '',
      width: EMOJI_SIZE,
      height: EMOJI_SIZE,
      draw(ctx, sx, sy, sw, sh, dw, dh) {
        ctx.save();
        ctx.fillStyle = BACKGROUNDS[index % BACKGROUNDS.length];
        ctx.fillRect(0, 0, dw, dh);
        ctx.scale(dw / sw, dh / sh);
        ctx.translate(-sx, -sy);
        ctx.font = font;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(char, x, y);
        ctx.restore();
      },
    };
  }

  // ---------- Photo store (IndexedDB, stays in this browser) ----------
  const DB_NAME = 'closeup';
  const STORE = 'photos';
  let dbPromise = null;

  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  async function tx(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const result = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }

  const PhotoStore = {
    all: () => tx('readonly', (s) => s.getAll()),
    get: (id) => tx('readonly', (s) => s.get(id)),
    put: (photo) => tx('readwrite', (s) => s.put(photo)),
    remove: (id) => tx('readwrite', (s) => s.delete(id)),
  };

  const MAX_PHOTO_SIZE = 2000;

  // Shrink big camera photos before saving them.
  async function addPhotoFile(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_PHOTO_SIZE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    const guess = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const photo = {
      id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      blob,
      width: w,
      height: h,
      // Camera file names (IMG_1234) make bad answers, so only pre-fill real words.
      answer: /\d{3,}/.test(guess) ? '' : guess,
      aliases: '',
      owner: '',
      added: Date.now(),
    };
    await PhotoStore.put(photo);
    return photo;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load picture'));
      img.src = src;
    });
  }

  async function makePhotoPicture(photo) {
    const img = await loadImage(URL.createObjectURL(photo.blob));
    return {
      id: 'photo:' + photo.id,
      answer: photo.answer,
      aliases: global.Answers.splitList(photo.aliases),
      owner: photo.owner || '',
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw(ctx, sx, sy, sw, sh, dw, dh) {
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      },
    };
  }

  // ---------- Lookup ----------
  const cache = new Map();

  async function get(id) {
    if (cache.has(id)) return cache.get(id);
    let picture;
    if (id.startsWith('demo:')) {
      const index = Number(id.slice(5));
      if (!EMOJI[index]) throw new Error('Unknown demo picture ' + id);
      picture = makeEmojiPicture(index);
    } else if (id.startsWith('photo:')) {
      const photo = await PhotoStore.get(id.slice(6));
      if (!photo) throw new Error('That photo has been deleted');
      picture = await makePhotoPicture(photo);
    } else {
      throw new Error('Unknown picture ' + id);
    }
    cache.set(id, picture);
    return picture;
  }

  function forget(id) {
    cache.delete(id);
  }

  // ---------- Choosing the first close-up ----------
  // Try many candidate spots, score how much colour variation the very first
  // close-up window would show, and pick one with real detail (a flat patch
  // of colour would be impossible) but not the busiest spot (a giveaway).
  function chooseFocus(picture, random = Math.random) {
    const SIZE = 300; // analysis resolution (square, aspect doesn't matter here)
    const level = global.CloseUp.ZOOM_LEVELS[0];
    const fallback = { x: 0.3 + random() * 0.4, y: 0.3 + random() * 0.4 };

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let data;
    try {
      picture.draw(ctx, 0, 0, picture.width, picture.height, SIZE, SIZE);
      data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    } catch (e) {
      return fallback; // e.g. the browser refused to let us read the pixels
    }

    // Summed-area tables of each channel and its square, so any window's
    // variance is a few lookups.
    const W = SIZE + 1;
    const sums = Array.from({ length: 6 }, () => new Float64Array(W * W));
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const p = (y * SIZE + x) * 4;
        const o = (y + 1) * W + (x + 1);
        for (let c = 0; c < 3; c++) {
          const v = data[p + c];
          const s = sums[c], q = sums[c + 3];
          s[o] = v + s[o - 1] + s[o - W] - s[o - W - 1];
          q[o] = v * v + q[o - 1] + q[o - W] - q[o - W - 1];
        }
      }
    }
    const boxSum = (t, x0, y0, x1, y1) => t[y1 * W + x1] - t[y0 * W + x1] - t[y1 * W + x0] + t[y0 * W + x0];

    const win = Math.max(4, Math.round(SIZE * level));
    const half = win / 2;
    const candidates = [];
    const STEPS = 60;
    for (let gy = 0; gy < STEPS; gy++) {
      for (let gx = 0; gx < STEPS; gx++) {
        const cx = ((gx + 0.5) / STEPS) * SIZE;
        const cy = ((gy + 0.5) / STEPS) * SIZE;
        const x0 = Math.round(Math.min(Math.max(cx - half, 0), SIZE - win));
        const y0 = Math.round(Math.min(Math.max(cy - half, 0), SIZE - win));
        const n = win * win;
        let variance = 0;
        for (let c = 0; c < 3; c++) {
          const mean = boxSum(sums[c], x0, y0, x0 + win, y0 + win) / n;
          variance += boxSum(sums[c + 3], x0, y0, x0 + win, y0 + win) / n - mean * mean;
        }
        candidates.push({ x: cx / SIZE, y: cy / SIZE, detail: Math.sqrt(Math.max(0, variance)) });
      }
    }

    const textured = candidates.filter((c) => c.detail > 25).sort((a, b) => a.detail - b.detail);
    if (textured.length === 0) return fallback;
    // Upper-middle band of detail: hard but not hopeless.
    const lo = Math.floor(textured.length * 0.4);
    const hi = Math.max(lo + 1, Math.floor(textured.length * 0.85));
    const pick = textured[lo + Math.floor(random() * (hi - lo))];
    const jitter = 0.5 / STEPS;
    return {
      x: pick.x + (random() * 2 - 1) * jitter,
      y: pick.y + (random() * 2 - 1) * jitter,
    };
  }

  global.Pictures = {
    demoIds,
    demoAnswers,
    demoCount: EMOJI.length,
    PhotoStore,
    addPhotoFile,
    get,
    forget,
    chooseFocus,
  };
})(window);
