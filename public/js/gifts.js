// The gifting journey's content, shared by the pages and the server (which checks answers against it).
// Plain data and pure functions: no DOM, no imports.

// ---------- 1. Santa's rulebook: the gifting guide ----------
// kind: 'do' or 'dont'; feature: shown wide at the top
export const GUIDE = [
  {
    icon: '✍️', kind: 'do', feature: true, title: 'Personalise it, even a little',
    text: 'Their name on the tag, their initials on a notebook, their favourite colour, an inside joke from the team chat. A ₹300 mug with their nickname beats a ₹1,500 gift that could be for anyone.',
  },
  {
    icon: '🛵', kind: 'dont', title: 'No 10-minute Blinkit dash',
    text: 'A last-minute quick-commerce order on the 23rd screams “I forgot.” Order by 20 Dec so there’s time to personalise and wrap it properly.',
  },
  {
    icon: '🕵️', kind: 'do', title: 'Read their picks, then stalk responsibly',
    text: 'Start with what they told the elves. Then look at their desk: mugs, plants, stickers and the snack drawer are all clues.',
  },
  {
    icon: '⏱️', kind: 'do', title: 'The 3-second rule',
    text: 'If they’d say “oh, nice!” within three seconds, it’s a winner. If it’s “oh… nice”, keep looking.',
  },
  {
    icon: '🗿', kind: 'dont', title: 'No random showpieces',
    text: 'Nobody has ever said “I wish I had one more showpiece.” Pick something they’ll actually reach for.',
  },
  {
    icon: '🍫', kind: 'do', title: 'Edible never gets regifted',
    text: 'Treats get eaten, not shelved. Just check their “Please, no” list first.',
  },
  {
    icon: '💸', kind: 'do', title: 'Thoughtful isn’t expensive',
    text: 'Stick to the budget. Showing that you noticed something beats showing that you spent a lot.',
  },
  {
    icon: '🎀', kind: 'do', title: 'Wrap it, then leave a riddle',
    text: 'Newspaper, a ribbon and a doodle on the tag. Sign it with a cryptic clue, not your name, and keep the mystery alive.',
  },
];

// ---------- 2. six questions about what someone likes ----------
// type 'one' = pick one, 'many' = pick up to `max`; `sub` is the small line under each option
export const QUESTIONS = [
  {
    id: 'vibe', type: 'one', icon: '🎭', title: 'Pick your festive alter ego',
    hint: 'The one that sounds most like you on a Sunday.',
    options: [
      { id: 'cozy', icon: '🛋️', label: 'Cozy homebody', sub: 'Blanket, series, do not disturb' },
      { id: 'desk', icon: '💻', label: 'Desk warrior', sub: 'My setup is my personality' },
      { id: 'food', icon: '🍜', label: 'Snack goblin', sub: 'Will work for food' },
      { id: 'plant', icon: '🌿', label: 'Plant parent', sub: 'They all have names' },
      { id: 'creative', icon: '🎨', label: 'Creative soul', sub: 'Doodles in every meeting' },
      { id: 'fitness', icon: '🏃', label: 'Fitness freak', sub: 'Steps before slides' },
    ],
  },
  {
    id: 'loves', type: 'many', max: 2, icon: '✨', title: 'What makes your eyes light up?',
    hint: 'Pick up to two.',
    options: [
      { id: 'tech', icon: '🔌', label: 'Gadgets & tech', sub: 'If it charges, I want it' },
      { id: 'books', icon: '📚', label: 'Books & stationery', sub: 'A new notebook = a new me' },
      { id: 'treats', icon: '🍪', label: 'Food & treats', sub: 'Snacks are a love language' },
      { id: 'home', icon: '🕯️', label: 'Home & decor', sub: 'Making corners cozy' },
      { id: 'selfcare', icon: '🧖', label: 'Self-care', sub: 'Face masks and early nights' },
      { id: 'games', icon: '🎲', label: 'Games & fun', sub: 'Competitive at Ludo, sorry' },
    ],
  },
  {
    id: 'style', type: 'one', icon: '🎁', title: 'The perfect gift feels…',
    hint: 'This tells your Santa what kind of gift to go for.',
    options: [
      { id: 'useful', icon: '🛠️', label: 'Useful every day', sub: 'I’ll use it till it breaks' },
      { id: 'funny', icon: '😂', label: 'Makes me laugh', sub: 'Bonus points for a pun' },
      { id: 'sentimental', icon: '💌', label: 'Personal & sentimental', sub: 'Something with a story' },
      { id: 'fancy', icon: '💎', label: 'A little fancy', sub: 'Treat me like a client' },
    ],
  },
  {
    id: 'palette', type: 'one', icon: '🎨', title: 'Pick your colour palette',
    hint: 'For choosing the colour of the gift, the wrapping or the ribbon.',
    options: [
      { id: 'mono', icon: '🖤', label: 'Monochrome', sub: 'Black, white, grey', swatch: ['#111111', '#8a8a8a', '#f4f4f4'] },
      { id: 'pastel', icon: '🌸', label: 'Pastels', sub: 'Soft and dreamy', swatch: ['#f7c6d9', '#c9e4f5', '#d8f0c6'] },
      { id: 'bright', icon: '🌈', label: 'Loud & bright', sub: 'The more the merrier', swatch: ['#ff3b5c', '#ffcc00', '#1fb3ff'] },
      { id: 'earthy', icon: '🍂', label: 'Earthy', sub: 'Browns, greens, terracotta', swatch: ['#7a5230', '#6b8f47', '#c66b3d'] },
      { id: 'gold', icon: '✨', label: 'Gold & sparkle', sub: 'Festive, all year round', swatch: ['#e0aa45', '#fff1c2', '#8a1c2b'] },
    ],
  },
  {
    id: 'brew', type: 'one', icon: '☕', title: 'What’s in your mug at 11 am?',
    hint: 'This matters more than you think.',
    options: [
      { id: 'coffee', icon: '☕', label: 'Coffee, obviously', sub: 'Personality: caffeinated' },
      { id: 'tea', icon: '🍵', label: 'Chai / tea', sub: 'Cutting chai > everything' },
      { id: 'both', icon: '🔁', label: 'Whatever’s hot', sub: 'I’m not picky' },
      { id: 'none', icon: '🥤', label: 'Neither, thanks', sub: 'Water, juice, vibes' },
    ],
  },
  {
    id: 'avoid', type: 'many', max: 3, icon: '🙅', title: 'Please, no…',
    hint: 'Your Santa will steer clear. Pick up to three, or none.',
    options: [
      { id: 'scented', icon: '🌸', label: 'Scented stuff', sub: 'Candles, sprays, perfumes' },
      { id: 'sugar', icon: '🍬', label: 'Sweets & sugar', sub: 'Watching the sugar' },
      { id: 'clutter', icon: '🗿', label: 'Showpieces & clutter', sub: 'No dust collectors' },
      { id: 'clothing', icon: '🧦', label: 'Clothes', sub: 'Size guessing is risky' },
    ],
  },
];
export const WISH_MAX = 240;
export const NICK_MAX = 30;
// quick starters for the wish box
export const WISH_STARTERS = ['My favourite snack is ', 'I collect ', 'I’m a big fan of ', 'My desk is missing ', 'My mug size is '];

/** check answers from a form or request; returns { prefs } or { error } */
export function cleanPrefs(input = {}) {
  const prefs = {};
  for (const q of QUESTIONS) {
    const ids = new Set(q.options.map((o) => o.id));
    const v = input[q.id];
    if (q.type === 'one') {
      if (!ids.has(v)) return { error: `Answer “${q.title}”.` };
      prefs[q.id] = v;
    } else {
      const list = Array.isArray(v) ? [...new Set(v)].filter((x) => ids.has(x)) : [];
      if (list.length > q.max) return { error: `Pick at most ${q.max} for “${q.title}”.` };
      if (q.id === 'loves' && !list.length) return { error: `Pick at least one for “${q.title}”.` };
      prefs[q.id] = list;
    }
  }
  const tidy = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
  prefs.wish = tidy(input.wish, WISH_MAX);
  prefs.nickname = tidy(input.nickname, NICK_MAX);
  return { prefs };
}

/** answers with every field present (older saved answers may miss the newer questions) */
export function blankAnswers(saved) {
  const a = { wish: saved?.wish || '', nickname: saved?.nickname || '' };
  for (const q of QUESTIONS) a[q.id] = q.type === 'one' ? saved?.[q.id] ?? null : [...(saved?.[q.id] || [])];
  return a;
}

/** the label (with icon) of an answer, for showing someone's picks */
export function answerLabel(qid, oid) {
  const o = QUESTIONS.find((q) => q.id === qid)?.options.find((x) => x.id === oid);
  return o ? `${o.icon ? o.icon + ' ' : ''}${o.label}` : oid;
}

// ---------- 3. gift ideas, tagged by the answers they suit ----------
// tags: a vibe, loves, a style (useful / funny / sentimental / fancy), a drink, or something to avoid
export const CATALOG = [
  { name: 'A weighted lap blanket in a festive print', tags: ['cozy', 'home', 'useful'] },
  { name: 'Fuzzy socks and a “Do not disturb, I’m hibernating” door sign', tags: ['cozy', 'games', 'clothing', 'funny'] },
  { name: 'A jar of warm fairy lights for their desk or bedside', tags: ['cozy', 'home', 'clutter', 'sentimental'] },
  { name: 'A pine-and-cinnamon soy candle', tags: ['cozy', 'home', 'scented', 'fancy'] },
  { name: 'A big desk mat in their colours', tags: ['desk', 'tech', 'useful'] },
  { name: 'A cable organiser plus sticky notes that say “Per my last email”', tags: ['desk', 'books', 'funny'] },
  { name: 'A wireless charging stand', tags: ['desk', 'tech', 'useful', 'fancy'] },
  { name: 'A mini desk vacuum for keyboard crumbs', tags: ['desk', 'tech', 'food', 'funny'] },
  { name: 'A pocket-size Bluetooth speaker', tags: ['tech', 'games', 'useful'] },
  { name: 'A hot sauce sampler, mild to “why did I do this”', tags: ['food', 'treats', 'funny'] },
  { name: 'A flight of small-batch chocolate bars', tags: ['food', 'treats', 'sugar', 'fancy'] },
  { name: 'A make-your-own-ramen kit', tags: ['food', 'treats', 'funny'] },
  { name: 'A jar of spiced trail mix with a label made just for them', tags: ['food', 'treats', 'fitness', 'sentimental'] },
  { name: 'Freshly roasted coffee beans and a mug with their name on it', tags: ['coffee', 'desk', 'useful', 'sentimental'] },
  { name: 'A cold-brew bottle for lazy-morning coffee', tags: ['coffee', 'fitness', 'useful'] },
  { name: 'A loose-leaf tea sampler, from masala chai to matcha', tags: ['tea', 'cozy', 'fancy'] },
  { name: 'A glass tea-infuser bottle', tags: ['tea', 'fitness', 'desk', 'useful'] },
  { name: 'A self-watering succulent in a pot painted with their name', tags: ['plant', 'desk', 'home', 'sentimental'] },
  { name: 'A grow-your-own herb kit (basil, mint, coriander)', tags: ['plant', 'food', 'useful'] },
  { name: 'A tiny terrarium in a jar', tags: ['plant', 'home', 'clutter', 'fancy'] },
  { name: 'A set of watercolour brush pens', tags: ['creative', 'books', 'useful'] },
  { name: 'A notebook with their initials on the cover', tags: ['creative', 'books', 'desk', 'sentimental', 'fancy'] },
  { name: 'Printed photos of their best team moments, in a little album', tags: ['creative', 'home', 'sentimental'] },
  { name: 'A beginner’s embroidery kit', tags: ['creative', 'cozy', 'useful'] },
  { name: 'A custom doodle portrait of them (or their pet)', tags: ['creative', 'home', 'sentimental', 'funny'] },
  { name: 'A resistance band set', tags: ['fitness', 'selfcare', 'useful'] },
  { name: 'An insulated water bottle with hourly “drink up” markers', tags: ['fitness', 'desk', 'useful'] },
  { name: 'A massage ball for post-meeting shoulders', tags: ['fitness', 'selfcare', 'desk', 'funny'] },
  { name: 'A sleep mask and lavender pillow spray', tags: ['selfcare', 'cozy', 'scented', 'fancy'] },
  { name: 'A lip balm and hand cream duo', tags: ['selfcare', 'scented', 'useful'] },
  { name: 'A much-loved paperback with a handwritten note inside', tags: ['books', 'cozy', 'sentimental'] },
  { name: 'A 500-piece jigsaw puzzle', tags: ['games', 'cozy', 'funny'] },
  { name: 'A quick party card game for team lunches', tags: ['games', 'food', 'funny'] },
  { name: 'A speed cube to fidget with on calls', tags: ['games', 'desk', 'funny'] },
  { name: 'A leather card holder with their initials', tags: ['desk', 'fancy', 'sentimental', 'useful'] },
  { name: 'A tiny trophy: “World’s okayest colleague”', tags: ['desk', 'funny', 'clutter'] },
  { name: 'A jar of “reasons you’re great” notes from the team', tags: ['home', 'sentimental', 'funny'] },
];
// safe picks when someone hasn't said what they like
const CROWD_PLEASERS = [13, 17, 26, 31, 21];

/** up to `n` gift ideas for someone's answers (or crowd-pleasers when there are none) */
export function suggestGifts(prefs, n = 5) {
  if (!prefs) return CROWD_PLEASERS.map((i) => CATALOG[i].name).slice(0, n);
  const avoid = new Set(prefs.avoid || []);
  const brew = prefs.brew === 'both' ? ['coffee', 'tea'] : prefs.brew && prefs.brew !== 'none' ? [prefs.brew] : [];
  const ranked = CATALOG
    .map((g, i) => {
      if (g.tags.some((t) => avoid.has(t))) return null;
      if (prefs.brew === 'none' && g.tags.some((t) => t === 'coffee' || t === 'tea')) return null;
      let score = 0;
      if (g.tags.includes(prefs.vibe)) score += 3;
      for (const l of prefs.loves || []) if (g.tags.includes(l)) score += 2;
      if (g.tags.some((t) => brew.includes(t))) score += 2;
      if (prefs.style && g.tags.includes(prefs.style)) score += 2;
      return score > 0 ? { ...g, score, i } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.i - b.i);
  // one idea for each thing they told us (their vibe, each love, their drink, their gift style), then the best of the rest
  const picks = [];
  for (const tag of [prefs.vibe, ...(prefs.loves || []), ...brew, prefs.style].filter(Boolean)) {
    const best = ranked.find((g) => g.tags.includes(tag) && !picks.includes(g));
    if (best && picks.length < n) picks.push(best);
  }
  for (const g of ranked) if (picks.length < n && !picks.includes(g)) picks.push(g);
  // too few matches: top up with crowd-pleasers they haven't ruled out
  const names = picks.map((g) => g.name);
  for (const i of CROWD_PLEASERS) {
    const g = CATALOG[i];
    if (names.length < n && !names.includes(g.name) && !g.tags.some((t) => avoid.has(t))) names.push(g.name);
  }
  return names;
}

// ---------- 4. how to make it theirs ----------
const PALETTE_TIP = {
  mono: 'Go monochrome: black, white or grey, and wrap it in kraft paper with a black ribbon.',
  pastel: 'Pick the pastel version if there’s a choice, and wrap it in soft pink or mint.',
  bright: 'The louder the colour, the better. Bright wrapping, a clashing ribbon, go wild.',
  earthy: 'Choose earthy tones like brown, olive or terracotta, with jute string instead of ribbon.',
  gold: 'Add some sparkle: gold wrapping, a gold pen for the tag, even a little glitter.',
};
const STYLE_TIP = {
  useful: 'They want something they’ll use daily, so practical beats pretty. Make the practical thing personal.',
  funny: 'Make them laugh: a pun on the tag, a ridiculous card, or a joke only the team gets.',
  sentimental: 'Add a handwritten note about a moment you’ve shared at work. That will be the part they keep.',
  fancy: 'Presentation matters here: a proper box, tissue paper and a neat ribbon.',
};
/** a few ways to personalise a gift for someone, from their answers */
export function personaliseTips(prefs) {
  if (!prefs) return ['Put their name on the tag in your best handwriting, and add a riddle instead of your name.'];
  const tips = [];
  if (prefs.nickname) tips.push(`They go by “${prefs.nickname}”. Put it on the tag, the mug or the notebook cover.`);
  else tips.push('Add their name or initials: on the tag, a sticker, or engraved if you’re feeling fancy.');
  if (PALETTE_TIP[prefs.palette]) tips.push(PALETTE_TIP[prefs.palette]);
  if (STYLE_TIP[prefs.style]) tips.push(STYLE_TIP[prefs.style]);
  return tips;
}
