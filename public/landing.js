// The home page for visitors who aren't signed in: the real wheel to spin, a
// few screens from a demo league, and the sign-up form. app.js loads this file
// only when it's needed and passes in what the page shares with the app:
//   mountAuth(box, mode)  draws the log in / sign up / reset form in a box
//   login(fields)         logs in from the fields in the top bar
const $ = (s, el = document) => el.querySelector(s);
const TAU = Math.PI * 2;
const COLORS = ['#1b1f26', '#ff5b1f', '#2c323c', '#14171c', '#e8e8e2', '#222730', '#3a414d', '#33c9ff', '#181b21'];
const LIGHT = ['#e8e8e2', '#33c9ff', '#ff5b1f'];
// Only if the set list can't be loaded: the wheel still has something to land on.
const SPARE = ['Dominaria', 'Innistrad', 'Zendikar', 'Ravnica: City of Guilds', 'Mirrodin', 'Kaldheim', 'Ixalan', 'Tempest', 'Ice Age', 'Lorwyn', 'Bloomburrow', 'Theros',
  'Khans of Tarkir', 'Invasion', 'Onslaught', 'Odyssey', 'Shadowmoor', 'Rise of the Eldrazi', 'Kaladesh', 'Eldritch Moon', 'Foundations', 'Mirage', 'Exodus', 'Scourge'].map(n => ['', n]);

const shot = (file, w, h, title, text) => `<button type="button" class="lp-shot" data-shot="${file}" aria-label="${title}: see the picture full size">
  <img src="/landing/${file}.webp" width="${w}" height="${h}" alt="" loading="lazy" decoding="async"><span><b>${title}.</b> ${text}</span></button>`;
const FEATURES = [
  ['Real boosters', 'Packs open from real print sheets and slot odds, for most sets from Alpha to today.'],
  ['Trades and wishlists', 'Offer any number of cards for any number. Get told when someone pulls a card you want.'],
  ['House rules', 'Ban precons or single cards, cap swaps between pods, limit mythics.'],
  ['Game nights', 'Propose a date, collect answers, and get suggested pods from who is coming.'],
  ['Season recap', 'A champion, awards and top pulls when the season ends, ready to share.'],
  ['No prices, anywhere', 'Cards are for playing here, not for trading on value.'],
];

export function renderLanding(view, { mountAuth, login }) {
  view.innerHTML = `<div class="lp">
    <header class="lp-bar"><div class="lp-in">
      <a class="brand" href="/"><img src="/favicon.svg?v=wubrg" alt="" width="30" height="30"><span>Pre-Con <b>Commander</b></span></a>
      <form class="lp-login" aria-label="Log in">
        <input name="username" aria-label="Username or email" placeholder="Username or email" autocomplete="username" required maxlength="254">
        <input name="password" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required maxlength="128">
        <button class="btn">Log in</button>
        <button type="button" class="link-btn" data-form="forgot">Forgot password?</button>
      </form>
      <div class="lp-mini"><button type="button" class="btn" data-form="login">Log in</button><button type="button" class="btn gold" data-form="signup">Sign up</button></div>
    </div></header>
    <section class="lp-hero"><div class="lp-in">
      <h1>One spin decides what everyone opens</h1>
      <p class="lp-lead">Run a Commander league with your playgroup. Everyone starts on a precon, the winner of each pod spins the wheel, and the packs you open become your deck.</p>
      <div class="lp-acts"><button type="button" class="btn gold big" id="lpSpin">Spin the wheel</button><button type="button" class="btn big" data-form="signup">Create an account</button></div>
      <div class="lp-land"><b id="lpSet">&nbsp;</b><span id="lpSay">&nbsp;</span></div>
      <p class="lp-sr" id="lpLive" aria-live="polite"></p>
    </div>
    <div class="lp-wheel" id="lpWheel" aria-hidden="true"><canvas></canvas><i>Spin</i></div><i class="lp-ptr" aria-hidden="true"></i></section>
    <section class="lp-sec alt"><div class="lp-in">
      <h2>Then the packs come out</h2>
      <p class="lp-sub">Real screens from a demo league. Click any picture to see it full size.</p>
      <div class="lp-duo"><div class="lp-stack">
        ${shot('pools', 1600, 1000, 'Your pool', 'Every card you pull lands here, ready to add to your precon.')}
        ${shot('deck', 1600, 1000, 'Deck editor', 'Drag pulls in and precon cards out. It flags anything that breaks the rules.')}</div>
        ${shot('phone', 780, 1560, 'At the table', 'Crown the winner, vote for the bonus pack and rip packs from your phone.')}</div>
      <div class="lp-two">
        ${shot('goldfish', 1600, 1000, 'Goldfish', 'Play your new list alone before you bring it to the table.')}
        ${shot('standings', 1600, 1000, 'League page', 'Standings, players, rules and a live feed of the season.')}</div>
    </div></section>
    <section class="lp-sec"><div class="lp-in">
      <h2>Everything a league needs</h2>
      <p class="lp-sub">For 3 to 16 players, from the first precon to the season recap.</p>
      <div class="lp-feat">${FEATURES.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
    </div></section>
    <section class="lp-sec alt"><div class="lp-in lp-join">
      <div><h2>Get your playgroup on the wheel</h2>
        <p class="lp-lead">Start a league, share the invite link, and play your first pod tonight. Players who join late get catch-up packs, so nobody falls behind.</p>
        <p class="muted">Got an invite link? Open it and you'll go straight to that league.</p></div>
      <div class="panel auth-box" id="lpAuth"></div>
    </div></section>
    <dialog class="lp-zoom" aria-label="Full-size picture"><button type="button" class="btn" autofocus>Close</button><img alt=""></dialog>
  </div>`;

  // ---------- forms ----------
  const box = $('#lpAuth', view);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const showForm = mode => {
    mountAuth(box, mode);
    box.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
    $('input', box)?.focus({ preventScroll: true });
  };
  mountAuth(box, 'signup');
  view.querySelectorAll('[data-form]').forEach(b => { b.onclick = () => showForm(b.dataset.form); });
  const bar = $('.lp-login', view);
  bar.onsubmit = async e => {
    e.preventDefault();
    const btn = $('button', bar);
    btn.disabled = true;
    try { await login(Object.fromEntries(new FormData(bar))); } finally { btn.disabled = false; }
  };
  // On a computer, returning players can type straight away.
  if (matchMedia('(min-width: 861px) and (hover: hover)').matches) $('input', bar).focus({ preventScroll: true });

  // ---------- pictures ----------
  const zoom = $('.lp-zoom', view);
  zoom.onclick = () => zoom.close();
  view.querySelectorAll('[data-shot]').forEach(b => { b.onclick = () => { const i = $('img', zoom); i.src = $('img', b).src; i.alt = $('b', b).textContent; zoom.showModal(); }; });

  // ---------- the wheel ----------
  // Painted once, then turned with CSS, so it stays smooth at any size. On a
  // computer its left edge is by the text (pointer on the left); on a phone
  // it's under the text (pointer on top).
  const wheel = $('#lpWheel', view), cv = $('canvas', wheel), spinBtn = $('#lpSpin', view);
  let sets = [], rot = Math.random() * TAU, raf = 0, busy = false, off = false, width = innerWidth, timer = 0;
  const phone = () => innerWidth <= 860;
  const colorOf = i => (i === sets.length - 1 && COLORS[i % COLORS.length] === COLORS[0] ? COLORS[2] : COLORS[i % COLORS.length]);
  const under = () => { const a = (((phone() ? -Math.PI / 2 : Math.PI) - rot) % TAU + TAU) % TAU; return Math.floor(a / (TAU / sets.length)) % sets.length; };
  const turn = () => { cv.style.transform = `rotate(${rot}rad)`; };
  function paint() {
    const size = wheel.clientWidth, dpr = Math.min(devicePixelRatio || 1, 1.5), R = size / 2, r = R - 14, n = sets.length, span = TAU / n, small = phone() && n > 60;
    cv.width = cv.height = Math.round(size * dpr);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr); g.translate(R, R);
    g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, R - 1, 0, TAU); g.fill();
    g.strokeStyle = '#ff5b1f'; g.lineWidth = 2;
    for (let t = 0; t < 96; t++) { g.save(); g.rotate(t / 96 * TAU); g.beginPath(); g.moveTo(R - 3, 0); g.lineTo(R - (t % 4 ? 7 : 11), 0); g.stroke(); g.restore(); }
    const font = Math.min(17, span * r * 0.72);
    g.font = `700 ${font}px 'Barlow Condensed', sans-serif`; g.textBaseline = 'middle';
    sets.forEach(([code, name], i) => {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, i * span, (i + 1) * span); g.closePath();
      g.fillStyle = colorOf(i); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke();
      let text = (small && code ? code : name).toUpperCase();
      while (g.measureText(text).width > r * 0.5 && text.length > 5) text = `${text.slice(0, -2).trimEnd()}…`;
      g.save(); g.rotate((i + 0.5) * span); g.fillStyle = LIGHT.includes(colorOf(i)) ? '#000' : '#f1f1ec';
      if (phone()) { g.textAlign = 'right'; g.fillText(text, r - 8, 0); } else { g.rotate(Math.PI); g.textAlign = 'left'; g.fillText(text, 12 - r, 0); }
      g.restore();
    });
    g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); g.strokeStyle = '#ff5b1f'; g.lineWidth = 3; g.stroke();
    turn();
  }
  const name = text => { $('#lpSet', view).textContent = text; };
  const say = text => { $('#lpSay', view).textContent = text; };
  function spin() {
    if (busy || !sets.length) return;
    busy = true; spinBtn.disabled = true; say('Spinning…');
    const from = rot, by = TAU * (4 + Math.random() * 2), ms = calm.matches ? 0 : 5200, start = performance.now();
    let last = -1;
    const frame = t => {
      if (off) return;
      const k = ms ? Math.min(1, Math.max(0, (t - start) / ms)) : 1;
      rot = from + by * (1 - (1 - k) ** 4); turn();
      const i = under();
      if (i !== last) { last = i; name(sets[i][1]); }
      if (k < 1) { raf = requestAnimationFrame(frame); return; }
      busy = false; spinBtn.disabled = false; spinBtn.textContent = 'Spin again';
      const text = `Every pack in the pod is ${sets[i][1]}. The winner opens 3, everyone else opens 2.`;
      say(text); $('#lpLive', view).textContent = text;
    };
    raf = requestAnimationFrame(frame);
  }
  spinBtn.onclick = spin; wheel.onclick = spin;
  const resized = () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(timer); timer = setTimeout(() => { if (!off && sets.length) { paint(); if (!busy) name(sets[under()][1]); } }, 150); };
  addEventListener('resize', resized);
  (async () => {
    const [list] = await Promise.all([
      fetch('/api/landing').then(r => (r.ok ? r.json() : null)).then(d => d?.sets).catch(() => null),
      document.fonts?.load("700 16px 'Barlow Condensed'").catch(() => {}),
    ]);
    if (off) return;
    sets = list?.length > 5 ? list : SPARE;
    paint(); name(sets[under()][1]); say(`${sets.length} sets on the wheel. Go on, it's a free spin.`);
  })();

  return { showForm, stop() { off = true; cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('resize', resized); } };
}
