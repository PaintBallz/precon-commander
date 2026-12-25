// Per-IP request limits, counted per minute (fixed one-minute windows).
//
//   every request (pages, scripts, fonts, API)    RATE_ALL_PER_MIN    default 600
//   /api/*                                         RATE_API_PER_MIN    default 240
//   heavy endpoints (Scryfall lookups, stats)      RATE_HEAVY_PER_MIN  default 60
//   live-update streams (/api/events) open at once RATE_STREAMS_PER_IP default 8
//
// A page load is ~10 requests and a busy pod night a few API calls a second at
// most, so real players never get near these; a script hammering the site
// gets 429 Too Many Requests with a Retry-After header. Login, sign-up,
// password reset, feedback, deck imports and fun packs keep their own,
// stricter limits on top (see auth.js, feedback.js and index.js).
//
// The client IP comes from Cloudflare's CF-Connecting-IP header, trusted only
// when the request arrives from the local tunnel (a private address); anything
// else is counted by its socket address.
const PRIVATE_PEER = /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^::1$|^f[cd]/i;
// One home or phone gets a whole IPv6 /64 (billions of addresses), so IPv6 is
// counted by its /64; otherwise a new address per request would dodge every limit.
export function networkOf(ip) {
  const s = String(ip || '').trim().toLowerCase().split('%')[0];
  if (!s.includes(':')) return s.slice(0, 64);
  const v4 = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[1];
  const [head, tail] = s.split('::');
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return `${full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':')}::/64`;
}
export const clientIp = req => networkOf((PRIVATE_PEER.test(req.socket.remoteAddress || '') && req.get('cf-connecting-ip')) || req.ip || 'unknown');

const num = (v, d) => (Number(v) > 0 ? Number(v) : d);
export const LIMITS = {
  all: num(process.env.RATE_ALL_PER_MIN, 600),
  api: num(process.env.RATE_API_PER_MIN, 240),
  heavy: num(process.env.RATE_HEAVY_PER_MIN, 60),
  streams: num(process.env.RATE_STREAMS_PER_IP, 8),
};
// Endpoints that call Scryfall, Moxfield/Archidekt or crunch a whole league.
const HEAVY = [
  ['GET', /^\/api\/players\/[^/]+$/], ['GET', /^\/api\/leagues\/[^/]+\/recap$/], ['GET', /^\/api\/fun\/odds\//],
  ['POST', /^\/api\/deck$/], ['POST', /^\/api\/deck\/(start|cards)$/], ['PUT', /^\/api\/leagues\/[^/]+\/commander$/], ['PUT', /^\/api\/deck$/], ['POST', /^\/api\/fun\/open$/],
];
// (Opening league packs isn't here: friends at one house share an IP, a pod
// night opens dozens of packs at once, and each pack can only be opened once.)
// Routes match in any case and with a trailing slash, so the limits do too.
const pathOf = req => req.path.toLowerCase().replace(/\/+$/, '');
const isHeavy = (req, path) => HEAVY.some(([m, re]) => m === req.method && re.test(path));

const WINDOW_MS = 60e3;
const counters = new Map(); // "tier|ip" -> { count, resetAt }
function hit(tier, ip, limit) {
  const key = `${tier}|${ip}`;
  const t = Date.now();
  let c = counters.get(key);
  if (!c || c.resetAt <= t) { c = { count: 0, resetAt: t + WINDOW_MS }; counters.set(key, c); }
  c.count++;
  return { ok: c.count <= limit, limit, remaining: Math.max(0, limit - c.count), resetIn: Math.ceil((c.resetAt - t) / 1000) };
}
// Forget finished windows so the map can't grow without bound.
setInterval(() => { const t = Date.now(); for (const [k, c] of counters) if (c.resetAt <= t) counters.delete(k); }, WINDOW_MS).unref();

// Refusals per tier over the last 24 hours, for the admin dashboard.
const refused = { all: [], api: [], heavy: [], streams: [] };
const noteRefusal = tier => { const a = refused[tier]; a.push(Date.now()); if (a.length > 5000) a.splice(0, a.length - 5000); };
export function rateStats() {
  const since = Date.now() - 864e5;
  const out = {};
  for (const [tier, a] of Object.entries(refused)) { while (a.length && a[0] < since) a.shift(); out[tier] = a.length; }
  return { limits: LIMITS, refused24h: out };
}
function refuse(res, r, what, tier) {
  noteRefusal(tier);
  res.set('Retry-After', String(r.resetIn));
  res.status(429).json({ error: `Too many ${what} from your connection (limit ${r.limit} a minute). Wait ${r.resetIn} seconds and try again.` });
}

export function rateLimit(req, res, next) {
  const ip = clientIp(req);
  const all = hit('all', ip, LIMITS.all);
  if (!all.ok) return refuse(res, all, 'requests', 'all');
  const path = pathOf(req);
  if (path.startsWith('/api/')) {
    const api = hit('api', ip, LIMITS.api);
    res.set({ 'RateLimit-Limit': String(api.limit), 'RateLimit-Remaining': String(api.remaining), 'RateLimit-Reset': String(api.resetIn) });
    if (!api.ok) return refuse(res, api, 'requests', 'api');
    if (isHeavy(req, path)) {
      const heavy = hit('heavy', ip, LIMITS.heavy);
      if (!heavy.ok) return refuse(res, heavy, 'card or stats lookups', 'heavy');
    }
  }
  next();
}

// Live-update streams stay open, so they're limited by how many one IP holds.
const streams = new Map();
export function streamSlot(req) {
  const ip = clientIp(req);
  const n = streams.get(ip) || 0;
  if (n >= LIMITS.streams) { noteRefusal('streams'); return null; }
  streams.set(ip, n + 1);
  return () => { const left = (streams.get(ip) || 1) - 1; if (left > 0) streams.set(ip, left); else streams.delete(ip); };
}
