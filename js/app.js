/* Atlas Sonore — moteur sonore, globe, régions à explorer, personnage */
function atlasMain() {
  'use strict';
  const $ = s => document.querySelector(s);
  const GENRES = window.GENRES, SAMPLES = window.SAMPLES, WORLD = window.WORLD, AVATAR = window.AVATAR;
  const byId = Object.fromEntries(GENRES.map(g => [g.id, g]));
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const I18 = window.I18N, tt = I18.tt, ttp = I18.ttp, FF = I18.font, SEP = ({ ar: '، ', ja: '、', zh: '、', ko: ', ' })[I18.lang] || ', ';
  // contenu traduit : on garde les noms français pour la logique (_place, _country, _label, _as)
  for (const g of GENRES) {
    g._place = g.place; g._country = g.country;
    for (const k of ['name', 'place', 'country', 'era', 'meter', 'blurb']) g[k] = tt(g[k]);
    for (const t of g.tracks) { t._label = t.label; t._as = t.as; t.label = tt(t.label); if (t.as) t.as = tt(t.as); }
    if (g.jam) for (const j of g.jam) if (j[2]) j[2] = tt(j[2]);
  }
  for (const r of window.REGIONS) { r.name = tt(r.name); r.hub = tt(r.hub); }
  for (const c of WORLD.countries) c.n = (window.COUNTRY_NAMES && window.COUNTRY_NAMES[I18.lang] && c.iso && window.COUNTRY_NAMES[I18.lang][c.iso]) || tt(c.n);

  // ───────────────────────── géographie
  const vec = (lat, lon, r = 1) => new THREE.Vector3(
    r * Math.cos(lat * D2R) * Math.cos(lon * D2R), r * Math.sin(lat * D2R), -r * Math.cos(lat * D2R) * Math.sin(lon * D2R));
  function angDist(la1, lo1, la2, lo2) {
    const a = Math.sin(la1 * D2R) * Math.sin(la2 * D2R) + Math.cos(la1 * D2R) * Math.cos(la2 * D2R) * Math.cos((lo1 - lo2) * D2R);
    return Math.acos(clamp(a, -1, 1)) * R2D;
  }
  function bearing(la1, lo1, la2, lo2) {
    const y = Math.sin((lo2 - lo1) * D2R) * Math.cos(la2 * D2R);
    const x = Math.cos(la1 * D2R) * Math.sin(la2 * D2R) - Math.sin(la1 * D2R) * Math.cos(la2 * D2R) * Math.cos((lo2 - lo1) * D2R);
    return (Math.atan2(y, x) * R2D + 360) % 360;
  }
  function destPoint(lat, lon, brg, dist) {
    const d = dist * D2R, b = brg * D2R, p = lat * D2R;
    const la = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
    const lo = lon * D2R + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(la));
    return [la * R2D, lo * R2D];
  }
  const COMPASS = [tt('au nord'), tt('au nord-est'), tt("à l'est"), tt('au sud-est'), tt('au sud'), tt('au sud-ouest'), tt("à l'ouest"), tt('au nord-ouest')];
  // pays sous un point (test point-dans-polygone)
  for (const c of WORLD.countries) {
    c.b = c.p.map(r => { let a = 180, b = 90, x = -180, y = -90; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); x = Math.max(x, r[i]); b = Math.min(b, r[i + 1]); y = Math.max(y, r[i + 1]); } return [a, b, x, y]; });
  }
  function countryAt(lat, lon) {
    for (const c of WORLD.countries) for (let k = 0; k < c.p.length; k++) {
      const b = c.b[k]; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
      const r = c.p[k]; let inside = false;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
        if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return c.n;
    }
    return null;
  }

  // ───────────────────────── notation musicale
  const NI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const FR = { en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], ja: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], zh: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], ko: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
    es: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'], ar: ['دو', 'دو♯', 'ري', 'ري♯', 'مي', 'فا', 'فا♯', 'صول', 'صول♯', 'لا', 'لا♯', 'سي'] }[window.I18N.lang] || ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  function noteToMidi(s) {
    const m = /^([A-G])([#b]?)(-?\d)([<>]?)$/.exec(s);
    if (!m) throw new Error('note ? ' + s);
    return NI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) + (m[4] === '<' ? -.5 : m[4] === '>' ? .5 : 0);
  }
  const noteLabel = s => { const m = noteToMidi(s); const f = Math.ceil(m); return FR[((f % 12) + 12) % 12] + (m !== f ? ' ½♭' : ''); };
  function compileTrack(tr, g) {
    if (tr.type === 'chain') return { kind: 'chain', len: g.bar };
    if (tr.pat) { const s = (Array.isArray(tr.pat) ? tr.pat.join('') : tr.pat).replace(/[|\s]/g, ''); return { kind: 'perc', steps: s, len: s.length }; }
    const at = {}; let pos = 0;
    for (const phrase of tr.seq) for (const tok of phrase.replace(/\|/g, ' ').trim().split(/\s+/)) {
      const m = /^(_|[A-G][#b]?-?\d[<>]?(?:\+[A-G][#b]?-?\d[<>]?)*)(~?)([!?]?)(?::(\d+))?$/.exec(tok);
      if (!m) throw new Error(`${g.id}/${tr.label}: jeton illisible « ${tok} »`);
      const dur = m[4] ? +m[4] : 1;
      if (m[1] !== '_') (at[pos] = at[pos] || []).push({ notes: m[1].split('+').map(noteToMidi), dur, strum: !!m[2], vel: m[3] === '!' ? 1.25 : m[3] === '?' ? .55 : 1 });
      pos += dur;
    }
    if (tr.offset) { const sh = {}; for (const k in at) sh[(+k + tr.offset) % pos] = at[k]; return { kind: 'mel', at: sh, len: pos }; }
    return { kind: 'mel', at, len: pos };
  }
  const genreInsts = g => [...new Set(g.tracks.map(t => t.inst).concat((g.jam || []).map(j => j[0])))];

  // ───────────────────────── moteur sonore
  class Engine {
    constructor(ctx) {
      this.ctx = ctx; this.packs = {}; this.players = {};
      this.bus = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .006; comp.release.value = .2;
      this.master = ctx.createGain(); this.master.gain.value = .8;
      // légère réverbération de salle (traitement, pas une source sonore)
      const len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      const conv = ctx.createConvolver(); conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .13;
      this.bus.connect(comp); this.bus.connect(conv); conv.connect(wet); wet.connect(comp);
      comp.connect(this.master); this.master.connect(ctx.destination);
      this.an = ctx.createAnalyser(); this.an.fftSize = 128; this.an.smoothingTimeConstant = .75; this.master.connect(this.an);
    }
    load(inst) {
      if (this.packs[inst]) return this.packs[inst].promise;
      const pack = this.packs[inst] = { bufs: {}, pitched: [], ready: false };
      const A = window.ASSETS, b64 = d => { const b = atob(d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
      // trois modes : fichier unique (base64 déjà là), dossier local (pack chargé à la demande par une balise script), en ligne (fetch)
      const getAb = A && A.audio[inst] ? Promise.resolve().then(() => b64(A.audio[inst]))
        : A && A.lazy ? new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = `audio/${inst}.js`; sc.onload = () => { const d = A.audio[inst]; delete A.audio[inst]; sc.remove(); d ? res(b64(d)) : rej(new Error('pack vide')); }; sc.onerror = () => rej(new Error('pack introuvable : ' + inst)); document.head.appendChild(sc); })
        : fetch(`audio/${inst}.mp3`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
      pack.promise = getAb.then(ab => {
        const defs = SAMPLES[inst].s;
        return Promise.all(Object.keys(defs).map(k => {
          const d = defs[k];
          return new Promise((res, rej) => this.ctx.decodeAudioData(ab.slice(d.o, d.o + d.l), res, rej)).then(buf => {
            pack.bufs[k] = buf; if (d.n != null) pack.pitched.push({ n: d.n, buf });
          });
        }));
      }).then(() => { pack.ready = true; return pack; });
      pack.promise.catch(() => { if (this.packs[inst] === pack) delete this.packs[inst]; });
      return pack.promise;
    }
    ready(g) { return genreInsts(g).every(i => this.packs[i] && this.packs[i].ready); }
    ensure(g) { return Promise.all(genreInsts(g).map(i => this.load(i))); }
    // cache « moins récemment utilisé » : on libère les enregistrements des régions quittées depuis longtemps
    evict(keep) { for (const i in this.packs) if (this.packs[i].ready && !keep.has(i)) delete this.packs[i]; for (const id in this.players) if (!this.ready(this.players[id].g)) this.players[id].playing = false; }
    hit(buf, t, vel, dest) {
      const s = this.ctx.createBufferSource(); s.buffer = buf;
      const g = this.ctx.createGain(); g.gain.value = vel; s.connect(g); g.connect(dest); s.start(Math.max(t, 0));
    }
    note(inst, midi, t, dur, vel, dest, rel, ring) {
      const p = this.packs[inst]; if (!p || !p.pitched.length) return;
      let best = p.pitched[0]; for (const c of p.pitched) if (Math.abs(c.n - midi) < Math.abs(best.n - midi)) best = c;
      const s = this.ctx.createBufferSource(); s.buffer = best.buf; s.playbackRate.value = Math.pow(2, (midi - best.n) / 12);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(vel, Math.max(t, 0));
      s.connect(g); g.connect(dest); s.start(Math.max(t, 0));
      if (!ring) { const end = Math.max(t, 0) + dur; g.gain.setValueAtTime(vel, end); g.gain.setTargetAtTime(0, end, rel / 3); s.stop(end + rel * 3 + .05); }
    }
    player(g) { return this.players[g.id] || (this.players[g.id] = new Player(this, g)); }
  }

  class Player {
    constructor(eng, g) {
      this.eng = eng; this.g = g; this.playing = false; this.hits = []; this.muted = new Set();
      const ctx = eng.ctx;
      this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(eng.bus);
      this.stepDur = 60 / g.bpm / g.div;
      this.tracks = g.tracks.map(tr => {
        const c = compileTrack(tr, g);
        c.tr = tr; c.inst = tr.inst; c.node = ctx.createGain(); c.node.gain.value = tr.gain == null ? .5 : tr.gain;
        c.spat = ctx.createGain(); c.node.connect(c.spat);
        if (ctx.createStereoPanner) { c.pan = ctx.createStereoPanner(); c.pan.pan.value = tr.pan || 0; c.spat.connect(c.pan); c.pan.connect(this.out); } else c.spat.connect(this.out);
        return c;
      });
      // piste de percussion réservée à la « variante dorée » (muette tant qu'elle n'est pas débloquée)
      const bo = Player.bonus && Player.bonus(g);
      if (bo) {
        let st = ''; for (let i = 0; i < g.bar; i++) st += i === 0 ? 'X' : i % g.div === 0 ? 'x' : '.';
        const c = { kind: 'perc', steps: st, len: g.bar, bonus: true, tr: { inst: bo[0], map: { X: [bo[1], .9], x: [bo[1], .5] }, gain: .5, label: 'Version de fête' } };
        c.node = ctx.createGain(); c.node.gain.value = .5; c.spat = ctx.createGain(); c.spat.gain.value = 0; c.node.connect(c.spat); c.spat.connect(this.out); this.tracks.push(c);
      }
      this.baseDur = this.stepDur;
    }
    setRate(k) { const now = this.eng.ctx.currentTime, nd = this.baseDur / k; if (this.playing) { const pos = (now - this.origin) / this.stepDur; this.origin = now - pos * nd; } this.stepDur = nd; }
    start(t) { this.origin = t; this.step = 0; this.playing = true; for (const c of this.tracks) c.chainNext = t; }
    stop() { this.playing = false; }
    setMute(i, m) { m ? this.muted.add(i) : this.muted.delete(i); this.tracks[i].node.gain.setTargetAtTime(m ? 0 : (this.tracks[i].tr.gain == null ? .5 : this.tracks[i].tr.gain), this.eng.ctx.currentTime, .03); }
    currentStep() { return Math.floor((this.eng.ctx.currentTime - this.origin) / this.stepDur); }
    schedule(until, live) {
      const now = this.eng.ctx.currentTime;
      while (this.origin + this.step * this.stepDur < until) {
        const t = this.origin + this.step * this.stepDur;
        if (!live || t > now - .03) this.fire(this.step, t);
        this.step++;
      }
      for (let i = 0; i < this.tracks.length; i++) {
        const c = this.tracks[i]; if (c.kind !== 'chain') continue;
        if (live && c.chainNext < now - 1) c.chainNext = now;
        while (c.chainNext < until + .2) {
          const pool = c.tr.pool; let k; do { k = pool[Math.floor(Math.random() * pool.length)]; } while (k === c.last && pool.length > 1);
          c.last = k; const pk = this.eng.packs[c.tr.inst]; if (!pk || !pk.bufs[k]) { c.chainNext = until + .3; break; } const buf = pk.bufs[k];
          this.eng.hit(buf, c.chainNext, 1, c.node); this.hits.push([c.chainNext, i]);
          c.chainNext += Math.max(.5, buf.duration - (c.tr.overlap || .3));
        }
      }
    }
    fire(n, t) {
      const eng = this.eng;
      for (let i = 0; i < this.tracks.length; i++) {
        const c = this.tracks[i], tr = c.tr;
        if (c.kind === 'perc') {
          const ch = c.steps[n % c.len]; if (ch === '.') continue;
          const m = tr.map[ch]; if (!m) continue;
          const key = Array.isArray(m[0]) ? m[0][Math.floor(Math.random() * m[0].length)] : m[0];
          const pk = eng.packs[tr.inst], buf = pk && pk.bufs[key]; if (!buf) continue;
          eng.hit(buf, t + (Math.random() - .5) * .012, m[1] * (.88 + Math.random() * .24), c.node);
          this.hits.push([t, i]);
        } else if (c.kind === 'mel') {
          const evs = c.at[n % c.len]; if (!evs) continue;
          const hz = tr.human == null ? .01 : tr.human;
          for (const ev of evs) {
            const dur = ev.dur * this.stepDur * (tr.gate || 1), jit = (Math.random() - .5) * hz;
            ev.notes.forEach((m, k) => eng.note(tr.inst, m, t + jit + (ev.strum ? k * .024 : 0), dur, ev.vel * (.9 + Math.random() * .2), c.node, tr.rel || .12, tr.let));
          }
          this.hits.push([t, i]);
        }
      }
    }
  }

  // ───────────────────────── données dérivées
  const REGIONS = window.REGIONS, regById = Object.fromEntries(REGIONS.map(r => [r.id, r]));
  const LEVEL = window.LEVELS || {};
  for (const r of REGIONS) {
    r.genres = r.ids.map(id => byId[id]); r.cosL = Math.cos((r.box[1] + r.box[3]) / 2 * D2R);
    r.clat = (r.box[1] + r.box[3]) / 2; r.clon = (r.box[0] + r.box[2]) / 2;
    r.vw = clamp((r.box[2] - r.box[0]) * .5, 9, 21);
    const pl = {}; r.places = [];
    for (const g of r.genres) { let p = pl[g.place]; if (!p) { p = pl[g.place] = { name: g.place, _name: g._place, _country: g._country, lat: g.lat, lon: g.lon, country: g.country, radius: g.radius, genres: [], region: r }; r.places.push(p); } p.genres.push(g); g.spot = p; }
  }
  // pads « à vous de jouer » générés quand ils ne sont pas écrits à la main
  for (const g of GENRES) if (!g.jam) {
    const jam = [];
    for (const t of g.tracks) if (t.map && jam.length < 4) { const k = Object.keys(t.map)[0], m = t.map[k]; jam.push([t.inst, Array.isArray(m[0]) ? m[0][0] : m[0], t.label.split(' (')[0]]); }
    const mel = g.tracks.find(t => t.seq && !/bourdon|basse|Basse/.test(t.label)) || g.tracks.find(t => t.seq);
    if (mel) { const seen = new Set(); for (const ph of mel.seq) for (const m of ph.matchAll(/[A-G]#?\d[<>]?/g)) seen.add(m[0]); [...seen].sort((a, b) => noteToMidi(a) - noteToMidi(b)).slice(0, 8 - jam.length).forEach(n => jam.push([mel.inst, n])); }
    g.jam = jam.slice(0, 8);
  }
  const RANKS = [[0, tt('Touriste')], [6, tt('Voyageur')], [16, tt('Baroudeur')], [30, tt('Globe-trotter')], [48, tt('Explorateur sonore')], [64, tt('Ethnomusicologue')], [GENRES.length, tt('Légende du voyage')]];
  const rankOf = n => RANKS.filter(r => n >= r[0]).pop()[1];
  const fmt = n => Math.round(n).toLocaleString(I18.locale);

  // ───────────────────────── état
  const state = {
    mode: 'globe', at: 'maghreb', sel: 'maghreb', lat: 30, lon: -6, dist: 3.0, vLat: 0, vLon: 0, fly: null, flight: null,
    av: { lat: 33.57, lon: -7.59, tx: null, ty: null, moving: false, face: 1, t: 0 }, cam: { lat: 33.57, lon: -7.59 },
    started: false, current: null, weights: {}, found: new Set(), scene: {}, quiz: null, volume: .8, km: 0, zoom: 1, frags: {}, sono: {}, likes: {}, talk: null, exam: null, visas: new Set(), xp: 0, view: 'flat', pinLL: null, hoverReg: null, treasure: new Set(), badges: new Set(), carnet: [], best: {}, maxCombo: 0, visits: [],
    avatar: Object.assign({}, AVATAR.DEF), hasAvatar: false, placeOK: new Set(),
    guide: { name: 'Baba', cfg: { skin: '#52301a', build: 'moyen', age: 'ancien', face: 'long', eyes: 'amande', eyeColor: '#3b2416', brows: 'epais', nose: 'large', lips: 'moyennes', beardStyle: 'longue', beardColor: '#eeeeea', glasses: 'aucunes', hair: 'rase', hairColor: '#eeeeea', outfit: 'boubou', color: '#1f4e9c', acc: 'aucun', hat: 'kufi', hatColor: '#f7f3ea' } }
  };
  try {
    const s = JSON.parse(localStorage.getItem('atlas-sonore-v2') || '{}');
    (s.found || []).forEach(id => byId[id] && state.found.add(id)); state.km = s.km || 0; (s.treasure || []).forEach(x => state.treasure.add(x)); (s.badges || []).forEach(x => state.badges.add(x)); state.carnet = s.carnet || []; state.best = s.best || {}; state.maxCombo = s.maxCombo || 0; state.frags = s.frags || {}; state.sono = s.sono || {}; state.likes = s.likes || {}; (s.visas || []).forEach(x => state.visas.add(x)); state.xp = s.xp || 0; if (s.view) state.view = s.view; (s.placeOK || []).forEach(x => state.placeOK.add(x)); if (s.guide) { state.guide.name = s.guide.name || 'Baba'; Object.assign(state.guide.cfg, s.guide.cfg || {}); }
    if (s.avatar) Object.assign(state.avatar, s.avatar); if (s.created !== false && s.found) state.hasAvatar = !!s.created || (s.found.length > 0);
    if (s.at && regById[s.at]) { state.at = state.sel = s.at; }
  } catch (e) { }
  const save = () => { try { localStorage.setItem('atlas-sonore-v2', JSON.stringify({ created: state.hasAvatar, found: [...state.found], km: state.km, avatar: state.avatar, at: state.at, treasure: [...state.treasure], badges: [...state.badges], carnet: state.carnet, best: state.best, maxCombo: state.maxCombo, frags: state.frags, sono: state.sono, likes: state.likes, visas: [...state.visas], xp: state.xp, view: state.view, placeOK: [...state.placeOK], guide: state.guide })); } catch (e) { } };
  { const r = regById[state.at]; state.lat = clamp(r.lat, -60, 60); state.lon = r.lon; state.av.lat = state.cam.lat = r.lat; state.av.lon = state.cam.lon = r.lon; }
  let engine = null, ocean = null;
  const avImg = new Image();
  function refreshAvatar() {
    avImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(AVATAR.svg(state.avatar));
    $('#hudAv').innerHTML = AVATAR.svg(state.avatar, { size: 40, portrait: true });
  }

  // ───────────────────────── globe
  const canvas = $('#globe'), mini = $('#mini'), mctx = mini.getContext('2d');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { $('#err').hidden = false; $('#creator').hidden = true; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .05, 200);
  const FOV_T = Math.tan(16 * D2R);
  const texLoader = new THREE.TextureLoader();
  const imgSrc = n => (window.ASSETS && window.ASSETS.img[n]) || 'img/' + n;
  const tex = n => { const t = texLoader.load(imgSrc(n)); t.anisotropy = 8; return t; };
  const dayImg = new Image(); dayImg.src = imgSrc('earth-day.webp');
  const sunDir = new THREE.Vector3(1, 0, 0);
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { dayMap: { value: tex('earth-day.webp') }, nightMap: { value: tex('earth-night.webp') }, waterMap: { value: tex('earth-water.webp') }, sunDir: { value: sunDir }, camPos: { value: camera.position } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D dayMap, nightMap, waterMap; uniform vec3 sunDir, camPos; varying vec2 vUv; varying vec3 vP;
      void main(){ vec3 n=normalize(vP); float d=dot(n,sunDir); float dayAmt=smoothstep(-0.14,0.22,d);
        vec3 day=texture2D(dayMap,vUv).rgb; vec3 night=texture2D(nightMap,vUv).rgb; float water=texture2D(waterMap,vUv).r;
        vec3 v=normalize(camPos-vP); vec3 h=normalize(v+sunDir);
        vec3 lit=day*(0.95+0.5*max(d,0.0)) + vec3(1.0,0.95,0.85)*pow(max(dot(n,h),0.0),70.0)*water*0.4;
        vec3 dark=day*vec3(0.62,0.7,0.92) + night*vec3(1.0,0.8,0.45)*0.9;
        vec3 col=mix(dark,lit,dayAmt);
        float g=dot(col,vec3(0.3,0.59,0.11)); col=mix(vec3(g),col,1.35)*1.12+vec3(0.0,0.02,0.05);
        float rim=pow(1.0-max(dot(n,v),0.0),3.0); col+=vec3(0.55,0.8,1.0)*rim*0.55;
        gl_FragColor=vec4(col,1.0); }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), earthMat));
  const atmoMat = new THREE.ShaderMaterial({ uniforms: { beat: { value: 0 } },
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN; void main(){ vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float beat; varying vec3 vN; void main(){ float i=pow(0.72-dot(vN,vec3(0.0,0.0,1.0)),4.0); gl_FragColor=vec4(1.0,1.0,1.0,1.0)*clamp(i,0.0,1.0)*(0.7+beat*1.6); }'
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 48), atmoMat); scene.add(atmo);
  {
    const n = 2600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u); pos[i * 3] = 60 * r * Math.cos(a); pos[i * 3 + 1] = 60 * u; pos[i * 3 + 2] = 60 * r * Math.sin(a); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: .55 })));
    const pts = [];
    for (const l of WORLD.borders) for (let i = 0; i + 3 < l.length; i += 2) { const a = vec(l[i + 1], l[i], 1.0015), b = vec(l[i + 3], l[i + 2], 1.0015); pts.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(g2, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4 })));
  }
  // marqueurs de région : contour de la zone + petits points pour chaque lieu
  const markers = {}; const labelsEl = $('#labels');
  for (const r of REGIONS) {
    const col = new THREE.Color(r.color), grp = new THREE.Group(), b = r.box, pts = [];
    const edge = (la1, lo1, la2, lo2) => { for (let i = 0; i <= 16; i++) { const v = vec(la1 + (la2 - la1) * i / 16, lo1 + (lo2 - lo1) * i / 16, 1.004); pts.push(v.x, v.y, v.z); } };
    edge(b[1], b[0], b[1], b[2]); edge(b[1], b[2], b[3], b[2]); edge(b[3], b[2], b[3], b[0]); edge(b[3], b[0], b[1], b[0]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const outline = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .55 })); grp.add(outline);
    for (const p of r.places) {
      const v = vec(p.lat, p.lon), d = new THREE.Mesh(new THREE.CircleGeometry(.0065, 16), new THREE.MeshBasicMaterial({ color: col }));
      d.position.copy(v).multiplyScalar(1.005); d.lookAt(v.clone().multiplyScalar(2)); grp.add(d);
    }
    scene.add(grp);
    const el = document.createElement('button'); el.className = 'lab'; el.style.setProperty('--c', r.color); el.innerHTML = `<b>${r.name}</b><span></span>`;
    el.addEventListener('click', () => { if (state.quiz) { if (state.quiz.waiting && state.quiz.mode !== 'expert') answerQuiz([r.clat, r.clon]); } else selectRegion(r.id); }); labelsEl.appendChild(el);
    markers[r.id] = { grp, outline, el, sub: el.querySelector('span'), p: vec(r.clat, r.clon) };
  }
  // avion
  const planeTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.translate(64, 64); x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 4; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(0, -54); x.quadraticCurveTo(9, -40, 9, -18); x.lineTo(54, 12); x.lineTo(54, 24); x.lineTo(9, 10); x.lineTo(7, 36); x.lineTo(22, 48); x.lineTo(22, 56); x.lineTo(0, 50);
    x.lineTo(-22, 56); x.lineTo(-22, 48); x.lineTo(-7, 36); x.lineTo(-9, 10); x.lineTo(-54, 24); x.lineTo(-54, 12); x.lineTo(-9, -18); x.quadraticCurveTo(-9, -40, 0, -54); x.closePath(); x.stroke(); x.fill();
    return new THREE.CanvasTexture(c);
  })();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), new THREE.MeshBasicMaterial({ map: planeTex, transparent: true, depthWrite: false })); plane.visible = false; plane.matrixAutoUpdate = false; scene.add(plane);
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 101), 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: .012, gapSize: .01, transparent: true, opacity: .8 })); trail.visible = false; scene.add(trail);
  const pin = new THREE.Mesh(new THREE.RingGeometry(.012, .02, 32), new THREE.MeshBasicMaterial({ color: 0xffb454 })); pin.visible = false; scene.add(pin);

  function refreshLabels() {
    for (const r of REGIONS) { const n = r.genres.filter(g => state.found.has(g.id)).length; markers[r.id].sub.textContent = tt('{n}/{t} musiques', { n, t: r.genres.length }) + (r.id === state.at ? tt(' · vous êtes ici') : ''); markers[r.id].el.classList.toggle('found', n === r.genres.length); markers[r.id].el.classList.toggle('here', r.id === state.at); }
    $('#passN').textContent = `${state.found.size}/${GENRES.length}`;
  }
  function updateSun() {
    const d = new Date(), day = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
    sunDir.copy(vec(-23.44 * Math.cos(2 * Math.PI / 365 * (day + 10)), -15 * (d.getUTCHours() + d.getUTCMinutes() / 60 - 12)));
  }
  updateSun(); setInterval(updateSun, 60000);

  let W = 1, H = 1, offX = 0, offY = 0, DPR = 1;
  function layout() {
    W = window.innerWidth; H = window.innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setSize(W, H, false); camera.aspect = W / H;
    mini.width = Math.round(W * DPR); mini.height = Math.round(H * DPR); $('#flat').width = mini.width; $('#flat').height = mini.height;
    const r = $('#card').getBoundingClientRect();
    if (r.width < W * .7) { offX = Math.round((W - r.left) / 2); offY = 0; } else { offX = 0; offY = Math.round((H - r.top) / 2); }
    camera.setViewOffset(W, H, offX, offY, W, H); camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', layout);

  // ───────────────────────── pilotage du globe
  const degPerPx = () => 2 * (state.dist - 1) * FOV_T / H * R2D;
  const ptrs = new Map(); let dragMoved = 0, pinch0 = 0, dist0 = 0, lastT = 0;
  canvas.addEventListener('pointerdown', e => {
    if (state.mode !== 'globe') return;
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragMoved = 0;
    state.fly = null; state.vLat = state.vLon = 0; canvas.classList.add('drag');
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = state.dist; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 > 0) state.dist = clamp(1 + (dist0 - 1) * pinch0 / d, 1.5, 4.6); dragMoved = 99; return; }
    dragMoved += Math.abs(dx) + Math.abs(dy);
    const k = degPerPx(), now = performance.now(), dt = Math.max(8, now - lastT); lastT = now;
    const dLon = -dx * k / Math.max(.25, Math.cos(state.lat * D2R)), dLat = dy * k;
    state.lon += dLon; state.lat = clamp(state.lat + dLat, -84, 84); state.vLon = dLon / dt * 16; state.vLat = dLat / dt * 16;
  });
  const endPtr = e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (!ptrs.size) canvas.classList.remove('drag');
    if (e.type === 'pointerup' && dragMoved < 6) { state.vLat = state.vLon = 0; onGlobeClick(e.clientX, e.clientY); }
    if (performance.now() - lastT > 80) state.vLat = state.vLon = 0;
  };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (state.mode === 'globe') state.dist = clamp(1 + (state.dist - 1) * Math.exp(e.deltaY * .0012), 1.5, 4.6); }, { passive: false });
  const keys = new Set();
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'z', 'q'].includes(k)) { keys.add(k); if (k.startsWith('Arrow')) e.preventDefault(); state.fly = null; state.av.tx = null; }
    if (e.key === 'Escape') document.querySelectorAll('.drawer').forEach(d => { if (d.id !== 'creator' || state.hasAvatar) d.hidden = true; });
    if (/^[1-8]$/.test(e.key) && !e.repeat) { const b = document.querySelector(`.pad[data-i="${+e.key - 1}"]`); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
  });
  window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  const ray = new THREE.Raycaster(), sphere = new THREE.Sphere(new THREE.Vector3(), 1);
  function pick(x, y) {
    ray.setFromCamera({ x: x / W * 2 - 1, y: -(y / H * 2 - 1) }, camera);
    const hit = ray.ray.intersectSphere(sphere, new THREE.Vector3()); if (!hit) return null;
    return [Math.asin(clamp(hit.y, -1, 1)) * R2D, Math.atan2(-hit.z, hit.x) * R2D];
  }
  const inBox = (r, la, lo) => lo >= r.box[0] && lo <= r.box[2] && la >= r.box[1] && la <= r.box[3];
  function worldClick(ll) {
    if (state.quiz) { if (state.quiz.waiting) answerQuiz(ll); return; }
    if (state.flight) return; const r = REGIONS.find(r => inBox(r, ll[0], ll[1])); if (r) selectRegion(r.id);
  }
  function onGlobeClick(x, y) { const ll = pick(x, y); if (ll) worldClick(ll); }
  function flyCam(lat, lon, dist, dur) {
    const dl = ((lon - state.lon + 540) % 360) - 180, ang = angDist(state.lat, state.lon, lat, lon);
    state.fly = { la0: state.lat, lo0: state.lon, d0: state.dist, la1: clamp(lat, -80, 80), lo1: state.lon + dl, d1: dist || state.dist, t0: performance.now(), dur: dur || clamp(700 + ang * 20, 800, 2600), bump: Math.min(.8, ang / 90) };
    state.vLat = state.vLon = 0;
  }
  function selectRegion(id) { if (state.flight || state.quiz) return; state.sel = id; const r = regById[id]; flyCam(r.clat, r.clon, 2.5); cardKey = ''; if (engine) { cacheRegion(id, true); setTimeout(() => preloadNear(id), 1500); } }

  // ───────────────────────── voyage en avion
  function slerp(a, b, t) { const w = Math.acos(clamp(a.dot(b), -1, 1)); if (w < 1e-5) return a.clone(); const s = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).add(b.clone().multiplyScalar(Math.sin(t * w) / s)); }
  function boardTo(id, then) {
    if (state.flight) return; const from = regById[state.at], to = regById[id];
    if (state.quiz) stopQuiz(); startAudio();
    if (from === to) { enterRegion(then); return; }
    setMode('globe');
    const a = vec(from.lat, from.lon), b = vec(to.lat, to.lon), ang = angDist(from.lat, from.lon, to.lat, to.lon), km = ang * 111.2;
    state.flight = { a, b, to, then, t0: performance.now() + 900, dur: clamp(2600 + ang * 42, 3600, 7800), km, d0: state.dist };
    state.sel = id; state.fly = null; flyCam(from.lat, from.lon, 2.3, 850);
    const no = 'AS ' + (100 + Math.floor(Math.random() * 900));
    $('#ticket').innerHTML = `<div class="tk-av">${AVATAR.svg(state.avatar, { size: 60, portrait: true })}</div><div class="tk-main"><small>${tt("Carte d'embarquement · vol {no}", { no })}</small><div class="tk-route"><b>${from.hub}</b><i></i><b>${to.hub}</b></div><small>${tt('{who} · {km} km · destination : {to}', { who: state.avatar.name || tt('Passager'), km: fmt(km), to: to.name })}</small></div>`;
    $('#ticket').hidden = false; document.body.classList.add('flying'); cardKey = '';
    setTimeout(() => guideSay('fly', tt("Bon vol vers {hub} ! Regarde la route de l'avion : c'est le chemin le plus court sur la Terre, même s'il paraît courbe sur la carte.", { hub: to.hub }), true), 300);
  }
  const mBasis = new THREE.Matrix4(), vF = new THREE.Vector3(), vR = new THREE.Vector3();
  function flightTick(now) {
    const f = state.flight; if (!f) return;
    const u = clamp((now - f.t0) / f.dur, 0, 1), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    if (now < f.t0) return; f.e = e;
    const alt = 1.012 + .07 * Math.sin(Math.PI * e), p = slerp(f.a, f.b, e), p2 = slerp(f.a, f.b, Math.min(1, e + .01));
    plane.visible = trail.visible = true;
    const n = p.clone().normalize(); vF.copy(p2).sub(p); if (vF.lengthSq() < 1e-10) vF.copy(f.b).sub(f.a); vF.addScaledVector(n, -vF.dot(n)).normalize(); vR.crossVectors(vF, n);
    const sc = .55 + .6 * Math.sin(Math.PI * e);
    mBasis.makeBasis(vR.clone().multiplyScalar(sc), vF.clone().multiplyScalar(sc), n.clone().multiplyScalar(sc)); mBasis.setPosition(p.clone().multiplyScalar(alt)); plane.matrix.copy(mBasis);
    const arr = trailGeo.attributes.position.array, cnt = Math.max(2, Math.round(e * 100) + 1);
    for (let i = 0; i < cnt; i++) { const t = e * i / (cnt - 1), q = slerp(f.a, f.b, t).multiplyScalar(1.012 + .07 * Math.sin(Math.PI * t)); arr[i * 3] = q.x; arr[i * 3 + 1] = q.y; arr[i * 3 + 2] = q.z; }
    trailGeo.setDrawRange(0, cnt); trailGeo.attributes.position.needsUpdate = true; trail.computeLineDistances();
    state.lat = clamp(Math.asin(clamp(n.y, -1, 1)) * R2D, -80, 80); state.lon = Math.atan2(-n.z, n.x) * R2D; state.dist = 2.3 + .5 * Math.sin(Math.PI * e);
    if (u >= 1) {
      state.km += f.km; setTimeout(checkBadges, 3200); state.at = f.to.id; state.flight = null; plane.visible = trail.visible = false; $('#ticket').hidden = true; document.body.classList.remove('flying');
      save(); refreshLabels(); toast(tt('Bienvenue : <b>{r}</b>. Vous avez parcouru {km} km.', { r: f.to.name, km: fmt(f.km) })); enterRegion(f.then);
    }
  }

  // ───────────────────────── mini-carte de région
  function setMode(m) {
    state.mode = m; document.body.classList.toggle('in-region', m === 'region'); cardKey = '';
    $('#bMode .t').textContent = m === 'region' ? tt('Retour au globe') : tt('Explorer à pied');
    if (m === 'globe') { const r = regById[state.at]; state.sel = state.at; state.lat = clamp(r.clat, -80, 80); state.lon = r.clon; state.dist = 2.6; }
  }
  function enterRegion(target) {
    const r = regById[state.at], av = state.av;
    if (!inBox(r, av.lat, av.lon) || av.reg !== r.id) { av.lat = r.lat; av.lon = r.lon; av.reg = r.id; state.cam.lat = r.lat; state.cam.lon = r.lon; }
    av.tx = null; setMode('region');
    if (engine) { cacheRegion(r.id); setTimeout(() => preloadNear(r.id), 2500); }
    if (target) walkTo(target.lat, target.lon);
  }
  function walkTo(lat, lon) { const r = regById[state.at]; state.av.tx = clamp(lon, r.box[0], r.box[2]); state.av.ty = clamp(lat, r.box[1], r.box[3]); }
  const view = { S: 10, ccx: 0, ccy: 0, cos: 1 };
  const m2s = (lat, lon) => [view.ccx + (lon - state.cam.lon) * view.S * view.cos, view.ccy - (lat - state.cam.lat) * view.S];
  const s2m = (x, y) => [state.cam.lat - (y - view.ccy) / view.S, state.cam.lon + (x - view.ccx) / (view.S * view.cos)];
  const mClick = e => { if (state.mode !== 'region') return; const [la, lo] = s2m(e.clientX, e.clientY); walkTo(la, lo); };
  const mp = new Map(); let mPinch = 0, mZoom0 = 1;
  mini.addEventListener('pointerdown', e => {
    mini.setPointerCapture(e.pointerId); mp.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mp.size === 2) { const [a, b] = [...mp.values()]; mPinch = Math.hypot(a.x - b.x, a.y - b.y); mZoom0 = state.zoom; state.av.tx = null; } else mClick(e);
  });
  mini.addEventListener('pointermove', e => {
    const p = mp.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (mp.size === 2) { const [a, b] = [...mp.values()]; if (mPinch > 0) state.zoom = clamp(mZoom0 * Math.hypot(a.x - b.x, a.y - b.y) / mPinch, .55, 2.6); } else mClick(e);
  });
  const mEnd = e => mp.delete(e.pointerId); mini.addEventListener('pointerup', mEnd); mini.addEventListener('pointercancel', mEnd);
  mini.addEventListener('wheel', e => { e.preventDefault(); state.zoom = clamp(state.zoom * Math.exp(-e.deltaY * .0012), .55, 2.6); }, { passive: false });
  for (const c of WORLD.countries) { let best = 0, bb = c.b[0]; c.b.forEach(b => { const a = (b[2] - b[0]) * (b[3] - b[1]); if (a > best) { best = a; bb = b; } }); c.cx = (bb[0] + bb[2]) / 2; c.cy = (bb[1] + bb[3]) / 2; c.area = best; }

  function regionTick(dt, now) {
    const r = regById[state.at], av = state.av, speed = r.vw / 6.5 * dt / 1000;
    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('q')) dx -= 1; if (keys.has('ArrowRight') || keys.has('d')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('z')) dy += 1; if (keys.has('ArrowDown') || keys.has('s')) dy -= 1;
    if (!dx && !dy && av.tx != null) { const ex = (av.tx - av.lon) * r.cosL, ey = av.ty - av.lat, d = Math.hypot(ex, ey); if (d < speed * 1.2) { av.lon = av.tx; av.lat = av.ty; av.tx = null; } else { dx = ex / d; dy = ey / d; } }
    av.moving = !!(dx || dy);
    if (av.moving) { const n = Math.hypot(dx, dy); av.lon = clamp(av.lon + dx / n * speed / r.cosL, r.box[0], r.box[2]); av.lat = clamp(av.lat + dy / n * speed, r.box[1], r.box[3]); if (dx) av.face = dx > 0 ? 1 : -1; av.t += dt; }
    state.cam.lat += (av.lat - state.cam.lat) * Math.min(1, dt / 220); state.cam.lon += (av.lon - state.cam.lon) * Math.min(1, dt / 220);
    if (av.moving && hudCountry) { av.stepT = (av.stepT || 0) + dt; if (av.stepT > 310) { av.stepT = 0; sfx('step'); } }
    questTick(r, now); localTick(r);
  }
  function drawRegion(now) {
    const r = regById[state.at], x = mctx, av = state.av;
    view.cos = r.cosL; view.ccx = W / 2 - offX; view.ccy = H / 2 - offY;
    const freeW = W - 2 * offX, freeH = H - 2 * offY; view.S = Math.max(freeW / (r.vw * r.cosL), freeH / (r.vw * .8)) * state.zoom;
    x.setTransform(DPR, 0, 0, DPR, 0, 0); x.fillStyle = '#2a8fd6'; x.fillRect(0, 0, W, H);
    const [latT, lonL] = s2m(0, 0), [latB, lonR] = s2m(W, H);
    if (dayImg.complete && dayImg.naturalWidth) {
      const iw = dayImg.naturalWidth, ih = dayImg.naturalHeight; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      const sx = (lonL + 180) / 360 * iw, sw = (lonR - lonL) / 360 * iw, sy = (90 - latT) / 180 * ih, sh = (latT - latB) / 180 * ih;
      const cx0 = Math.max(0, sx), cy0 = Math.max(0, sy), cx1 = Math.min(iw, sx + sw), cy1 = Math.min(ih, sy + sh);
      if (cx1 > cx0 && cy1 > cy0) x.drawImage(dayImg, cx0, cy0, cx1 - cx0, cy1 - cy0, (cx0 - sx) / sw * W, (cy0 - sy) / sh * H, (cx1 - cx0) / sw * W, (cy1 - cy0) / sh * H);
      x.globalCompositeOperation = 'screen'; x.fillStyle = 'rgb(10,44,92)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'overlay'; x.fillStyle = 'rgba(255,225,170,.38)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    }
    // côtes, frontières, noms de pays
    x.lineJoin = 'round'; x.beginPath();
    const vis = [];
    for (const c of WORLD.countries) {
      let any = false;
      for (let k = 0; k < c.p.length; k++) {
        const b = c.b[k]; if (b[2] < lonL || b[0] > lonR || b[3] < latB || b[1] > latT) continue; any = true;
        const ring = c.p[k]; for (let i = 0; i < ring.length; i += 2) { const sx = view.ccx + (ring[i] - state.cam.lon) * view.S * view.cos, sy = view.ccy - (ring[i + 1] - state.cam.lat) * view.S; i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); } x.closePath();
      }
      if (any) vis.push(c);
    }
    x.fillStyle = 'rgba(255,240,200,.12)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1.4; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 11px ' + FF;
    for (const c of vis) { if (c.area * view.S * view.S * view.cos < 3000) continue; const [sx, sy] = m2s(c.cy, c.cx); if (sx < 0 || sx > W || sy < 0 || sy > H) continue; x.lineWidth = 3; x.strokeStyle = 'rgba(20,30,70,.45)'; x.strokeText(I18.latin ? c.n.toUpperCase().split('').join('\u200a') : c.n, sx, sy); x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(I18.latin ? c.n.toUpperCase().split('').join(' ') : c.n, sx, sy); }
    // limite de la région
    { const [x0, y0] = m2s(r.box[3], r.box[0]), [x1, y1] = m2s(r.box[1], r.box[2]); x.setLineDash([6, 6]); x.strokeStyle = r.color; x.globalAlpha = .5; x.lineWidth = 1.5; x.strokeRect(x0, y0, x1 - x0, y1 - y0); x.setLineDash([]); x.globalAlpha = 1; }
    // cible de marche
    if (av.tx != null) { const [tx, ty] = m2s(av.ty, av.tx), [ax, ay] = m2s(av.lat, av.lon); x.setLineDash([3, 6]); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(tx, ty); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(tx, ty, 5, 0, 7); x.stroke(); }
    // lieux
    const cx = view.ccx, cy = view.ccy;
    for (const p of r.places) {
      const [sx, sy] = m2s(p.lat, p.lon), rad = p.radius * view.S, g = p.genres[state.scene[p.name] || 0], w = state.weights[g.id] || 0, col = p.genres.some(q => state.found.has(q.id)) ? g.color : '#ffffff';
      const on = sx > -rad && sx < W + rad && sy > -rad && sy < H + rad;
      if (on) {
        x.beginPath(); x.arc(sx, sy, rad, 0, 7); x.fillStyle = col; x.globalAlpha = .16 + w * .14; x.fill(); x.globalAlpha = .9; x.strokeStyle = col; x.lineWidth = 2.5; x.stroke();
        x.beginPath(); x.arc(sx, sy, rad * .4, 0, 7); x.globalAlpha = .5; x.stroke();
        if (w > 0 && state.started) for (let k = 0; k < 2; k++) { const ph = (now / 1500 + k * .5) % 1; x.beginPath(); x.arc(sx, sy, rad * ph, 0, 7); x.globalAlpha = (1 - ph) * .6 * w; x.lineWidth = 2; x.stroke(); }
        x.globalAlpha = 1; x.beginPath(); x.arc(sx, sy, 8, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke();
        x.textAlign = 'left'; x.font = '600 13px ' + FF; x.lineWidth = 3.5; x.strokeStyle = 'rgba(5,8,14,.85)'; x.strokeText(p.name, sx + 13, sy - 5); x.fillStyle = '#fff'; x.fillText(p.name, sx + 13, sy - 5);
        const names = p.genres.map(q => state.found.has(q.id) ? q.name : '?').join(' · '); x.font = '500 11.5px ' + FF; x.strokeText(names, sx + 13, sy + 10); x.fillStyle = col; x.fillText(names, sx + 13, sy + 10);
        { // l'habitant du lieu, habillé à la mode d'ici
          const L = localOf(p), [lx, ly] = m2s(L.lat, L.lon), hop = Math.sin(now / 700 + lx) * 1.5;
          x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(lx, ly + 1, 13, 5, 0, 0, 7); x.fill();
          if (L.img.complete && L.img.naturalWidth) x.drawImage(L.img, lx - 26, ly - 69 - hop, 52, 69);
          x.font = '700 11.5px ' + FF; x.textAlign = 'center'; const tw = x.measureText(L.name).width + 14; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(lx - tw / 2, ly - 82 - hop, tw, 18, 9); x.fill(); x.fillStyle = '#1c2145'; x.fillText(L.name + (state.likes[p.genres[0].id] == null ? ' 💬' : ''), lx, ly - 69 - hop); x.textAlign = 'left';
        }
      } else {
        // flèche au bord de l'écran vers un lieu hors champ
        const a = Math.atan2(sy - cy, sx - cx), mx = (W - 2 * offX) / 2 - 34, my = (H - 2 * offY) / 2 - 34, k = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6));
        const ex = cx + Math.cos(a) * k, ey = cy + Math.sin(a) * k;
        x.save(); x.translate(ex, ey); x.rotate(a); x.fillStyle = col; x.globalAlpha = .9; x.beginPath(); x.moveTo(12, 0); x.lineTo(-6, -8); x.lineTo(-6, 8); x.closePath(); x.fill(); x.restore();
        x.font = '500 11px ' + FF; x.textAlign = Math.cos(a) > .3 ? 'right' : Math.cos(a) < -.3 ? 'left' : 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(5,8,14,.85)';
        const lx = ex - Math.cos(a) * 16, ly = ey - Math.sin(a) * 16; x.strokeText(p.name, lx, ly); x.fillStyle = '#fff'; x.fillText(p.name, lx, ly);
      }
    }
    x.globalAlpha = 1;
    // instrument perdu : il scintille quand on est tout près
    { const q = questOf(r); if (!state.treasure.has(r.id) && q.near >= 0 && q.d < r.vw * .14) { const [qx, qy] = m2s(q.fr[q.near].lat, q.fr[q.near].lon), k = 1 + .25 * Math.sin(now / 160); x.save(); x.translate(qx, qy); x.rotate(now / 900); x.fillStyle = '#ffd23f'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 10; i++) { const rr = (i % 2 ? 6 : 15) * k, a = i * Math.PI / 5; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke(); x.restore(); } }
    // personnage
    const [ax, ay] = m2s(av.lat, av.lon), bob = av.moving ? Math.abs(Math.sin(av.t / 110)) * 5 : Math.sin(now / 600) * 1.2, onSea = !hudCountry, hh = 68, ww = hh * .75;
    if (state.current && bass > .02) { x.beginPath(); x.arc(ax, ay - 10, 30 + bass * 70, 0, 7); x.strokeStyle = state.current.color; x.globalAlpha = Math.min(.85, bass * 2.4); x.lineWidth = 4; x.stroke(); x.globalAlpha = 1; }
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(ax, ay + 2, 17, 6, 0, 0, 7); x.fill();
    if (onSea) { x.fillStyle = '#8a5a34'; x.beginPath(); x.moveTo(ax - 30, ay - 10); x.quadraticCurveTo(ax, ay + 16, ax + 30, ay - 10); x.closePath(); x.fill(); x.strokeStyle = '#5d3a1e'; x.lineWidth = 2; x.stroke(); }
    if (avImg.complete && avImg.naturalWidth) { x.save(); x.translate(ax, ay - bob - (onSea ? 6 : 0)); x.scale(av.face, 1); x.rotate(av.moving ? Math.sin(av.t / 110) * .06 : 0); x.drawImage(avImg, -ww / 2, -hh, ww, hh); x.restore(); }
    if (state.avatar.name) { x.font = '600 12px ' + FF; x.textAlign = 'center'; const tw = x.measureText(state.avatar.name).width + 14; x.fillStyle = 'rgba(8,11,19,.8)'; x.beginPath(); x.roundRect(ax - tw / 2, ay - hh - bob - 24, tw, 19, 9); x.fill(); x.fillStyle = '#fff'; x.fillText(state.avatar.name, ax, ay - hh - bob - 14); }
  }

  // ───────────────────────── carte d'information
  const card = $('#cardBody'); let cardKey = '';
  const setZone = c => document.documentElement.style.setProperty('--zone', c);
  function renderZone(g) {
    const pl = engine && engine.ready(g) ? engine.player(g) : null, sp = g.spot, pr = state.sono[g.id] || 'tout', info = INFO[g.id]; setZone(g.color);
    const beats = []; for (let i = 0; i < g.bar; i++) beats.push(`<i class="${i % g.div === 0 ? 'beat' : ''}"></i>`);
    const groups = []; g.tracks.forEach((t, i) => { const T = tradOf(t); let G = groups.find(x => x.T.name === T.name); if (!G) { G = { T, t, ids: [] }; groups.push(G); } G.ids.push(i); });
    const insts = groups.map(G => {
      const { T, t, ids } = G, key = 'solo:' + ids.join('.'), on = pr === key, muted = pl && ids.every(i => pl.muted.has(i)); wantWiki(T.wiki);
      const ks = SAMPLES[t.inst] ? Object.keys(SAMPLES[t.inst].s) : [], note = t.map ? [].concat(Object.values(t.map)[0][0])[0] : ks[Math.floor(ks.length / 2)];
      return `<div class="icard${muted ? ' muted' : ''}${on ? ' solo' : ''}" data-ts=" ${ids.join(' ')} ">${wikiPh(T.wiki, T.name[0])}
        <div class="ibody"><b>${T.name}</b><small>${T.sub ? tt('Joué ici par : {x} (vrai enregistrement)', { x: I18.latin ? t.label.toLowerCase() : t.label }) : (INST[t.inst] ? INST[t.inst][1] : '')}${ids.length > 1 ? ' · ' + tt('{n} parties', { n: ids.length }) : ''}</small>${T.desc ? `<p>${T.desc}</p>` : ''}
        <div class="ibtns"><button data-sono="${on ? 'tout' : key}">${on ? tt("◼ Tout l'orchestre") : tt('▶ Écouter seul')}</button><button data-note="${t.inst}|${note}">${tt('Une frappe')}</button><button data-mute="${ids.join('.')}">${muted ? tt('Remettre') : tt('Couper')}</button></div></div></div>`;
    }).join('');
    const L = localOf(sp), lk = state.likes[g.id];
    card.innerHTML = `
      ${sp.genres.length > 1 ? `<div class="sect"><h3>${tt('Les scènes de {p}', { p: sp.name })}</h3><div class="tabs">${sp.genres.map((q, i) => `<button class="tab${q === g ? ' on' : ''}" data-scene="${i}">${state.found.has(q.id) || q === g ? q.name : tt('Scène à découvrir')}</button>`).join('')}</div></div>` : ''}
      <div><div class="eyebrow">${g.place} · ${g.country}</div><h2>${g.name}</h2></div>
      <div class="meta"><span>${g.meter}</span><span>${tt('{n} battements/min', { n: g.bpm })}</span><span>${g.era}</span></div>
      <p class="blurb">${g.blurb}</p>
      
      ${!state.started ? `<p class="note">${tt('Créez votre personnage pour lancer le son.')}</p>` : pl ? '' : `<p class="loading">${tt('Accordage des instruments…')}</p>`}
      <div class="sect"><h3>${tt('Sonorités — choisissez ce que vous écoutez')}</h3><div class="tabs">${presetsOf(g).map(x => `<button class="tab${(pr === x[0] || (x[0] === 'tout' && pr.startsWith('solo:'))) && x[0] !== 'lock' ? ' on' : ''}${x[0] === 'lock' ? ' lock' : ''}" data-sono="${x[0]}">${x[1]}</button>`).join('')}</div></div>
      <details class="more" data-d="inst"${od('inst')}><summary>${tt('Les instruments de cette musique')}</summary><div class="icards">${insts}</div><p class="note">${tt("Photos : Wikipédia (affichées si vous êtes connecté). Sons : de vrais enregistrements ; quand l'instrument d'origine n'a pas pu être enregistré, un instrument proche joue son rôle, et c'est indiqué.")}</p></details>
      ${info ? `<details class="more" data-d="info"${od('info')}><summary>${tt('En savoir plus')}</summary><div class="infos"><p><b>${tt('La voix')}</b>${info[0]}</p><p><b>${tt("L'accompagnement")}</b>${info[1]}</p></div><div class="sect"><h3>${tt('La mesure')}</h3><div class="steps">${beats.join('')}</div></div></details>` : `<details class="more" data-d="info"${od('info')}><summary>${tt('La mesure')}</summary><div class="steps">${beats.join('')}</div></details>`}
      <details class="more" data-d="jam"${looper.gid === g.id ? ' open' : od('jam')}><summary>${tt('À vous de jouer — touches 1 à {n}', { n: g.jam.length })}</summary><div class="sect"><div class="pads">${g.jam.map((j, i) => `<button class="pad" data-i="${i}"><kbd>${i + 1}</kbd>${j[2] || noteLabel(j[1])}</button>`).join('')}</div></div>
      <div class="loop">${(() => {
        const mine = looper.gid === g.id && !looper.saved;
        if (mine && looper.armed) return `<button class="lbtn rec" data-loop="rec">${tt('Prêt… départ au prochain temps fort')}</button>`;
        if (mine && looper.rec) return `<button class="lbtn rec" data-loop="rec">${tt('● Enregistrement — jouez sur les pads')}</button>`;
        return `<button class="lbtn" data-loop="rec">● REC</button><button class="lbtn" data-loop="len">${looper.long ? tt('Boucle de 16 temps') : tt('Boucle de 8 temps')}</button>${mine && looper.ev.length ? `${looper.kept ? '' : `<button class="lbtn" data-loop="save">${tt('Garder dans le carnet')}</button>`}<button class="lbtn" data-loop="clear">${tt('Effacer')}</button>` : ''}`;
      })()}</div></details>
      ${(() => { const ok = state.placeOK.has(sp._name); return `<div class="ptest${ok ? ' done' : ''}"><p>${ok ? tt('✓ Tu as réussi le test de {p}.', { p: sp.name }) : tt('Cinq questions sur la musique de {p}. Quatre bonnes réponses pour valider le lieu.', { p: sp.name })}</p><button class="go" data-ptest="${sp.name}">${ok ? tt('Refaire le test') : tt('Tester mes connaissances sur {p}', { p: sp.name })}</button></div>`; })()}
      <div class="talkrow">${AVATAR.svg(L.cfg, { size: 46, portrait: true })}<span>${lk == null ? tt('<b>{who}</b> vit ici et aimerait savoir ce que vous pensez de cette musique.', { who: L.name }) : tt('Vous avez dit à <b>{who}</b> : « {what} ».', { who: L.name, what: LIKE[lk] })}</span>${state.mode === 'region' ? `<button data-talkto="${sp.name}">${lk == null ? tt('Aller lui parler') : tt('Revoir')}</button>` : ''}</div>
      <a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(g.listen)}">${tt('Écouter de vrais artistes de ce genre sur YouTube ↗')}</a>`;
  }
  const OD = new Set(['inst']), od = k => OD.has(k) ? ' open' : '';
  card.addEventListener('toggle', e => { const d = e.target.closest && e.target.closest('details[data-d]'); if (d) d.open ? OD.add(d.dataset.d) : OD.delete(d.dataset.d); }, true);
  function spotList(r, withDist) {
    return `<div class="near">${r.places.map(p => {
      const names = p.genres.map(q => state.found.has(q.id) ? q.name : '?').join(' · '), done = p.genres.every(q => state.found.has(q.id));
      let extra = p.country;
      if (withDist) { const d = angDist(state.av.lat, state.av.lon, p.lat, p.lon), b = bearing(state.av.lat, state.av.lon, p.lat, p.lon); extra = d < p.radius * .4 ? tt('vous y êtes') : tt('{km} km {dir}', { km: fmt(d * 111.2), dir: COMPASS[Math.round(b / 45) % 8] }); }
      return `<button data-spot="${r.id}|${p.name}"><span class="arrow" style="color:${done ? r.color : '#fff'}">${done ? '●' : '○'}</span><span><b>${p.name} — ${names}</b><small>${extra}</small></span></button>`;
    }).join('')}</div>`;
  }
  function renderRegionWalk(r) {
    setZone(r.color); const n = r.genres.filter(g => state.found.has(g.id)).length;
    card.innerHTML = `<div><div class="eyebrow">${tt('Vous explorez')}</div><h2>${r.name}</h2></div>
      <div class="meta"><span>${tt('{n}/{t} musiques découvertes', { n, t: r.genres.length })}</span><span>${hudCountry || tt('en mer')}</span></div>
      <p class="blurb">${tt('Marchez vers un cercle lumineux : la musique monte quand vous approchez, et elle est à fond au centre. Cliquez sur la carte pour vous déplacer, ou utilisez les flèches du clavier.')}</p>
      ${(() => { const q = questOf(r), b = questBand(r, q), n = fragCount(r.id); return `<div class="quest${b === 9 ? ' done' : ''}"><h3>${tt('Quête : les 3 fragments de rythme')}</h3><p>${b === 9 ? tt("Fragments réunis : {x} rejoue. Tampon doré obtenu, et la « version de fête » s'ajoute aux sonorités de chaque musique de la région.", { x: q.label }) : tt('Le rythme de {x} a été dispersé en trois fragments, cachés dans la région. Chacun appelle : le son devient plus fort et plus rapide quand vous approchez.', { x: q.label })}</p>${b === 9 ? '' : `<p class="hint">${tt('Fragments : {n}/3 — {hint}', { n, hint: QHINT[b] })}</p>`}</div>`; })()}
      <div class="sect"><h3>${tt('Les lieux de la région — cliquez pour y marcher')}</h3>${spotList(r, true)}</div>
      ${`<p class="ptprog">${state.visas.has(r.id) ? tt('✓ Visa obtenu') + ' · ' : ''}${tt('Lieux validés : {n}/{t}. Réussis le test de chaque lieu pour obtenir le visa.', { n: r.places.filter(q => state.placeOK.has(q._name)).length, t: r.places.length })}</p>`}
      <button class="btn glass wide" data-act="globe">${tt("Retour à la carte pour prendre l'avion")}</button>`;
  }
  function renderRegionGlobe(r) {
    setZone(r.color); const n = r.genres.filter(g => state.found.has(g.id)).length, here = r.id === state.at;
    const km = here ? 0 : angDist(regById[state.at].lat, regById[state.at].lon, r.lat, r.lon) * 111.2;
    card.innerHTML = `<div><div class="eyebrow">${here ? tt('Vous êtes ici') : tt('À {km} km de vous', { km: fmt(km) })}</div><h2>${r.name}</h2></div>
      <div class="meta"><span>${tt('{n} musiques', { n: r.genres.length })}</span><span>${ttp('{n} découverte', '{n} découvertes', n)}</span><span>${tt('{n} lieux', { n: r.places.length })}</span></div>
      <button class="go" data-act="${here ? 'enter' : 'board'}" data-r="${r.id}">${here ? tt('Explorer à pied') : tt('Embarquer pour {hub}', { hub: r.hub })}</button>
      ${`<p class="ptprog">${state.visas.has(r.id) ? tt('✓ Visa obtenu') + ' · ' : ''}${tt('Lieux validés : {n}/{t}. Réussis le test de chaque lieu pour obtenir le visa.', { n: r.places.filter(q => state.placeOK.has(q._name)).length, t: r.places.length })}</p>`}
      <div class="sect"><h3>${tt('Ce qui vous attend')}</h3>${spotList(r, false)}</div>
      <p class="note">${tt('Choisissez une autre région en cliquant sur son cadre sur la carte.')} ${ttp('{n} musique sur {t} dans votre passeport, {km} km parcourus.', '{n} musiques sur {t} dans votre passeport, {km} km parcourus.', state.found.size, { t: GENRES.length, km: fmt(state.km) })}</p>`;
  }
  card.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act) { const a = act.dataset.act; if (a === 'globe') setMode('globe'); if (a === 'enter') { startAudio(); enterRegion(); } if (a === 'board') boardTo(act.dataset.r); if (a === 'quiz') startQuiz(); return; }
    const lp = e.target.closest('[data-loop]'); if (lp) { const a = lp.dataset.loop; if (a === 'rec') loopArm(); if (a === 'len') { looper.long = !looper.long; cardKey = ''; } if (a === 'clear') loopClear(); if (a === 'save') { loopSave(); cardKey = ''; } return; }
    const so = e.target.closest('[data-sono]'); if (so && state.current) { setSono(state.current, so.dataset.sono); return; }
    const sn = e.target.closest('[data-note]'); if (sn) { startAudio(); const [ins, k] = sn.dataset.note.split('|'); engine.load(ins).then(() => playSample(ins, k, .9)).catch(() => { }); return; }
    const ex = e.target.closest('[data-exam]'); if (ex) { openExam(ex.dataset.exam); return; }
    const pt = e.target.closest('[data-ptest]'); if (pt) { const rr = REGIONS.find(x => x.places.some(q => q.name === pt.dataset.ptest)); openExam(rr.id, pt.dataset.ptest); return; }
    const tk = e.target.closest('[data-talkto]'); if (tk) { const p = regById[state.at].places.find(q => q.name === tk.dataset.talkto); if (p) { const L = localOf(p); walkTo(L.lat, L.lon); } return; }
    const qm = e.target.closest('[data-qmode]'); if (qm) { beginQuiz(qm.dataset.qmode); return; }
    const sp = e.target.closest('[data-spot]');
    if (sp) { const [rid, name] = sp.dataset.spot.split('|'), p = regById[rid].places.find(q => q.name === name); if (rid === state.at && state.mode === 'region') walkTo(p.lat, p.lon); else boardTo(rid, p); return; }
    const tab = e.target.closest('[data-scene]');
    if (tab && state.current) { state.scene[state.current.spot.name] = +tab.dataset.scene; cardKey = ''; return; }
    const chip = e.target.closest('[data-mute]');
    if (chip && state.current && engine && engine.ready(state.current)) { const pl = engine.player(state.current), ids = chip.dataset.mute.split('.').map(Number), m = !pl.muted.has(ids[0]); ids.forEach(i => pl.setMute(i, m)); chip.closest('.icard').classList.toggle('muted', m); chip.textContent = m ? 'Remettre' : 'Couper'; }
  });
  card.addEventListener('pointerdown', e => {
    const pad = e.target.closest('.pad'); if (!pad || !state.current || !engine) return;
    const g = state.current, i = +pad.dataset.i, t = engine.ctx.currentTime + .005; padFire(g, i, t, 1);
    if ((looper.rec || (looper.armed && looper.origin - t < .15)) && looper.gid === g.id && !looper.saved) { let pos = Math.max(0, t - looper.origin); pos = (Math.round(pos / looper.q) * looper.q) % looper.len; looper.ev.push([pos, i, looper.origin + looper.len - .05]); looper.kept = false; }
    pad.classList.add('down'); setTimeout(() => pad.classList.remove('down'), 120);
  });

  // ───────────────────────── mixage
  function weightAt(g, la, lo) { const d = angDist(la, lo, g.lat, g.lon), R = g.radius; if (d >= R) return 0; if (d <= .4 * R) return 1; const t = (R - d) / (.6 * R); return t * t * (3 - 2 * t); }
  let toastT = 0;
  function toast(html, ms) { const t = $('#toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || 3400); }
  let failed = false, hudCountry = null;
  function loadFail(e) { if (failed) return; failed = true; console.error(e); toast(tt("Les enregistrements n'ont pas pu être chargés. Rechargez la page pour réessayer."), 8000); }
  function discover(g) {
    if (state.found.has(g.id)) return; state.found.add(g.id); save(); refreshLabels(); cardKey = ''; sfx('stamp'); addXP(50); setTimeout(checkBadges, 2800);
    const r = regById[g.region], done = r.genres.every(q => state.found.has(q.id)), before = rankOf(state.found.size - 1), after = rankOf(state.found.size);
    toast(done ? tt('Région complète : <b>{r}</b> — toutes ses musiques sont dans votre passeport.', { r: r.name }) : after !== before ? tt('Nouveau tampon : <b>{g}</b>. Vous devenez <b>{rank}</b>.', { g: g.name, rank: after }) : tt('Nouveau tampon dans votre passeport : <b>{g}</b>', { g: g.name }), 4200);
  }
  function mixTick() {
    let top = null, max = 0; const inReg = state.mode === 'region', r = regById[state.at];
    for (const g of GENRES) {
      let w = 0;
      const OV = state.exam ? state.exam.g : state.acadOpen ? (state.acadPlay ? state.acadPlay.g : null) : undefined;
      if (OV !== undefined) w = OV === g ? 1 : 0;
      else if (state.quiz) w = state.quiz.g === g && !state.quiz.done ? 1 : 0;
      else if (inReg && g.region === r.id && g.spot.genres[state.scene[g.spot.name] || 0] === g) w = weightAt(g, state.av.lat, state.av.lon);
      state.weights[g.id] = w; if (w > max) { max = w; top = g; }
      if (engine && w > 0) engine.ensure(g).catch(loadFail);
    }
    if (engine) {
      const now = engine.ctx.currentTime;
      for (const g of GENRES) {
        const w = state.weights[g.id], pl = engine.players[g.id];
        if (w > 0 && engine.ready(g)) { const p = engine.player(g); if (!p.playing) { p.start(now + .08); p.preset = state.quiz || state.exam ? 'tout' : (state.sono[g.id] || 'tout'); p.setRate(rateOf(p.preset)); cardKey = ''; } p.idle = 0; p.preset = state.acadPlay && state.acadPlay.g === g ? state.acadPlay.pr : state.quiz || state.exam ? 'tout' : (state.sono[g.id] || 'tout'); p.out.gain.setTargetAtTime(w * Math.pow(w / max, 2) * (LEVEL[g.id] || 1), now, .22); }
        else if (pl && pl.playing) { pl.out.gain.setTargetAtTime(0, now, .15); pl.idle = (pl.idle || 0) + 1; if (pl.idle > 12) pl.stop(); }
      }
      if (ocean) ocean.setTargetAtTime(!state.quiz && max < .1 && (state.flight || (inReg && !hudCountry)) ? .22 : 0, now, .6);
      loopPhase(now); spatialTick(now); if (looper.play && !looper.saved && (!state.current || state.current.id !== looper.gid)) { looper.play = looper.rec = looper.armed = false; }
    }
    const cur = state.quiz || state.exam || state.acadOpen ? null : (max > .02 ? top : null);
    if (cur && max > .5 && state.started) discover(cur);
    state.current = cur;
    if (state.quiz) return;
    let key;
    if (state.flight) key = 'f:' + state.flight.to.id;
    else if (cur) key = 'z:' + cur.id + state.started + (engine ? engine.ready(cur) : 0) + state.found.size;
    else if (inReg) key = 'w:' + r.id + (hudCountry || '') + state.found.size + questBand(r, questOf(r)) + fragCount(r.id) + r.places.map(p => Math.round(angDist(state.av.lat, state.av.lon, p.lat, p.lon) * 4)).join();
    else key = 'g:' + state.sel + state.at + state.found.size;
    if (key === cardKey) return; cardKey = key;
    if (state.flight) { const t = state.flight.to; setZone(t.color); card.innerHTML = `<div><div class="eyebrow">${tt('En vol')}</div><h2>${tt('Cap sur {hub}', { hub: t.hub })}</h2></div><p class="blurb">${tt("Attachez votre ceinture : {km} km jusqu'à la région « {r} ». {n} musiques vous y attendent dans {p} lieux.", { km: fmt(state.flight.km), r: t.name, n: t.genres.length, p: t.places.length })}</p>`; }
    else if (cur) renderZone(cur); else if (inReg) renderRegionWalk(r); else renderRegionGlobe(regById[state.sel]);
  }
  function hudTick() {
    const inReg = state.mode === 'region', la = inReg ? state.av.lat : state.lat, lo = ((inReg ? state.av.lon : state.lon) + 540) % 360 - 180;
    hudCountry = countryAt(la, lo);
    if (!hudCountry && inReg) for (const [dy, dx] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3], [.3, .3], [-.3, -.3], [.3, -.3], [-.3, .3]]) { hudCountry = countryAt(la + dy, lo + dx); if (hudCountry) break; }
    $('#where').innerHTML = `${inReg ? regById[state.at].name + ' · ' : ''}<b>${hudCountry || (inReg ? tt('en mer') : tt("au-dessus de l'océan"))}</b> · ${rankOf(state.found.size)} · ${tt('niv. {n}', { n: lvlOf(state.xp) })}`;
  }

  // ───────────────────────── son
  function startAudio() {
    if (state.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    try { engine = new Engine(new AC({ latencyHint: 'interactive' })); } catch (e) { toast(tt('Ce navigateur ne peut pas jouer le son.')); return; }
    engine.ctx.resume(); engine.master.gain.value = state.volume; state.started = true; cardKey = '';
    // ordonnanceur à anticipation : un Worker bat toutes les 25 ms, on planifie 100 ms d'avance sur l'horloge audio
    // (davantage quand l'onglet est caché, car les navigateurs ralentissent alors les minuteries)
    const tick = () => { const until = engine.ctx.currentTime + (document.hidden ? 1.4 : .1); for (const id in engine.players) { const p = engine.players[id]; if (p.playing) p.schedule(until, true); } loopTick(until); };
    try { const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},25)'], { type: 'text/javascript' }))); wk.onmessage = tick; wk.onerror = () => setInterval(tick, 25); } catch (e) { setInterval(tick, 25); }
    SFX_PACKS.forEach(i => engine.load(i).catch(() => { }));
    engine.load('ocean').then(pack => { const s = engine.ctx.createBufferSource(); s.buffer = pack.bufs.s2; s.loop = true; const g = engine.ctx.createGain(); g.gain.value = 0; ocean = g.gain; s.connect(g); g.connect(engine.bus); s.start(); }).catch(() => { });
  }
  $('#vol').addEventListener('input', e => { state.volume = e.target.value / 100; if (engine) engine.master.gain.setTargetAtTime(state.volume, engine.ctx.currentTime, .05); });
  document.addEventListener('visibilitychange', () => { if (engine && !document.hidden) engine.ctx.resume(); });

  // ───────────────────────── création du personnage
  const O = AVATAR.OPT;
  // création / retouche du personnage — et du guide, avec le même atelier
  const GPRE = [
    ['Baba', { skin: '#52301a', build: 'moyen', age: 'ancien', face: 'long', eyes: 'amande', brows: 'epais', nose: 'large', lips: 'moyennes', beardStyle: 'longue', beardColor: '#eeeeea', hair: 'rase', hairColor: '#eeeeea', outfit: 'boubou', color: '#1f4e9c', acc: 'aucun', hat: 'kufi', hatColor: '#f7f3ea', glasses: 'aucunes' }],
    ['Mama', { skin: '#6d3e22', build: 'costaud', age: 'ancien', face: 'rond', eyes: 'amande', brows: 'fins', nose: 'large', lips: 'pleines', beardStyle: 'aucune', hair: 'foulard', hairColor: '#a8a8a8', outfit: 'robe', color: '#e8762b', acc: 'aucun', hat: 'aucun', glasses: 'rondes' }],
    ['Lalla', { skin: '#d69e72', build: 'mince', age: 'ancien', face: 'ovale', eyes: 'amande', brows: 'fins', nose: 'fin', lips: 'fines', beardStyle: 'aucune', hair: 'chignon', hairColor: '#eeeeea', outfit: 'djellaba', color: '#2f8f83', acc: 'aucun', hat: 'aucun', glasses: 'carrees' }],
    ['Sensei', { skin: '#f3cfb0', build: 'mince', age: 'ancien', face: 'long', eyes: 'fins', brows: 'epais', nose: 'moyen', lips: 'fines', beardStyle: 'bouc', beardColor: '#eeeeea', hair: 'chauve', hairColor: '#a8a8a8', outfit: 'kimono', color: '#22262f', acc: 'aucun', hat: 'aucun', glasses: 'aucunes' }],
    ['Kofi', { skin: '#8a5230', build: 'moyen', age: 'adulte', face: 'carre', eyes: 'ronds', brows: 'epais', nose: 'moyen', lips: 'pleines', beardStyle: 'courte', hair: 'locks', hairColor: '#151010', outfit: 'boubou', color: '#35c48a', acc: 'casque', hat: 'aucun', glasses: 'aucunes' }]
  ];
  let crMode = 'me', crSec = 'corps';
  const crT = () => crMode === 'guide' ? state.guide.cfg : state.avatar;
  const SECS = { corps: [['skin', 'Couleur de peau', 'sw'], ['build', 'Silhouette'], ['age', 'Âge']],
    visage: [['face', 'Forme du visage'], ['eyes', 'Yeux'], ['eyeColor', 'Couleur des yeux', 'sw'], ['brows', 'Sourcils'], ['nose', 'Nez'], ['lips', 'Lèvres'], ['beardStyle', 'Barbe'], ['glasses', 'Lunettes']],
    cheveux: [['hair', 'Coiffure'], ['hairColor', 'Couleur des cheveux', 'sw']],
    tenue: [['outfit', 'Tenue'], ['color', 'Couleur de la tenue', 'sw'], ['hat', 'Couvre-chef'], ['acc', 'Accessoire']] };
  function renderCreator() {
    const a = crT(), G = crMode === 'guide';
    $('#creator h2').textContent = G ? tt('Personnalise ton guide') : tt('Créez votre voyageur');
    $('#creator .lead').textContent = G ? tt("Choisis l'apparence et le nom de celui ou celle qui t'explique les règles du jeu.") : tt("Ce personnage prendra l'avion d'une région à l'autre et marchera sur les cartes à la rencontre des musiques du monde.");
    const sw = (key, list) => `<div class="sws">${list.map(c => `<button class="sw${a[key] === c ? ' on' : ''}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`;
    const ch = (key, list, lab) => `<div class="opts">${list.map(c => `<button class="opt${a[key] === c ? ' on' : ''}" data-k="${key}" data-v="${c}">${tt(lab[c])}</button>`).join('')}</div>`;
    const nm = G ? state.guide.name : (a.name || '');
    $('#crOpts').innerHTML = `
      ${G ? `<div class="fld"><span>${tt('Modèles')}</span><div class="cr-pre">${GPRE.map((x, i) => `<button data-pre="${i}" class="${state.guide.name === x[0] ? 'on' : ''}">${AVATAR.svg(x[1], { portrait: true })}${x[0]}</button>`).join('')}</div></div>` : ''}
      <label class="fld" for="crName">${G ? tt('Nom du guide') : tt('Prénom ou pseudo')}<input id="crName" maxlength="16" value="${nm.replace(/"/g, '&quot;')}" placeholder="${G ? 'Baba' : tt('Votre nom de voyageur')}" autocomplete="off"></label>
      <div class="cr-tabs">${Object.keys(SECS).map(k => `<button data-sec="${k}" class="${crSec === k ? 'on' : ''}">${tt({ corps: 'Corps', visage: 'Visage', cheveux: 'Cheveux', tenue: 'Tenue' }[k])}</button>`).join('')}</div>
      ${SECS[crSec].map(([k, lab, t]) => `<div class="fld"><span>${tt(lab)}</span>${t === 'sw' ? sw(k, O[k]) : ch(k, O[k], O[k + 'Label'])}</div>`).join('')}
      ${G ? '' : `<label class="fld" for="crOrig">${tt("Ton pays d'origine (point de départ)")}<select id="crOrig"><option value="">${tt('Choisir…')}</option>${COUNTRIES.map(c => `<option value="${c}"${a.origin === c ? ' selected' : ''}>${tt(c)}</option>`).join('')}</select></label>`}`;
    $('#crPrev').innerHTML = AVATAR.svg(a);
    $('#crName').addEventListener('input', e => { if (G) state.guide.name = e.target.value.trim() || 'Baba'; else a.name = e.target.value.trim(); });
    if (!G) $('#crOrig').addEventListener('change', e => { a.origin = e.target.value; });
  }
  function openCreator(mode) { crMode = mode; crSec = 'corps'; renderCreator(); $('#crGo').textContent = tt('Enregistrer'); $('#creator').hidden = false; }
  $('#crOpts').addEventListener('click', e => {
    const sec = e.target.closest('[data-sec]'); if (sec) { crSec = sec.dataset.sec; renderCreator(); return; }
    const pre = e.target.closest('[data-pre]'); if (pre) { const x = GPRE[+pre.dataset.pre]; state.guide.name = x[0]; state.guide.cfg = Object.assign({}, x[1]); renderCreator(); return; }
    const b = e.target.closest('[data-k]'); if (!b) return; crT()[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'hairColor') crT().beardColor = b.dataset.v; renderCreator();
  });
  $('#crRand').addEventListener('click', () => { const pick = l => l[Math.floor(Math.random() * l.length)], a = crT(); for (const k of ['skin', 'build', 'face', 'eyes', 'eyeColor', 'brows', 'nose', 'lips', 'hair', 'hairColor', 'outfit', 'color', 'hat', 'acc']) a[k] = pick(O[k]); a.beardColor = a.hairColor; a.beardStyle = Math.random() < .3 ? pick(O.beardStyle) : 'aucune'; a.glasses = Math.random() < .2 ? pick(['rondes', 'carrees']) : 'aucunes'; if (a.hat !== 'aucun' && Math.random() < .5) a.hat = 'aucun'; renderCreator(); });
  $('#crGo').addEventListener('click', () => { if (crMode === 'guide') { save(); refreshGuide(); $('#creator').hidden = true; crMode = 'me'; guideSay('custom', tt('Me voilà ! Je suis {g}. Je viendrai quand il y aura quelque chose à expliquer.', { g: state.guide.name }), true); return; }
    const first = !state.hasAvatar; state.avatar.name = ($('#crName').value.trim()); state.hasAvatar = true; if (first || state.found.size === 0) applyOrigin(); save(); refreshAvatar(); $('#creator').hidden = true; startAudio(); cardKey = ''; if (first) setTimeout(offerRules, 700); });
  $('#bAv').addEventListener('click', () => openCreator('me'));

  // ───────────────────────── passeport, sources, boutons
  function openPassport() {
    $('#passSub').innerHTML = `${AVATAR.svg(state.avatar, { size: 50, portrait: true })}<span><b>${state.avatar.name || tt('Voyageur')}</b> — ${rankOf(state.found.size)}<br>${tt('{n} tampons sur {t} · {km} km en avion · {v} visas · niveau {l} ({xp} XP) · {g}/12 tampons dorés', { n: state.found.size, t: GENRES.length, km: fmt(state.km), v: state.visas.size, l: lvlOf(state.xp), xp: fmt(state.xp), g: state.treasure.size })}</span>`;
    checkBadges(true);
    $('#stamps').innerHTML = `<h3 style="--c:#ff6b35">${tt('Visas')} <small>${state.visas.size}/${REGIONS.length}</small></h3><div class="visas">${REGIONS.map(r => `<button class="visa${state.visas.has(r.id) ? ' got' : ''}" style="--c:${r.color}" data-vexam="${r.id}"><b>${state.visas.has(r.id) ? tt('VISA') : '—'}</b><small>${r.name}</small></button>`).join('')}</div><h3 style="--c:#7c3aed">${tt('Badges')} <small>${state.badges.size}/${BADGES.length}</small></h3><div class="badges">${BADGES.map(b => `<div class="badge${state.badges.has(b[0]) ? ' got' : ''}"><b>${b[1]}</b><small>${b[2]}</small></div>`).join('')}</div><h3 style="--c:#1f6fff">${tt('Carnet de voyage')} <small>${ttp('{n} boucle', '{n} boucles', state.carnet.length)}</small></h3><div id="carnet"></div>` + REGIONS.map(r => `<h3 style="--c:${r.color}">${r.name} <small>${r.genres.filter(g => state.found.has(g.id)).length}/${r.genres.length}</small></h3><div class="stamps"><div class="stamp gold${state.treasure.has(r.id) ? ' got' : ''}" style="--rot:-1deg"><b>${state.treasure.has(r.id) ? '★ ' + tt('Tampon doré') : '☆ ' + tt('Tampon doré')}</b><small>${QUEST[r.id][2]}</small><small>${state.treasure.has(r.id) ? tt('fragments réunis') : tt('{n}/3 fragments', { n: fragCount(r.id) })}</small></div>${r.genres.map((g, i) => {
      const f = state.found.has(g.id);
      return `<button class="stamp${f ? ' got' : ''}" data-spot="${r.id}|${g.place}" style="--c:${g.color};--rot:${((i * 37) % 5 - 2) * .6}deg"><b>${f ? g.name : '?'}</b><small>${g.place}</small><small>${f ? g.country : tt('à découvrir')}</small></button>`;
    }).join('')}</div>`).join('');
    renderCarnet(); $('#passport').hidden = false;
  }
  $('#bPass').addEventListener('click', openPassport);
  $('#stamps').addEventListener('click', e => {
    const ve = e.target.closest('[data-vexam]'); if (ve) { const rid = ve.dataset.vexam; $('#passport').hidden = true; selectRegion(rid); toast(tt('Le visa de « {r} » s\'obtient en réussissant le test de chaque lieu de la région.', { r: regById[rid].name })); return; }
    const cp = e.target.closest('[data-cplay]'); if (cp) { const i = +cp.dataset.cplay; if (looper.saved && looper.play && looper.idx === i) { loopClear(); renderCarnet(); } else carnetPlay(i); return; }
    const cd = e.target.closest('[data-cdel]'); if (cd) { state.carnet.splice(+cd.dataset.cdel, 1); if (looper.saved) loopClear(); save(); renderCarnet(); return; }
    const b = e.target.closest('[data-spot]'); if (!b) return; $('#passport').hidden = true; const [rid, name] = b.dataset.spot.split('|'), p = regById[rid].places.find(q => q.name === name); if (rid === state.at && state.mode === 'region') walkTo(p.lat, p.lon); else boardTo(rid, p); });
  $('#bCred').addEventListener('click', () => $('#credits').hidden = false);
  $('#bCred2').addEventListener('click', () => { $('#passport').hidden = true; $('#credits').hidden = false; });
  let muted = false; $('.vol').addEventListener('click', e => { if (getComputedStyle($('#vol')).display !== 'none') return; e.preventDefault(); muted = !muted; $('.vol').classList.toggle('muted', muted); if (engine) engine.master.gain.setTargetAtTime(muted ? 0 : state.volume, engine.ctx.currentTime, .05); });
  document.querySelectorAll('.drawer').forEach(d => d.addEventListener('click', e => { if ((e.target === d && d.id !== 'creator') || e.target.closest('[data-close]')) d.hidden = true; }));
  $('#bMode').addEventListener('click', () => { if (state.flight) return; if (state.mode === 'region') setMode('globe'); else { if (state.quiz) stopQuiz(); startAudio(); enterRegion(); } });
  $('#bRand').addEventListener('click', () => { if (state.flight) return; const pool = REGIONS.filter(r => r.id !== state.at), todo = pool.filter(r => r.genres.some(g => !state.found.has(g.id))), l = todo.length ? todo : pool; boardTo(l[Math.floor(Math.random() * l.length)].id); });

  // ───────────────────────── blind test : 100 points par bonne réponse, séries, chronomètre de 15 s, trois niveaux
  const QMODES = {
    easy: [tt('Découverte'), tt('La caméra se place au-dessus du bon continent, les noms des régions sont affichés, trois essais.'), 3],
    normal: [tt('Voyageur'), tt("Globe libre, le nom d'une région n'apparaît qu'au survol de la souris, deux essais."), 2],
    expert: [tt('Ethnomusicologue'), tt("Aucun nom ni cadre, un seul essai, et un indice écrit après 8 secondes d'écoute."), 1]
  };
  const QT = 15000, QROUNDS = 6;
  function startQuiz() {
    if (state.flight) return; startAudio(); setMode('globe'); loopClear();
    state.quiz = { picking: true, done: true }; document.body.classList.add('quiz'); $('#quizbar').hidden = false; $('#bQuiz').classList.add('active');
    $('#qTitle').textContent = tt('Blind test'); $('#qSub').textContent = tt('Choisissez un niveau de difficulté.'); $('#qStats').textContent = ''; $('#qTime').style.width = '0%'; setZone('#ec4899');
    const rec = ['easy', 'normal', 'expert'].filter(k => state.best[k]).map(k => `${QMODES[k][0]} ${fmt(state.best[k])}`).join(' · ');
    card.innerHTML = `<div><div class="eyebrow">${tt('Blind test')}</div><h2>${tt('Quel niveau ?')}</h2></div><div class="near">${Object.keys(QMODES).map(k =>
      `<button data-qmode="${k}"><span class="arrow">${k === 'easy' ? '①' : k === 'normal' ? '②' : '③'}</span><span><b>${QMODES[k][0]}</b><small>${QMODES[k][1]}</small></span></button>`).join('')}</div>
      <p class="note">${tt("{n} musiques, 15 secondes chacune. Une bonne réponse vaut 100 points, ×1,5 à partir de trois d'affilée et ×2 à partir de cinq, plus 10 points par seconde restante.", { n: QROUNDS })}${rec ? ' ' + tt('Vos records : {r}.', { r: rec }) : ''}</p>`;
    cardKey = 'quiz';
  }
  function beginQuiz(mode) {
    state.quiz = { mode, order: GENRES.slice().sort(() => Math.random() - .5).slice(0, QROUNDS), i: -1, score: 0, combo: 0, maxc: 0 };
    canvas.classList.add('aim'); for (const id in markers) markers[id].grp.visible = mode !== 'expert'; state.dist = 3.2; state.hoverReg = null; nextQuiz();
  }
  const qStats = () => { const q = state.quiz; $('#qStats').textContent = tt('Score {s} · série de {c}', { s: fmt(q.score), c: q.combo }) + (q.combo >= 5 ? ' (×2)' : q.combo >= 3 ? ' (×1,5)' : '') + (q.waiting ? ' · ' + ttp('{n} essai', '{n} essais', q.tries) : ''); };
  function nextQuiz() {
    const q = state.quiz; q.i++; pin.visible = false; state.pinLL = null;
    if (q.i >= q.order.length) {
      q.done = true; q.waiting = false; const s = q.score;
      if (s > (state.best[q.mode] || 0)) state.best[q.mode] = s; save(); checkBadges();
      $('#qTitle').textContent = tt('Score final : {s} points — niveau {m}', { s: fmt(s), m: QMODES[q.mode][0] });
      $('#qSub').textContent = s >= 900 ? tt('Oreille de globe-trotter.') : s >= 400 ? tt('Belle oreille. Encore quelques voyages et ce sera parfait.') : tt('Le monde est grand : repartez explorer, puis retentez.');
      $('#qStats').textContent = ''; $('#qTime').style.width = '0%'; $('#qStop').textContent = tt('Fermer');
      card.innerHTML = `<div><div class="eyebrow">${tt('Blind test terminé')}</div><h2>${tt('{s} points', { s: fmt(s) })}</h2></div><p class="blurb">${tt("Meilleure série : {c} bonnes réponses d'affilée. Record en niveau {m} : {r} points.", { c: q.maxc, m: QMODES[q.mode][0], r: fmt(state.best[q.mode]) })}</p><button class="go" data-act="quiz">${tt('Rejouer')}</button>`;
      return;
    }
    const g = q.g = q.order[q.i]; q.waiting = true; q.t0 = performance.now(); q.tries = QMODES[q.mode][2]; q.hint = false;
    $('#qTitle').textContent = tt("Blind test {i}/{n} — d'où vient cette musique ?", { i: q.i + 1, n: QROUNDS });
    $('#qSub').textContent = q.mode === 'easy' ? tt('Cliquez dans le cadre de la bonne région.') : q.mode === 'normal' ? tt('Survolez les cadres pour lire leur nom, puis cliquez dans la bonne région.') : tt('Cliquez à moins de 1 200 km du lieu. Un indice arrive dans 8 secondes.');
    if (q.mode === 'easy') { const r = regById[g.region]; flyCam(r.clat, r.clon, 3.1); fv.z = 1.9; fv.cx = r.fc[0]; fv.cy = r.fc[1]; } else fv.z = 1;
    qStats(); setZone('#ec4899');
    card.innerHTML = `<div><div class="eyebrow">${tt('Blind test')} · ${QMODES[q.mode][0]}</div><h2>${tt('Écoutez bien…')}</h2></div><p class="blurb">${tt('Quels instruments reconnaissez-vous ? Le rythme vous rappelle-t-il un endroit ? Répondez vite : la barre du haut est votre chronomètre de 15 secondes.')}</p><p class="note">${tt("Bonne réponse : 100 points (×1,5 dès trois d'affilée, ×2 dès cinq) + 10 points par seconde restante.")}</p>`;
    cardKey = 'quiz';
  }
  function answerQuiz(ll) {
    const q = state.quiz, g = q.g; if (!q.waiting) return; const reg = regById[g.region];
    const good = !!ll && (q.mode === 'expert' ? angDist(ll[0], ll[1], g.lat, g.lon) * 111.2 < 1200 : inBox(reg, ll[0], ll[1]));
    if (ll && !good && --q.tries > 0) { sfx('miss'); $('#qSub').textContent = ttp('Raté. Encore {n} essai.', 'Raté. Encore {n} essais.', q.tries); qStats(); return; }
    q.waiting = false; const secs = good ? Math.max(0, Math.ceil((QT - (performance.now() - q.t0)) / 1000)) : 0;
    q.combo = good ? q.combo + 1 : 0; q.maxc = Math.max(q.maxc, q.combo); state.maxCombo = Math.max(state.maxCombo, q.combo);
    const mult = q.combo >= 5 ? 2 : q.combo >= 3 ? 1.5 : 1, pts = good ? Math.round(100 * mult) + 10 * secs : 0; q.score += pts;
    const v = vec(g.lat, g.lon); pin.position.copy(v).multiplyScalar(1.006); pin.lookAt(v.clone().multiplyScalar(2)); pin.visible = true; state.pinLL = [g.lat, g.lon];
    $('#qTitle').textContent = `${g.name} — ${g.place}, ${g.country}`;
    $('#qSub').textContent = good ? tt('Bonne réponse : +{p} points ({b} + {r} de rapidité).', { p: pts, b: Math.round(100 * mult), r: 10 * secs }) : (ll ? tt('Raté.') : tt('Temps écoulé.')) + ' ' + tt("C'était dans la région « {r} ».", { r: reg.name });
    q.tries = 0; qStats(); sfx(good ? 'stamp' : 'miss'); $('#qTime').style.width = '0%';
    flyCam(g.lat, g.lon, 2.4); setTimeout(() => { if (state.quiz === q) nextQuiz(); }, 4800);
  }
  function quizFrame(now) {
    const q = state.quiz; if (!q || !q.waiting) return; const el = now - q.t0;
    $('#qTime').style.width = (100 * clamp(1 - el / QT, 0, 1)).toFixed(1) + '%';
    if (q.mode === 'expert' && !q.hint && el > 8000) { q.hint = true; $('#qSub').textContent = tt('Indice : on entend surtout {x}.', { x: q.g.tracks.slice(0, 2).map(t => t.label).join(' + ') }); }
    if (el >= QT) answerQuiz(null);
  }
  function stopQuiz() {
    state.quiz = null; document.body.classList.remove('quiz'); $('#quizbar').hidden = true; $('#bQuiz').classList.remove('active'); $('#qStop').textContent = tt('Quitter le blind test');
    canvas.classList.remove('aim'); cardKey = ''; pin.visible = false; state.pinLL = null; fv.z = 1; for (const id in markers) markers[id].grp.visible = true;
  }
  $('#bQuiz').addEventListener('click', () => state.quiz ? stopQuiz() : startQuiz());
  $('#qStop').addEventListener('click', stopQuiz);
  canvas.addEventListener('pointermove', e => {   // niveau Voyageur : le nom d'une région n'apparaît qu'au survol
    if (!state.quiz || state.quiz.mode !== 'normal' || ptrs.size) return; const ll = pick(e.clientX, e.clientY), r = ll && REGIONS.find(x => inBox(x, ll[0], ll[1])); state.hoverReg = r ? r.id : null;
  });

  // ───────────────────────── v3 : bruitages, musiciens, quêtes, looper, carnet, badges, visualiseur
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const SFX_PACKS = ['wood', 'cajon', 'frame', 'ocean'];
  function playSample(inst, key, vel, pan, when, rate) {
    if (!engine) return; const p = engine.packs[inst]; if (!p || !p.ready) return;
    const ctx = engine.ctx, t = when || ctx.currentTime + .01; let dest = engine.bus;
    if (pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; pn.connect(engine.bus); dest = pn; }
    if (p.bufs[key]) { const s = ctx.createBufferSource(); s.buffer = p.bufs[key]; s.playbackRate.value = rate || 1; const g = ctx.createGain(); g.gain.value = vel; s.connect(g); g.connect(dest); s.start(t); }
    else engine.note(inst, noteToMidi(key), t, 1.2, vel * .7, dest, .25, false);
  }
  // bruitages : uniquement de vrais enregistrements (wood-block, cajón, main sur un tambour)
  let stepN = 0;
  function sfx(kind) {
    if (kind === 'stamp') { playSample('cajon', '2f', .75, 0, 0, .7); playSample('wood', 'a', .6, 0, 0, .8); }
    if (kind === 'step') { stepN ^= 1; playSample('frame', 'hand', .13, stepN ? .2 : -.2, 0, stepN ? 1.3 : 1.1); }
    if (kind === 'miss') playSample('frame', 'mute', .5, 0, 0, .7);
  }

  // quête : un instrument perdu par région, qu'on retrouve à l'oreille
  const QUEST = {
    maghreb: ['darbuka', '1h', tt('la darbouka du maâlem')], ouest: ['balafon', tt('C5'), tt('le balafon du griot')], centre: ['kalimba', tt('B4'), tt('la kalimba du berger')], austral: ['mbira', tt('B4'), tt('la mbira des ancêtres')],
    orient: ['frame', 'open', tt('le daf du derviche')], europe: ['harp', tt('D4'), tt('la harpe du barde')], inde: ['tabla', 'na', tt('le tabla du maître')], asie: ['gong', 'small', tt('le gong du temple')],
    oceanie: ['didg', 'bark', tt('le yidaki sacré')], amnord: ['harmonica', tt('G4'), tt("l'harmonica du bluesman")], caraibes: ['claves', 'a', tt('les claves du sonero')], amsud: ['agogo', 'hi', tt("l'agogô du carnaval")]
  };
  // instrument de percussion ajouté dans la « variante dorée » d'une région terminée
  const BONUS = { maghreb: ['darbuka', '4h'], ouest: ['cowbell', 'mute'], centre: ['shaker', 'slap'], austral: ['claps', 'g1'], orient: ['frame', 'hi'], europe: ['tamb', 'hit'],
    inde: ['tabla', 'tun1'], asie: ['wood', 'a'], oceanie: ['claves', 'a'], amnord: ['claps', 's1'], caraibes: ['claves', 'b'], amsud: ['agogo', 'hi'] };
  Player.bonus = g => BONUS[g.region];
  function questOf(r) {
    if (r.quest) return r.quest; const rnd = rng(hash('q' + r.id)), fr = [];
    for (let n = 0; n < 3; n++) {
      let la = r.clat, lo = r.clon;
      for (let k = 0; k < 600; k++) {
        lo = r.box[0] + (r.box[2] - r.box[0]) * (.06 + .88 * rnd()); la = r.box[1] + (r.box[3] - r.box[1]) * (.06 + .88 * rnd());
        if (countryAt(la, lo) && r.places.every(p => angDist(la, lo, p.lat, p.lon) > p.radius * 1.5) && fr.every(x => angDist(la, lo, x.lat, x.lon) > r.vw * .28)) break;
      }
      fr.push({ lat: la, lon: lo });
    }
    const q = QUEST[r.id]; return r.quest = { fr, inst: q[0], key: q[1], label: q[2], next: 0, d: 99, near: 0 };
  }
  const fragCount = id => { const m = state.frags[id] || 0; return (m & 1) + (m >> 1 & 1) + (m >> 2 & 1); };
  const questBand = (r, q) => state.treasure.has(r.id) ? 9 : q.d < r.vw * .07 ? 0 : q.d < r.vw * .16 ? 1 : q.d < r.vw * .32 ? 2 : q.d < r.vw * .55 ? 3 : 4;
  const QHINT = [tt('Vous brûlez ! Il est tout près.'), tt('Très chaud : le son est fort.'), tt('Chaud : suivez le son, à gauche ou à droite.'), tt("Tiède : on l'entend faiblement au loin."), tt("Froid : aucun son pour l'instant. Explorez ailleurs.")];
  function questTick(r, now) {
    const q = questOf(r), av = state.av; if (state.treasure.has(r.id)) return;
    const mask = state.frags[r.id] || 0; let d = 1e9, near = -1;
    q.fr.forEach((x, i) => { if (mask >> i & 1) return; const dd = angDist(av.lat, av.lon, x.lat, x.lon); if (dd < d) { d = dd; near = i; } });
    q.d = d; q.near = near; if (near < 0) return; const hear = r.vw * .55, x = q.fr[near];
    if (d < r.vw * .028) {
      state.frags[r.id] = mask | (1 << near); sfx('stamp'); cardKey = ''; q.d = 99;
      if (fragCount(r.id) >= 3) { state.treasure.add(r.id); toast(tt('Les trois fragments sont réunis : <b>{x}</b> rejoue ! Tampon doré, et version de fête débloquée dans toute la région.', { x: q.label }), 6500); setTimeout(checkBadges, 3000); }
      else toast(tt('Fragment de rythme {n}/3 retrouvé. Les autres sont ailleurs dans la région.', { n: fragCount(r.id) }), 4200);
      save();
    } else if (engine && d < hear && now > q.next) { q.next = now + 650 + 1100 * d / hear; playSample(q.inst, q.key, Math.pow(1 - d / hear, 1.6) * .75 + .03, clamp((x.lon - av.lon) * r.cosL / (hear * .45), -1, 1)); }
  }

  // cache des régions : 6 au maximum, la plus ancienne sort (Map = ordre d'insertion)
  const lru = new Map();
  const regInsts = r => { const s = new Set([QUEST[r.id][0], BONUS[r.id][0]]); r.genres.forEach(g => genreInsts(g).forEach(i => s.add(i))); return s; };
  function cacheRegion(id, quiet) {
    if (!engine) return; lru.delete(id); lru.set(id, regInsts(regById[id]));
    while (lru.size > 6) lru.delete(lru.keys().next().value);
    const keep = new Set(SFX_PACKS); lru.forEach(s => s.forEach(i => keep.add(i))); if (looper.gid) genreInsts(byId[looper.gid]).forEach(i => keep.add(i));
    engine.evict(keep); lru.get(id).forEach(i => engine.load(i).catch(quiet ? () => { } : loadFail));
  }
  // préchargement prédictif : les deux régions les plus proches (distance orthodromique entre aéroports)
  function preloadNear(id) {
    const r = regById[id];
    REGIONS.filter(x => x !== r).map(x => [angDist(r.lat, r.lon, x.lat, x.lon), x]).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(p => { if (!lru.has(p[1].id)) cacheRegion(p[1].id, true); });
    if (lru.has(id)) { const s = lru.get(id); lru.delete(id); lru.set(id, s); }
  }

  // looper : on enregistre ses frappes sur les pads, elles tournent en boucle calées sur la musique
  const looper = { gid: null, ev: [], rec: false, armed: false, play: false, saved: false, kept: false, long: false, len: 0, q: 0, origin: 0, cursor: 0 };
  function padFire(g, i, t, vel) {
    const j = g.jam[i]; if (!j) return; const pack = engine.packs[j[0]]; if (!pack || !pack.ready) return;
    if (j[2]) engine.hit(pack.bufs[j[1]], t, .9 * vel, engine.bus); else engine.note(j[0], noteToMidi(j[1]), t, .9, .55 * vel, engine.bus, .25, false);
  }
  const loopBeats = g => Math.max(1, Math.round(8 * g.div / g.bar)) * (looper.long ? 2 : 1);   // nombre de mesures : environ 8 temps, ou 16
  function loopArm() {
    const g = state.current; if (!g || !engine || !engine.ready(g)) return; const pl = engine.player(g); if (!pl.playing) return;
    if (looper.armed || looper.rec) { loopClear(); return; }
    const bar = g.bar * pl.stepDur, now = engine.ctx.currentTime, start = pl.origin + Math.ceil((now + .12 - pl.origin) / bar) * bar;   // prochain temps fort
    Object.assign(looper, { gid: g.id, ev: [], saved: false, kept: false, q: pl.stepDur, len: loopBeats(g) * bar, origin: start, cursor: now, armed: true, rec: false, play: true }); cardKey = '';
  }
  function loopPhase(now) {
    if (looper.armed && now >= looper.origin - .1) { looper.armed = false; looper.rec = true; cardKey = ''; }
    else if (looper.rec && now >= looper.origin + looper.len - .05) { looper.rec = false; cardKey = ''; if (!looper.ev.length) { toast(tt('Aucune frappe enregistrée. Appuyez sur REC puis jouez sur les pads.')); loopClear(); } }
  }
  function loopClear() { Object.assign(looper, { gid: null, ev: [], rec: false, armed: false, play: false, saved: false, kept: false }); cardKey = ''; }
  function loopTick(until) {
    if (!looper.play || !looper.ev.length) { looper.cursor = until; return; }
    const g = byId[looper.gid], c = Math.max(looper.cursor, engine.ctx.currentTime), k0 = Math.floor((c - looper.origin) / looper.len);
    for (let k = k0; k <= k0 + 1; k++) for (const e of looper.ev) { const t = looper.origin + k * looper.len + e[0]; if (t >= c && t < until && t >= (e[2] || 0)) padFire(g, e[1], t, .85); }
    looper.cursor = until;
  }
  function loopSave() {
    if (!looper.ev.length || looper.saved || looper.kept) return; const g = byId[looper.gid]; looper.kept = true; looper.rec = false;
    state.carnet.unshift({ gid: g.id, len: +looper.len.toFixed(4), q: looper.q, ev: looper.ev.map(e => [+e[0].toFixed(4), e[1]]), name: `${g.name} — ${new Date().toLocaleDateString(I18.locale, { day: 'numeric', month: 'short' })}` });
    state.carnet = state.carnet.slice(0, 12); save(); toast(tt('Boucle gardée dans votre <b>carnet de voyage</b> (dans le passeport).')); checkBadges();
  }
  function carnetPlay(i) {
    const it = state.carnet[i]; if (!it) return; startAudio(); const g = byId[it.gid];
    engine.ensure(g).then(() => { const t = engine.ctx.currentTime; Object.assign(looper, { gid: g.id, ev: it.ev.map(e => [e[0], e[1], 0]), len: it.len, q: it.q, origin: t + .1, cursor: t, play: true, rec: false, saved: true, idx: i }); renderCarnet(); }).catch(loadFail);
  }

  // badges
  const FAM = {
    cordes: ['nylon', 'steel', 'egtr', 'violin', 'cello', 'cbass', 'harp', 'harpsichord', 'dantranh'],
    vents: ['flute', 'clarinet', 'sax', 'trumpet', 'trombone', 'tuba', 'harmonica', 'ocarina', 'didg'],
    lames: ['balafon', 'marimba', 'vibes', 'kalimba', 'mbira', 'piano', 'organ', 'harmonium']
  };
  const famCount = f => GENRES.filter(g => state.found.has(g.id) && g.tracks.some(t => FAM[f].includes(t.inst))).length;
  const regCount = id => regById[id].genres.filter(g => state.found.has(g.id)).length;
  const sumReg = ids => ids.reduce((s, r) => s + regCount(r), 0);
  const BADGES = [
    ['premier', tt('Premiers pas'), tt('Découvrir une première musique'), () => state.found.size >= 1],
    ['afrique', tt('Maître des percussions africaines'), tt("Découvrir douze musiques d'Afrique"), () => sumReg(['maghreb', 'ouest', 'centre', 'austral']) >= 12],
    ['soie', tt('Explorateur de la route de la soie'), tt("Deux musiques au Moyen-Orient, deux en Asie du Sud et deux en Asie de l'Est"), () => ['orient', 'inde', 'asie'].every(r => regCount(r) >= 2)],
    ['ameriques', tt('Du Mississippi à la Patagonie'), tt('Découvrir douze musiques des Amériques'), () => sumReg(['amnord', 'caraibes', 'amsud']) >= 12],
    ['europe', tt("Grand tour d'Europe"), tt("Découvrir toutes les musiques d'Europe"), () => regCount('europe') === regById.europe.genres.length],
    ['cordes', tt('Cordes sensibles'), tt('Quinze musiques avec des instruments à cordes'), () => famCount('cordes') >= 15],
    ['vents', tt('Souffle du monde'), tt('Douze musiques avec des instruments à vent'), () => famCount('vents') >= 12],
    ['lames', tt('Lames et claviers'), tt('Huit musiques avec balafon, mbira, marimba, piano…'), () => famCount('lames') >= 8],
    ['tour', tt('Tour du monde'), tt('Au moins une musique dans chacune des douze régions'), () => REGIONS.every(r => regCount(r.id) >= 1)],
    ['km', tt('Grand voyageur'), tt('40 000 km en avion : un tour de la Terre'), () => state.km >= 40000],
    ['tresor', tt('Chasseur de trésors'), tt('Obtenir six tampons dorés'), () => state.treasure.size >= 6],
    ['tresors', tt('Archéologue sonore'), tt('Obtenir les douze tampons dorés'), () => state.treasure.size >= 12],
    ['oreille', tt("Oreille d'or"), tt('Marquer 600 points au blind test en niveau Ethnomusicologue'), () => (state.best.expert || 0) >= 600],
    ['serie', tt('Série de 4'), tt('Enchaîner quatre bonnes réponses au blind test'), () => state.maxCombo >= 4],
    ['compo', tt('Compositeur'), tt('Garder trois boucles dans le carnet de voyage'), () => state.carnet.length >= 3],
    ['visa1', tt('Premier visa'), tt("Réussir l'examen d'une région"), () => state.visas.size >= 1],
    ['visas', tt('Diplomate'), tt('Obtenir six visas'), () => state.visas.size >= 6],
    ['eleve', tt('Bon élève'), tt("Valider les 8 leçons de l'Académie"), () => state.ac && state.ac.lessons.length >= 8],
    ['assidu', tt('Assidu'), tt("S'entraîner trois jours de suite"), () => state.ac && state.ac.days.length >= 3],
    ['bavard', tt('Bavard'), tt('Donner son avis à dix habitants'), () => Object.keys(state.likes).length >= 10]
  ];
  function checkBadges(silent) {
    const got = []; for (const b of BADGES) if (!state.badges.has(b[0]) && b[3]()) { state.badges.add(b[0]); got.push(b[1]); }
    if (got.length) { save(); if (silent !== true) { toast(tt('Badge débloqué : <b>{b}</b>', { b: got.join(SEP) }), 5200); sfx('stamp'); } }
  }
  function renderCarnet() {
    const el = $('#carnet'); if (!el) return;
    el.innerHTML = state.carnet.length ? state.carnet.map((it, i) => { const on = looper.saved && looper.play && looper.idx === i; return `<div class="crow${on ? ' on' : ''}"><span><b>${it.name}</b><small>${ttp('{n} frappe · boucle de {s} s', '{n} frappes · boucle de {s} s', it.ev.length, { s: it.len.toLocaleString(I18.locale, { maximumFractionDigits: 1 }) })}</small></span><button data-cplay="${i}">${on ? tt('Arrêter') : tt('Écouter')}</button><button data-cdel="${i}">${tt('Supprimer')}</button></div>`; }).join('')
      : `<p class="note">${tt('Aucune boucle pour le moment. Dans une zone musicale, appuyez sur REC, jouez sur les pads, puis « Garder dans le carnet ».')}</p>`;
  }

  // visualiseur : spectre réel du son joué + pulsation des basses
  const viz = $('#viz'), vctx = viz.getContext('2d'); let fbuf = null, bass = 0, zoneCol = '#ff6b35', lastBeat = -1;
  const VCOL = ['#ff6b35', '#ec4899', '#7c3aed', '#1f6fff', '#0fae86', '#e0a100'];
  function vizTick() {
    const w = viz.clientWidth, h = 38; if (viz.width !== Math.round(w * DPR)) { viz.width = Math.round(w * DPR); viz.height = h * DPR; }
    vctx.setTransform(DPR, 0, 0, DPR, 0, 0); vctx.clearRect(0, 0, w, h);
    const n = 32, bw = w / n; let b = 0;
    if (engine) { const an = engine.an; if (!fbuf) fbuf = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(fbuf); b = (fbuf[0] + .5 * fbuf[1]) / (1.5 * 255); b = Math.max(0, b - .35) / .65; }
    bass += (b - bass) * .4;
    for (let i = 0; i < n; i++) {
      const v = fbuf ? fbuf[Math.min(63, Math.floor(Math.pow(i / n, 1.5) * 58))] / 255 : 0, bh = Math.max(3, v * v * h);
      vctx.fillStyle = VCOL[Math.floor(i / n * VCOL.length)]; vctx.globalAlpha = .35 + .65 * v; vctx.beginPath(); vctx.roundRect(i * bw + 1.5, h - bh, bw - 3, bh, 2); vctx.fill();
    }
    const q = Math.round(bass * 20); if (q !== lastBeat) { lastBeat = q; document.documentElement.style.setProperty('--beat', (q / 20).toFixed(2)); }
  }

  // ───────────────────────── v5 : sonorités, fiches d'instruments, habitants, guide, carte Equal Earth

  // --- sonorités : plusieurs façons d'écouter un même genre
  const hasPerc = g => g.tracks.some(t => t.pat), hasMel = g => g.tracks.some(t => !t.pat);
  function presetsOf(g) {
    const l = [['tout', tt('Ensemble complet')]];
    if (hasPerc(g) && hasMel(g)) l.push(['rythme', tt('Percussions seules')], ['melodie', tt('Mélodie et accords')]);
    l.push(['lent', tt('Tempo lent')], state.treasure.has(g.region) ? ['fete', '★ ' + tt('Version de fête')] : ['lock', '★ ' + tt('Version de fête : réunir les 3 fragments')]);
    return l;
  }
  const rateOf = pr => pr === 'lent' ? .8 : pr === 'fete' ? 1.12 : 1;
  function setSono(g, pr) {
    if (pr === 'lock') { toast(tt('Réunissez les trois fragments de rythme de la région pour débloquer la version de fête.')); return; }
    const old = state.sono[g.id] || 'tout'; state.sono[g.id] = pr; cardKey = '';
    const p = engine && engine.players[g.id]; if (p) { p.preset = pr; p.setRate(rateOf(pr)); }
    if (rateOf(old) !== rateOf(pr) && looper.gid === g.id) loopClear();
  }
  function trackLevel(p, c, i) {
    const pr = state.quiz ? 'tout' : (p.preset || 'tout');
    if (c.bonus) return pr === 'fete' ? 1 : 0;
    if (pr === 'rythme') return c.kind === 'perc' ? 1 : 0;
    if (pr === 'melodie') return c.kind === 'perc' ? 0 : 1;
    if (pr.startsWith('solo:')) return pr.slice(5).split('.').map(Number).includes(i) ? 1.25 : 0;
    return 1;
  }
  function spatialTick(now) {
    for (const id in engine.players) { const p = engine.players[id]; if (!p.playing) continue; p.tracks.forEach((c, i) => c.spat.gain.setTargetAtTime(trackLevel(p, c, i), now, .08)); }
  }

  // --- fiches d'instruments : nom, famille, photo (Wikipédia, quand la connexion le permet)
  const INST = {
    darbuka: ['Goblet drum', tt('percussion à peau')], frame: ['Frame drum', tt('percussion à peau')], tamb: ['Tambourine', tt('percussion')], claps: ['Clapping', tt('le corps comme instrument')], claves: ['Claves', tt('percussion en bois')],
    cowbell: ['Cowbell (instrument)', tt('percussion en métal')], guiro: ['Güiro', tt('percussion raclée')], shaker: ['Maraca', tt('percussion secouée')], cabasa: ['Cabasa', tt('percussion secouée')], agogo: ['Agogô', tt('cloche double')],
    cajon: ['Cajón', tt('percussion en bois')], bongo: ['Bongo drum', tt('percussion à peau')], conga: ['Conga', tt('percussion à peau')], bassdrum: ['Bass drum', tt('percussion à peau')], kit: ['Drum kit', tt('batterie')], tabla: ['Tabla', tt('percussion à peau')],
    didg: ['Didgeridoo', tt('instrument à vent')], dantranh: ['Đàn tranh', tt('cithare à cordes pincées')], kalimba: ['Kalimba', tt('lamellophone')], mbira: ['Mbira', tt('lamellophone')], balafon: ['Balafon', tt('xylophone à calebasses')], marimba: ['Marimba', tt('xylophone')],
    harmonica: ['Harmonica', tt('instrument à vent')], sax: ['Tenor saxophone', tt('instrument à vent')], harp: ['Celtic harp', tt('cordes pincées')], harpsichord: ['Harpsichord', tt('clavier à cordes pincées')], ocarina: ['Ocarina', tt('flûte globulaire')],
    nylon: ['Classical guitar', tt('cordes pincées')], steel: ['Steel-string acoustic guitar', tt('cordes pincées')], egtr: ['Electric guitar', tt('cordes pincées')], ebass: ['Bass guitar', tt('cordes pincées')], cbass: ['Double bass', tt('cordes frottées')],
    violin: ['Violin', tt('cordes frottées')], cello: ['Cello', tt('cordes frottées')], clarinet: ['Clarinet', tt('instrument à vent')], flute: ['Western concert flute', tt('instrument à vent')], trumpet: ['Trumpet', tt('cuivre')], trombone: ['Trombone', tt('cuivre')], tuba: ['Tuba', tt('cuivre')],
    piano: ['Piano', tt('clavier à cordes frappées')], harmonium: ['Pump organ', tt('clavier à soufflet')], organ: ['Hammond organ', tt('clavier')], gong: ['Gong', tt('percussion en métal')], vibes: ['Vibraphone', tt('clavier à lames de métal')],
    slit: ['Slit drum', tt('tambour de bois')], wood: ['Wood block', tt('percussion en bois')], fcym: ['Zill', tt('petites cymbales')], timp: ['Timpani', tt('percussion à peau')], bells: ['Tingsha', tt('clochettes')]
  };
  let photos = {}; try { photos = JSON.parse(localStorage.getItem('atlas-photos') || '{}'); } catch (e) { }
  const photoBusy = {};
  const phHTML = inst => photos[inst] && photos[inst].u ? `<img alt="" loading="lazy" src="${photos[inst].u}">` : `<em>${(INST[inst] ? INST[inst][0] : inst)[0]}</em>`;
  function wantPhoto(inst) {
    if (!INST[inst] || photos[inst] || photoBusy[inst]) return; photoBusy[inst] = true;
    fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(INST[inst][0])).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
      photos[inst] = { u: j.thumbnail ? j.thumbnail.source : '', p: j.content_urls && j.content_urls.desktop ? j.content_urls.desktop.page : '' };
      try { localStorage.setItem('atlas-photos', JSON.stringify(photos)); } catch (e) { }
      document.querySelectorAll(`.ph[data-inst="${inst}"]`).forEach(el => { el.innerHTML = phHTML(inst); });
    }).catch(() => { photos[inst] = { u: '', p: '', off: true }; });   // hors ligne ou page protégée : on garde la vignette dessinée
  }

  // --- habitants : un par lieu, habillé selon la région ; il demande ce qu'on pense de la musique d'ici
  const SK = AVATAR.OPT.skin;
  const LOOKS = {
    maghreb: { skin: [2, 3, 4], names: ['Youssef', 'Fatima', 'Hamid', 'Itto', 'Rachid'], looks: [{ outfit: 'djellaba', color: '#c9b38a', hat: 'chechia' }, { outfit: 'djellaba', color: '#7d5ba6', hair: 'foulard' }, { outfit: 'thobe', color: '#e8e2d0', hat: 'turban', hatColor: '#f4f1ea' }] },
    ouest: { skin: [5, 6, 7], names: ['Fatou', 'Moussa', 'Salif', 'Aminata', 'Koffi', 'Adjoua', 'Kwame', 'Chidi'], looks: [{ outfit: 'boubou', color: '#1f6fff', hat: 'kufi', hatColor: '#f7f3ea' }, { outfit: 'robe', color: '#ffb454', hair: 'foulard' }, { outfit: 'boubou', color: '#35c48a' }, { outfit: 'robe', color: '#ef5b5b', hair: 'tresses' }] },
    centre: { skin: [5, 6, 7], names: ['Manu', 'Jean-Pierre', 'Achieng', 'Baraka', 'Makeda', 'Zawadi'], looks: [{ outfit: 'boubou', color: '#ef5b5b' }, { outfit: 'robe', color: '#3fa7ff', hair: 'foulard' }, { outfit: 'kurta', color: '#f7f3ea', hat: 'kufi', hatColor: '#35c48a' }] },
    austral: { skin: [5, 6, 7], names: ['Tendai', 'Thandiwe', 'Amélia'], looks: [{ outfit: 'robe', color: '#f25fa3', hair: 'foulard' }, { outfit: 'tshirt', color: '#ffb454', hat: 'paille' }, { outfit: 'veste', color: '#35c48a' }] },
    orient: { skin: [1, 2, 3], names: ['Omar', 'Leïla', 'Mehmet', 'Shirin'], looks: [{ outfit: 'thobe', color: '#f4f1ea', hat: 'keffieh' }, { outfit: 'robe', color: '#b06cf5', hair: 'foulard' }, { outfit: 'veste', color: '#3fa7ff' }] },
    europe: { skin: [0, 1, 2], names: ['Carmen', 'João', 'Maeve', 'Élise', 'Sofia', 'Hans', 'Luigi', 'Milan', 'Nikos', 'Oksana'], looks: [{ outfit: 'veste', color: '#35c48a', hat: 'beret', hatColor: '#22262f' }, { outfit: 'robe', color: '#ef5b5b' }, { outfit: 'hoodie', color: '#3fa7ff' }, { outfit: 'veste', color: '#b06cf5' }] },
    inde: { skin: [3, 4, 5], names: ['Priya', 'Imran', 'Arjun', 'Lakshmi'], looks: [{ outfit: 'kurta', color: '#35c48a', hat: 'turban', hatColor: '#ef5b5b' }, { outfit: 'sari', color: '#b06cf5', hair: 'long' }, { outfit: 'kurta', color: '#ffb454' }, { outfit: 'sari', color: '#ef5b5b', hair: 'chignon' }] },
    asie: { skin: [0, 1, 2], names: ['Linh', 'Wei', 'Hiroshi', 'Ji-woo', 'Sari'], looks: [{ outfit: 'kimono', color: '#ef5b5b', hair: 'chignon', in: ['Japon'] }, { outfit: 'kurta', color: '#3fa7ff', hat: 'conique', in: ['Viêt Nam'] }, { outfit: 'kimono', color: '#f25fa3', hair: 'long', in: ['Corée du Sud'] }, { outfit: 'kurta', color: '#ef5b5b', in: ['Chine'] }, { outfit: 'robe', color: '#35c48a', in: ['Indonésie'] }] },
    oceanie: { skin: [2, 4, 5], names: ['Jarrah', 'Mele'], looks: [{ outfit: 'tshirt', color: '#ffb454', hat: 'paille' }, { outfit: 'robe', color: '#35c48a' }] },
    amnord: { skin: [0, 2, 4, 6], names: ['Otis', 'Ella', 'Ray', 'Dolly', 'Aaliyah', 'Marcus', 'Scott', 'Gloria'], looks: [{ outfit: 'veste', color: '#3fa7ff', hat: 'cowboy', in: ['__nashville'] }, { outfit: 'hoodie', color: '#ef5b5b' }, { outfit: 'robe', color: '#b06cf5' }, { outfit: 'veste', color: '#22262f', hat: 'paille' }] },
    caraibes: { skin: [2, 4, 6], names: ['Lupita', 'Rosa', 'Ixchel', 'Ernesto', 'Winston', 'Marisol', 'Camilo'], looks: [{ outfit: 'tshirt', color: '#f7f3ea', hat: 'sombrero', hatColor: '#c1272d', in: ['Mexique'] }, { outfit: 'tshirt', color: '#f7f3ea', hat: 'paille' }, { outfit: 'robe', color: '#ffb454' }, { outfit: 'robe', color: '#ef5b5b', hair: 'foulard' }] },
    amsud: { skin: [1, 3, 5], names: ['Lucía', 'Inti', 'Beatriz', 'Thiago', 'Mateo', 'Valentina'], looks: [{ outfit: 'poncho', color: '#ef5b5b', hat: 'chullo', hatColor: '#3fa7ff', in: ['Pérou'] }, { outfit: 'robe', color: '#35c48a' }, { outfit: 'maillot', color: '#ffb454' }, { outfit: 'veste', color: '#22262f', hat: 'paille' }] }
  };
  const HELLO = { 'Burkina Faso': 'Ne y windiga !', 'Maroc': 'Salam !', 'Algérie': 'Salam !', 'Sénégal': 'Nanga def ?', 'Mali': 'I ni cé !', "Côte d'Ivoire": 'Akwaba !', 'Ghana': 'Akwaaba !', 'RD Congo': 'Mbote !', 'Kenya': 'Jambo !', 'Tanzanie': 'Jambo !', 'Éthiopie': 'Selam !',
    'Afrique du Sud': 'Sawubona !', 'Zimbabwe': 'Mhoro !', 'Mozambique': 'Olá !', 'Égypte': 'Ahlan !', 'Liban': 'Marhaba !', 'Turquie': 'Merhaba !', 'Iran': 'Salâm !', 'Espagne': '¡Hola!', 'Portugal': 'Olá !', 'Irlande': 'Dia dhuit !',
    'Autriche': 'Grüß Gott !', 'Allemagne': 'Servus !', 'Italie': 'Ciao !', 'Serbie': 'Zdravo !', 'Grèce': 'Yassou !', 'Ukraine': 'Pryvit !', 'Inde': 'Namasté !', 'Pakistan': 'Salam !', 'Chine': 'Nǐ hǎo !', 'Japon': 'Konnichiwa !',
    'Corée du Sud': 'Annyeong !', 'Indonésie': 'Selamat datang !', 'Viêt Nam': 'Xin chào !', 'Australie': "G'day !", 'Fidji': 'Bula !', 'États-Unis': 'Hey !', 'Mexique': '¡Hola!', 'Guatemala': '¡Hola!', 'Cuba': '¡Hola!', 'Jamaïque': 'Wah gwaan !',
    'République dominicaine': '¡Hola!', 'Colombie': '¡Hola!', 'Venezuela': '¡Hola!', 'Pérou': '¡Hola!', 'Brésil': 'Oi !', 'Argentine': '¡Hola!', 'Uruguay': '¡Hola!' };
  function localOf(p) {
    if (p.local) return p.local;
    const r = p.region, L = LOOKS[r.id], rnd = rng(hash('loc' + p.name)), tag = p._name === 'Nashville' ? '__nashville' : p._country;
    let pool = L.looks.filter(k => k.in && k.in.includes(tag)); if (!pool.length) pool = L.looks.filter(k => !k.in); if (!pool.length) pool = L.looks;
    const look = pool[Math.floor(rnd() * pool.length)], hairs = ['court', 'degrade', 'afro', 'locks', 'long', 'ondule', 'tresses', 'chignon', 'queue', 'rase'], pk = l => l[Math.floor(rnd() * l.length)];
    const age = pk(['jeune', 'adulte', 'adulte', 'ancien']), fem = look.hair === 'foulard' || ['sari', 'robe'].includes(look.outfit), hair = look.hair || pk(hairs);
    const cfg = Object.assign({ skin: SK[Math.min(SK.length - 1, Math.round(L.skin[Math.floor(rnd() * L.skin.length)] * 1.28))], hair, hairColor: age === 'ancien' ? pk(['#a8a8a8', '#eeeeea']) : pk(['#151010', '#2e1c12', '#553620']), acc: 'aucun',
      build: pk(['mince', 'moyen', 'moyen', 'costaud']), age, face: pk(['ovale', 'rond', 'carre', 'long']), eyes: pk(['amande', 'ronds', 'fins']), nose: pk(['fin', 'moyen', 'large']), lips: pk(['fines', 'moyennes', 'pleines']), brows: pk(['fins', 'epais']),
      beardStyle: !fem && ['court', 'degrade', 'rase', 'afro', 'locks'].includes(hair) && rnd() < .45 ? pk(['courte', 'bouc', 'longue', 'moustache']) : 'aucune', glasses: rnd() < .12 ? pk(['rondes', 'carrees']) : 'aucunes' }, look);
    const a = rnd() * 6.283, d = p.radius * .56, img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(AVATAR.svg(cfg));
    return p.local = { p, cfg, img, name: tt(L.names[r.places.indexOf(p) % L.names.length]), hello: HELLO[p._country] || tt('Bonjour !'), lat: p.lat + Math.cos(a) * d, lon: p.lon + Math.sin(a) * d / r.cosL, cool: false };
  }
  const LIKE = [tt('Pas trop mon style'), tt('Elle me plaît'), tt("Je l'adore")];
  function openTalk(L) {
    const g = L.p.genres[state.scene[L.p.name] || 0], had = state.likes[g.id]; state.talk = { L, g }; state.av.tx = null; sfx('step');
    $('#talk').innerHTML = `<div class="tk-who">${AVATAR.svg(L.cfg, { size: 52, portrait: true })}<b>${L.name}</b></div>
      <p>${L.hello} ${had == null ? tt("Moi, c'est {who}. Dis-moi, {me} : comment trouves-tu la musique d'ici, « {g} » ?", { who: L.name, me: state.avatar.name || tt('voyageur'), g: g.name }) : tt("Content de te revoir ! Tu m'avais dit : « {what} ». Tu as changé d'avis sur « {g} » ?", { what: LIKE[had], g: g.name })}</p>
      <div class="tk-btns"><button data-like="2">♥ ${LIKE[2]}</button><button data-like="1">${LIKE[1]}</button><button data-like="0">${LIKE[0]}</button><button data-like="x">${tt('Au revoir')}</button></div>`;
    $('#talk').hidden = false;
  }
  function closeTalk() { if (state.talk) state.talk.L.cool = true; state.talk = null; $('#talk').hidden = true; }
  $('#talk').addEventListener('click', e => {
    const b = e.target.closest('[data-like]'); if (!b || !state.talk) return; const v = b.dataset.like, { L, g } = state.talk;
    if (v === 'x' || v === 'bye') { closeTalk(); return; }
    state.likes[g.id] = +v; save(); checkBadges();
    const other = L.p.region.places.find(q => q !== L.p && q.genres.some(x => !state.found.has(x.id))) || L.p.region.places.find(q => q !== L.p);
    const ans = v === '2' ? tt('Ça fait chaud au cœur ! Ici, on dit que cette musique remonte loin : {era}. Reviens quand tu veux.', { era: g.era })
      : v === '1' ? tt("Elle se laisse apprivoiser, tu verras. Essaie d'écouter les percussions seules, puis tape le rythme sur les pads.")
        : (other ? tt("Chacun ses goûts ! Essaie une autre sonorité, ou va faire un tour à {p} : c'est très différent.", { p: other.name }) : tt('Chacun ses goûts ! Essaie une autre sonorité.'));
    $('#talk').innerHTML = `<div class="tk-who">${AVATAR.svg(L.cfg, { size: 52, portrait: true })}<b>${L.name}</b></div><p>${ans}</p><div class="tk-btns"><button data-like="bye">${tt('Au revoir')}</button></div>`;
  });
  function localTick(r) {
    const av = state.av;
    if (state.talk) { const L = state.talk.L; if (angDist(av.lat, av.lon, L.lat, L.lon) > L.p.radius * .45) closeTalk(); return; }
    for (const p of r.places) { const L = localOf(p), d = angDist(av.lat, av.lon, L.lat, L.lon); if (d < p.radius * .17) { if (!L.cool) openTalk(L); } else if (d > p.radius * .4) L.cool = false; }
  }

  // --- le guide : personnalisable, il n'apparaît que pour expliquer quelque chose
  const GN = /Baba|ババ|巴巴|바바|بابا|ⴱⴰⴱⴰ/g, gname = x => String(x).replace(GN, state.guide.name || 'Baba');
  function refreshGuide() { $('#gFace').innerHTML = AVATAR.svg(state.guide.cfg, { portrait: true }); $('#gName').textContent = gname(tt('Baba, ton guide')); }
  refreshGuide();
  const said = new Set((() => { try { return JSON.parse(localStorage.getItem('atlas-guide-said') || '[]'); } catch (e) { return []; } })());
  const keepSaid = () => { try { localStorage.setItem('atlas-guide-said', JSON.stringify([...said])); } catch (e) { } };
  let gHide = 0, gLast = -1e9, gCheck = 0, rules = -1;
  function guideShow(text, nav, stay) {
    $('#gText').innerHTML = gname(text); $('#gNav').innerHTML = nav || ''; $('#guide').hidden = false; clearTimeout(gHide);
    if (!stay) gHide = setTimeout(guideHide, Math.max(7000, String(text).length * 75)); gLast = performance.now();
  }
  function guideHide() { clearTimeout(gHide); $('#guide').hidden = true; rules = -1; }
  function guideSay(key, text, force) {
    if (rules >= 0) return false; if (!force && said.has(key)) return false; said.add(key); keepSaid(); guideShow(text); return true;
  }
  // les règles du jeu, expliquées pas à pas par le guide
  const RULES = () => [
    tt("Bonjour {nm} ! Je suis {g}, ton guide. Le but du jeu : découvrir les musiques du monde, lieu par lieu, et apprendre à les reconnaître. Je t'explique les règles ?", { nm: state.avatar.name || tt('voyageur'), g: state.guide.name }),
    tt("La carte du monde respecte la vraie surface des continents. Clique sur le cadre d'une région pour la choisir, puis « Embarquer » pour y voler en avion."),
    tt("Une fois arrivé, « Explorer à pied » ouvre la carte de la région. Clique pour marcher, ou utilise les flèches du clavier. Chaque cercle est un lieu : plus tu t'approches du centre, plus sa musique est forte."),
    tt("Au centre d'un cercle, la fiche de la musique s'ouvre : tu gagnes un tampon dans ton passeport. Choisis une sonorité (percussions seules, mélodie, tempo lent) et écoute chaque instrument tout seul."),
    tt("Dans chaque lieu vit un habitant habillé à la mode d'ici. Approche-toi : il te demandera ce que tu penses de sa musique."),
    tt("Le plus important : dans chaque lieu, appuie sur « Tester mes connaissances ». Cinq questions sur la musique de ce lieu ; quatre bonnes réponses et le lieu est validé."),
    tt("Valide tous les lieux d'une région et tu obtiens son visa. Il y a douze visas à collectionner."),
    tt("Trois fragments de rythme sont cachés dans chaque région, loin des villes. Plus tu t'approches, plus le son est fort et rapide. Réunis-les pour gagner un tampon doré et la « version de fête »."),
    tt("Dans la fiche, les pads de couleur te laissent jouer avec la musique. Appuie sur REC pour enregistrer une boucle et la garder dans ton carnet."),
    tt("Le menu ☰ contient le reste : vol surprise, blind test (devine d'où vient une musique, avec des points et des séries), ton personnage, ton guide, la langue et le volume."),
    tt("L'Académie, c'est pour réviser : leçons, exercices, révisions espacées et diplôme. Chaque bonne réponse te donne de l'expérience et te fait monter de niveau."),
    tt("C'est tout ! Je ne viendrai que pour t'expliquer quelque chose de nouveau. Pour relire les règles, ouvre le menu ☰ puis « Règles du jeu ». Bon voyage !")
  ];
  function showRule(i) {
    const R = RULES(); rules = Math.max(0, Math.min(R.length - 1, i));
    guideShow(R[rules], `${rules > 0 ? `<button data-g="prev">${tt('‹ Précédent')}</button>` : ''}<button class="go1" data-g="${rules < R.length - 1 ? 'next' : 'end'}">${rules < R.length - 1 ? tt('Suivant ›') : tt("C'est parti !")}</button><small>${rules + 1}/${R.length}</small>`, true);
  }
  function offerRules() { guideShow(RULES()[0], `<button class="go1" data-g="next">${tt('Oui, explique-moi')}</button><button data-g="later">${tt('Plus tard')}</button>`, true); rules = 0; }
  $('#gNav').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const k = b.dataset.g; sfx('step');
    if (k === 'next') showRule(rules + 1); if (k === 'prev') showRule(rules - 1);
    if (k === 'end') { said.add('rules'); keepSaid(); guideHide(); }
    if (k === 'later') { guideHide(); toast(tt('Les règles du jeu sont dans le menu ☰.')); }
  });
  function guideTips() {
    const t = [], nm = state.avatar.name || tt('jeune voyageur'), r = regById[state.at], n = state.found.size;
    if (state.quiz) { t.push(['qz', tt("Ferme les yeux et écoute : quels instruments entends-tu ? Ils te diront d'où vient la musique.")]); return t; }
    if (state.flight) { t.push(['f1', tt("Regarde la route de l'avion : c'est le chemin le plus court sur la Terre, même s'il paraît courbe sur une carte.")]); return t; }
    if (state.mode !== 'region') {
            t.push(['g2', tt("Regarde bien cette carte : elle respecte la vraie surface des continents. L'Afrique y retrouve sa taille réelle, quatorze fois celle du Groenland.")]);
      if (n >= 3) t.push(['g4', tt('Tu commences à avoir de bonnes oreilles. Essaie le blind test !')]);
      t.push(['g3', tt("Envie de hasard ? « Vol surprise » t'emmène dans une région que tu n'as pas terminée.")]);
      t.push(['g6', tt("Envie d'apprendre ? L'Académie t'attend : leçons, exercices, révisions et diplôme.")]);
      if (state.ac && state.ac.sess > 0) { const due = GENRES.filter(g => state.ac.box[g.id] != null && (state.ac.due[g.id] || 0) <= state.ac.sess).length; if (due >= 3) t.push(['rev' + state.ac.sess, tt("Tu as {n} musiques à réviser à l'Académie. Quelques minutes suffisent !", { n: due })]); }
      t.push(['g5', tt('Ton passeport garde tes tampons, tes badges et ton carnet de boucles. Ouvre-le de temps en temps.')]);
      return t;
    }
    const cur = state.current, q = questOf(r), band = questBand(r, q);
    if (r.genres.every(g => state.found.has(g.id)) && state.treasure.has(r.id)) t.push(['c' + r.id, tt("Cette région n'a plus de secrets pour toi. Retourne au globe et reprends l'avion !")]);
    if (cur) {
      const loc = localOf(cur.spot);
      t.push(['z1', tt("Te voilà au cœur de la musique. Dans la fiche, regarde les instruments : tu peux écouter chacun tout seul.")]);
      t.push(['z2', tt('Change de sonorité : percussions seules, mélodie seule, tempo lent… À toi de choisir ce que tu veux entendre.')]);
      if (state.likes[cur.id] == null) t.push(['z4' + cur.spot.name, tt("{who} t'attend tout près de {p}. Va lui dire ce que tu penses de la musique d'ici.", { who: loc.name, p: cur.spot.name })]);
      t.push(['z3', tt('Tape sur les pads de couleur, puis appuie sur REC : ta boucle tournera par-dessus la musique.')]);
    } else {
      if (band <= 2) t.push(['q' + r.id + fragCount(r.id), tt('Chut… écoute. Un fragment de rythme appelle tout près. Suis le son, il vient de la gauche ou de la droite.')]);
      t.push(['r1', tt('Marche vers un cercle : clique sur la carte ou utilise les flèches. La musique monte quand tu approches du centre.')]);
      if (band !== 9) t.push(['r2', tt("Trois fragments de rythme sont cachés dans chaque région, loin des villes. Tends l'oreille en marchant.")]);
      t.push(['r3', tt("Des flèches au bord de l'écran montrent les lieux que tu ne vois pas encore.")]);
      if (n >= 1) t.push(['r4', tt("Quand tu as assez exploré, « Retour au globe » te permet de reprendre l'avion.")]);
    }
    return t;
  }
  function guideTick(now) {
    if (!state.started || !$('#creator').hidden || rules >= 0 || !$('#guide').hidden || now - gCheck < 1500) return; gCheck = now;
    if (now - gLast < 25000) return;
    for (const [k, x] of guideTips()) if (guideSay(k, x)) return;
  }
  $('#gClose').addEventListener('click', guideHide);

  // --- carte du monde en projection Equal Earth : les surfaces sont justes, l'Afrique a sa vraie taille
  const EA1 = 1.340264, EA2 = -0.081106, EA3 = 0.000893, EA4 = 0.003796, EM = Math.sqrt(3) / 2, EEX = 2.7066, EEY = 1.3173;
  function eeP(lat, lon) {
    const t = Math.asin(EM * Math.sin(lat * D2R)), t2 = t * t, t6 = t2 * t2 * t2;
    return [lon * D2R * Math.cos(t) / (EM * (EA1 + 3 * EA2 * t2 + t6 * (7 * EA3 + 9 * EA4 * t2))), t * (EA1 + EA2 * t2 + t6 * (EA3 + EA4 * t2))];
  }
  function eeTheta(y) { let t = y; for (let i = 0; i < 12; i++) { const t2 = t * t, t6 = t2 * t2 * t2, dt = (t * (EA1 + EA2 * t2 + t6 * (EA3 + EA4 * t2)) - y) / (EA1 + 3 * EA2 * t2 + t6 * (7 * EA3 + 9 * EA4 * t2)); t -= dt; if (Math.abs(dt) < 1e-9) break; } return t; }
  function eeInv(x, y) {
    if (Math.abs(y) > EEY) return null; const t = eeTheta(y), t2 = t * t, t6 = t2 * t2 * t2, s = Math.sin(t) / EM; if (Math.abs(s) > 1) return null;
    const lon = EM * x * (EA1 + 3 * EA2 * t2 + t6 * (7 * EA3 + 9 * EA4 * t2)) / Math.cos(t); if (Math.abs(lon) > Math.PI) return null;
    return [Math.asin(s) * R2D, lon * R2D];
  }
  const flat = $('#flat'), fctx = flat.getContext('2d'), fv = { z: 1, cx: 0, cy: 0, S: 100, ox: 0, oy: 0 };
  const fBorders = WORLD.borders.map(l => { const a = new Float32Array(l.length); for (let i = 0; i < l.length; i += 2) { const p = eeP(l[i + 1], l[i]); a[i] = p[0]; a[i + 1] = p[1]; } return a; });
  const fOutline = (() => { const a = []; for (let la = -90; la <= 90; la += 3) a.push(eeP(la, 180)); for (let la = 90; la >= -90; la -= 3) a.push(eeP(la, -180)); return a; })();
  for (const r of REGIONS) {
    const b = r.box, pts = [], edge = (la1, lo1, la2, lo2) => { for (let i = 0; i < 12; i++) pts.push(eeP(la1 + (la2 - la1) * i / 12, lo1 + (lo2 - lo1) * i / 12)); };
    edge(b[1], b[0], b[1], b[2]); edge(b[1], b[2], b[3], b[2]); edge(b[3], b[2], b[3], b[0]); edge(b[3], b[0], b[1], b[0]); r.fpath = pts; r.fc = eeP(r.clat, r.clon); r.fhub = eeP(r.lat, r.lon);
    for (const p of r.places) p.fp = eeP(p.lat, p.lon);
  }
  let eeImg = null;
  function buildEE() {   // on reprojette une fois l'image satellite, pixel par pixel
    if (eeImg || !dayImg.complete || !dayImg.naturalWidth) return;
    try {
      const sw = 2048, sh = 1024, src = document.createElement('canvas'); src.width = sw; src.height = sh; const sx = src.getContext('2d'); sx.drawImage(dayImg, 0, 0, sw, sh);
      sx.globalCompositeOperation = 'screen'; sx.fillStyle = 'rgb(10,44,92)'; sx.fillRect(0, 0, sw, sh); sx.globalCompositeOperation = 'overlay'; sx.fillStyle = 'rgba(255,225,170,.3)'; sx.fillRect(0, 0, sw, sh);
      const sd = sx.getImageData(0, 0, sw, sh).data, ow = 2048, oh = Math.round(ow * EEY / EEX), out = document.createElement('canvas'); out.width = ow; out.height = oh;
      const ox = out.getContext('2d'), od = ox.createImageData(ow, oh), d = od.data;
      for (let j = 0; j < oh; j++) {
        const y = (0.5 - (j + .5) / oh) * 2 * EEY, t = eeTheta(y), t2 = t * t, t6 = t2 * t2 * t2, s = Math.sin(t) / EM; if (Math.abs(s) > 1) continue;
        const lat = Math.asin(s), k = EM * (EA1 + 3 * EA2 * t2 + t6 * (7 * EA3 + 9 * EA4 * t2)) / Math.cos(t), row = Math.min(sh - 1, Math.max(0, Math.floor((0.5 - lat / Math.PI) * sh))) * sw;
        for (let i = 0; i < ow; i++) {
          const lon = ((i + .5) / ow - .5) * 2 * EEX * k; if (lon < -Math.PI || lon > Math.PI) continue;
          const si = (row + Math.min(sw - 1, Math.floor((lon / Math.PI + 1) / 2 * sw))) * 4, di = (j * ow + i) * 4; d[di] = sd[si]; d[di + 1] = sd[si + 1]; d[di + 2] = sd[si + 2]; d[di + 3] = 255;
        }
      }
      ox.putImageData(od, 0, 0); eeImg = out;
    } catch (e) { eeImg = false; }
  }
  const f2s = p => [fv.ox + (p[0] - fv.cx) * fv.S, fv.oy - (p[1] - fv.cy) * fv.S];
  const s2f = (x, y) => eeInv((x - fv.ox) / fv.S + fv.cx, (fv.oy - y) / fv.S + fv.cy);
  function drawFlat(now) {
    buildEE(); const x = fctx; x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, W, H);
    const fw = W - 2 * offX, fh = H - 2 * offY; fv.ox = W / 2 - offX; fv.oy = H / 2 - offY; fv.S = Math.min((fw - 24) / (2 * EEX), (fh - 150) / (2 * EEY)) * fv.z;
    const lim = Math.max(0, fv.z - 1); fv.cx = clamp(fv.cx, -EEX * lim / fv.z, EEX * lim / fv.z); fv.cy = clamp(fv.cy, -EEY * lim / fv.z, EEY * lim / fv.z);
    // la planète « dépliée » : contour, image, frontières
    x.beginPath(); fOutline.forEach((p, i) => { const s = f2s(p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.closePath();
    x.save(); x.shadowColor = 'rgba(30,20,100,.45)'; x.shadowBlur = 30; x.shadowOffsetY = 10; x.fillStyle = '#2a8fd6'; x.fill(); x.restore();
    x.save(); x.clip();
    if (eeImg) { const a = f2s([-EEX, EEY]); x.imageSmoothingQuality = 'high'; x.drawImage(eeImg, a[0], a[1], 2 * EEX * fv.S, 2 * EEY * fv.S); }
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1; x.beginPath();
    for (const l of fBorders) for (let i = 0; i < l.length; i += 2) { const sx = fv.ox + (l[i] - fv.cx) * fv.S, sy = fv.oy - (l[i + 1] - fv.cy) * fv.S; i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); }
    x.stroke(); x.restore();
    x.beginPath(); fOutline.forEach((p, i) => { const s = f2s(p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.closePath(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke();
    // régions
    const qz = state.quiz, showReg = !qz || qz.mode !== 'expert';
    if (showReg && !(qz && qz.picking)) for (const r of REGIONS) {
      const sel = r.id === state.sel && !qz;
      x.beginPath(); r.fpath.forEach((p, i) => { const s = f2s(p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.closePath();
      x.fillStyle = r.color; x.globalAlpha = sel ? .34 : .16; x.fill(); x.globalAlpha = 1; x.strokeStyle = r.color; x.lineWidth = sel ? 4 : 2.2; x.stroke();
      if (sel) { x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.stroke(); }
      for (const p of r.places) { const s = f2s(p.fp); x.beginPath(); x.arc(s[0], s[1], 3.6, 0, 7); x.fillStyle = p.genres.every(g => state.found.has(g.id)) ? r.color : '#fff'; x.fill(); x.lineWidth = 1.2; x.strokeStyle = '#1c2145'; x.stroke(); }
    }
    // vous êtes ici
    if (!state.flight && !qz) { const s = f2s(regById[state.at].fhub); x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(s[0], s[1] + 1, 9, 3.5, 0, 0, 7); x.fill(); if (avImg.complete && avImg.naturalWidth) x.drawImage(avImg, s[0] - 14, s[1] - 38 - Math.sin(now / 500) * 1.5, 28, 37); }
    // vol : la route orthodromique et l'avion
    const f = state.flight;
    if (f && f.e != null) {
      const n = Math.max(2, Math.round(f.e * 70) + 1), pts = [];
      for (let i = 0; i < n; i++) { const v = slerp(f.a, f.b, f.e * i / (n - 1)); pts.push(f2s(eeP(Math.asin(clamp(v.y, -1, 1)) * R2D, Math.atan2(-v.z, v.x) * R2D))); }
      x.setLineDash([7, 6]); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath();
      pts.forEach((p, i) => { if (i && Math.abs(p[0] - pts[i - 1][0]) > W * .5) x.moveTo(p[0], p[1]); else i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); x.setLineDash([]);
      const a = pts[n - 1], b = pts[Math.max(0, n - 2)], ang = Math.atan2(a[1] - b[1], a[0] - b[0]), k = 1 + .5 * Math.sin(Math.PI * f.e);
      x.save(); x.translate(a[0], a[1]); x.rotate(ang + Math.PI / 2); x.scale(k, k); x.fillStyle = '#fff'; x.strokeStyle = '#1c2145'; x.lineWidth = 1.5; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(0, -15); x.quadraticCurveTo(3, -10, 3, -4); x.lineTo(15, 4); x.lineTo(15, 7); x.lineTo(3, 3); x.lineTo(2, 10); x.lineTo(6, 13); x.lineTo(6, 15); x.lineTo(0, 13);
      x.lineTo(-6, 15); x.lineTo(-6, 13); x.lineTo(-2, 10); x.lineTo(-3, 3); x.lineTo(-15, 7); x.lineTo(-15, 4); x.lineTo(-3, -4); x.quadraticCurveTo(-3, -10, 0, -15); x.closePath(); x.fill(); x.stroke(); x.restore();
    }
    if (state.pinLL) { const s = f2s(eeP(state.pinLL[0], state.pinLL[1])), k = 1 + .2 * Math.sin(now / 200); x.beginPath(); x.arc(s[0], s[1], 11 * k, 0, 7); x.strokeStyle = '#ff6b35'; x.lineWidth = 4; x.stroke(); x.beginPath(); x.arc(s[0], s[1], 3.5, 0, 7); x.fillStyle = '#ff6b35'; x.fill(); }
    // étiquettes
    const placed = [];
    for (const r of REGIONS) {
      const m = markers[r.id], sel = r.id === state.sel && !qz; let show = !qz || qz.mode === 'easy' || (qz.mode === 'normal' && state.hoverReg === r.id);
      if (show) {
        const s = f2s(r.fc), wd = 20 + r.name.length * 7; if (s[0] < 0 || s[0] > W || s[1] < 0 || s[1] > H) show = false;
        for (const q of placed) if (show && Math.abs(s[0] - q[0]) < (wd + q[2]) / 2 && Math.abs(s[1] - q[1]) < 30) show = false;
        if (show) { placed.push([s[0], s[1], wd]); m.el.style.transform = `translate3d(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px,0) translate(-50%,-50%)`; m.el.classList.toggle('sel', sel); }
      }
      m.el.style.visibility = show ? 'visible' : 'hidden';
    }
  }
  const fp = new Map(); let fMoved = 0, fPinch = 0, fZ0 = 1;
  flat.addEventListener('pointerdown', e => { flat.setPointerCapture(e.pointerId); fp.set(e.pointerId, { x: e.clientX, y: e.clientY }); fMoved = 0; if (fp.size === 2) { const [a, b] = [...fp.values()]; fPinch = Math.hypot(a.x - b.x, a.y - b.y); fZ0 = fv.z; } });
  flat.addEventListener('pointermove', e => {
    const p = fp.get(e.pointerId);
    if (!p) { if (state.quiz && state.quiz.mode === 'normal') { const ll = s2f(e.clientX, e.clientY), r = ll && REGIONS.find(q => inBox(q, ll[0], ll[1])); state.hoverReg = r ? r.id : null; } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (fp.size === 2) { const [a, b] = [...fp.values()]; if (fPinch > 0) fv.z = clamp(fZ0 * Math.hypot(a.x - b.x, a.y - b.y) / fPinch, 1, 5); fMoved = 99; return; }
    fMoved += Math.abs(dx) + Math.abs(dy); fv.cx -= dx / fv.S; fv.cy += dy / fv.S;
  });
  const fEnd = e => { if (!fp.has(e.pointerId)) return; fp.delete(e.pointerId); if (e.type === 'pointerup' && fMoved < 6) { const ll = s2f(e.clientX, e.clientY); if (ll) worldClick(ll); } };
  flat.addEventListener('pointerup', fEnd); flat.addEventListener('pointercancel', fEnd);
  flat.addEventListener('wheel', e => { e.preventDefault(); fv.z = clamp(fv.z * Math.exp(-e.deltaY * .0012), 1, 5); }, { passive: false });
  function setView(v) { state.view = v; document.body.classList.toggle('flat', v === 'flat'); $('#bView').textContent = v === 'flat' ? tt('Voir le globe 3D') : tt('Voir la carte à surfaces justes'); save(); }
  $('#bView').addEventListener('click', () => setView(state.view === 'flat' ? 'globe' : 'flat'));

  // ───────────────────────── fusion avec « Odyssée Musicale » : lexique, visas, expérience, pays d'origine

  // --- ce que racontent les genres (repris du carnet Odyssée Musicale)
  const INFO = {
    gnawa: [tt("Chant en appel-réponse : le maâlem lance une phrase grave et spirituelle, le chœur des musiciens lui répond."), tt("Le guembri, luth-basse à trois cordes, dialogue avec le cliquetis continu des qraqeb sur un rythme ternaire.")],
    chaabi: [tt("Voix joyeuse et ornée, youyous et refrains repris en chœur par tout le public."), tt("Violon posé sur le genou, oud, bendir et darbouka sur un 6/8 qui accélère peu à peu.")],
    balafon: [tt("Chant narratif du griot (la jeliya) : il raconte l'histoire et loue le courage et l'hospitalité."), tt("La kora à 21 cordes et le balafon tissent des motifs circulaires très apaisants.")],
    mbalax: [tt("Voix haute, vibrante et passionnée, chantée en wolof, comme celle de Youssou N'Dour."), tt("Tambours sabar et tama (le tambour d'aisselle qui « parle »), guitares cristallines, polyrythmie très rapide.")],
    samba: [tt("Chant collectif : tout le monde reprend le refrain en tapant dans les mains."), tt("Surdo sur le deuxième temps, pandeiro, tamborim, et le cavaquinho, petite guitare à quatre cordes.")],
    bossa: [tt("Voix douce, proche du micro, presque chuchotée, sans grand vibrato."), tt("Une guitare classique joue des accords venus du jazz et imite le surdo avec le pouce.")],
    ska: [tt("Chant joyeux et festif, ponctué de cris d'encouragement."), tt("Tempo rapide, cuivres très présents et accords secs sur le contretemps : « tchik, tchik ».")],
    reggae: [tt("Chant spirituel et engagé (paix, justice, unité), soutenu par des chœurs."), tt("Basse lourde et mélodique, batterie « one drop », guitare « skank » sur les temps 2 et 4.")],
    flamenco: [tt("Chant rauque et intense, très orné : le cante jondo cherche le duende, l'émotion pure."), tt("Guitare (rasgueados et arpèges), palmas et cajón sur le compás, le cycle rythmique.")],
    matsuri: [tt("Les batteurs poussent des cris rythmés, les kakegoe (« Sore ! », « Ha ! »), pour frapper ensemble."), tt("Tambours taiko, flûte de bambou et petit gong de métal, sur un char de procession.")]
  };
  // fiches des instruments traditionnels (nom français → page Wikipédia en anglais, description)
  const TRAD = {
    'guembri': ['Sintir', tt("Caisse de bois creusé couverte de peau de dromadaire, trois cordes en boyau. Il joue la basse et la mélodie, et sert aussi de tambour.")],
    'qraqeb': ['Krakebs', tt("Doubles castagnettes en fer forgé, une paire dans chaque main : un tapis métallique qui imite le galop.")],
    'oud': ['Oud', tt("Luth à manche court sans frettes, roi de la musique arabe : on peut y jouer les quarts de ton.")],
    'bendir': ['Bendir', tt("Tambour sur cadre avec un timbre de cordes qui grésille sous la peau.")],
    'darbouka': ['Goblet drum', tt("Tambour en forme de gobelet : « doum » au centre, « tek » sur le bord.")],
    'tar': ['Frame drum', tt("Petit tambour sur cadre à cymbalettes.")], 'riqq': ['Riq', tt("Tambourin à cymbalettes de la musique arabe savante.")],
    'daf': ['Daf', tt("Grand tambour sur cadre d'Iran et du Kurdistan, avec des anneaux de métal à l'intérieur.")],
    'kamancheh': ['Kamancheh', tt("Vièle à pique iranienne, jouée verticalement.")], 'setâr': ['Setar', tt("Petit luth iranien à quatre cordes, au son intime.")],
    'tombak': ['Tombak', tt("Tambour-gobelet iranien en bois, joué du bout des doigts.")], 'nay': ['Ney', tt("Flûte de roseau oblique du Moyen-Orient, au souffle voilé.")],
    'mijwiz': ['Mijwiz', tt("Double clarinette de roseau du Levant, jouée en souffle continu.")], 'tabl': ['Tabl', tt("Gros tambour à deux peaux frappé avec deux baguettes.")],
    'kora': ['Kora', tt("Harpe-luth à 21 cordes sur une grande calebasse : les pouces jouent la basse, les index les arpèges.")],
    'balafon': ['Balafon', tt("Lames de bois chauffées au feu, accordées sur cinq notes, avec des calebasses dessous pour amplifier.")],
    'dundun': ['Dunun', tt("Famille de tambours cylindriques graves joués avec une baguette et une cloche.")],
    'sabars': ['Sabar', tt("Tambours wolof frappés avec une main et une baguette, au son claquant.")],
    'yabara': ['Shekere', tt("Calebasse entourée d'un filet de perles, qu'on secoue et qu'on lance.")],
    'bendré': ['Talking drum', tt("Tambour-calebasse mossi à une peau, joué à mains nues.")], 'lunga': ['Talking drum', tt("Tambour d'aisselle qui « parle » : on serre les cordes pour changer la note.")],
    'wiiga': ['Fula flute', tt("Petite flûte mossi en bois.")], 'gankogui': ['Gankogui', tt("Cloche double en fer forgé qui donne la clé du rythme ewe.")],
    'mbira': ['Mbira', tt("Lamelles de fer pincées avec les pouces sur une planche, souvent dans une calebasse.")],
    'kalimba': ['Kalimba', tt("Petit lamellophone qu'on tient à deux mains.")],
    'surdo': ['Surdo', tt("Gros tambour grave frappé avec une mailloche feutrée : il marque le deuxième temps de la samba.")],
    'pandeiro': ['Pandeiro', tt("Tambourin brésilien qui produit à lui seul les sons graves, médiums et aigus d'une batterie.")],
    'ganzá': ['Ganzá', tt("Hochet en métal rempli de graines, qui remplit les doubles croches.")],
    'repique': ['Repinique', tt("Tambour aigu qui lance les appels de la batucada.")], 'timbaus': ['Timbau', tt("Tambour conique joué à mains nues dans les blocos de Bahia.")],
    'tambora': ['Tambora (Dominican drum)', tt("Tambour à deux peaux de la merengue, frappé d'une main et d'une baguette.")],
    'güira': ['Güira', tt("Racloir de métal frotté avec une brosse.")], 'guacharaca': ['Guacharaca', tt("Racloir en bois de palmier de la côte colombienne.")],
    'llamador': ['Tambor alegre', tt("Petit tambour qui marque les contretemps de la cumbia.")], 'bombo': ['Bombo legüero', tt("Grosse caisse andine en bois et peau de chèvre.")],
    'chajchas': ['Shaker (musical instrument)', tt("Hochet andin fait de sabots de chèvre.")], 'jarana': ['Jarana jarocha', tt("Petite guitare à huit cordes du son jarocho.")],
    'vihuela': ['Mexican vihuela', tt("Petite guitare bombée à cinq cordes qui fait le rythme du mariachi.")], 'guitarrón': ['Guitarrón mexicano', tt("Grosse guitare-basse bombée du mariachi.")],
    'cuatro': ['Cuatro (instrument)', tt("Petite guitare à quatre cordes du Venezuela.")], 'chico': ['Candombe', tt("Le plus aigu des trois tambours du candombe.")],
    'piano': ['Piano', tt("Clavier à cordes frappées.")], 'bodhrán': ['Bodhrán', tt("Tambour sur cadre irlandais frappé avec une petite baguette à deux têtes.")],
    'tamburello': ['Tamburello', tt("Tambourin à cymbalettes du sud de l'Italie.")], 'tapan': ['Davul', tt("Gros tambour des Balkans à deux peaux.")],
    'bouzouki': ['Bouzouki', tt("Luth grec à long manche et au son métallique.")], 'mandoline': ['Mandolin', tt("Petit luth à cordes doublées, jouées au médiator en trémolo.")],
    'tumbi': ['Tumbi', tt("Instrument pendjabi à une seule corde, au son aigrelet.")], 'dhol': ['Dhol', tt("Gros tambour à deux peaux du Pendjab, frappé avec deux baguettes.")],
    'mridangam': ['Mridangam', tt("Tambour à deux peaux de l'Inde du Sud.")], 'tanpura': ['Tanpura', tt("Luth à long manche qui tient un bourdon continu.")],
    'tabla': ['Tabla', tt("Paire de tambours : le dayan aigu en bois, le bayan grave en métal. Chaque frappe a un nom (na, tin, ghe…).")],
    'harmonium': ['Pump organ', tt("Petit orgue à soufflet manuel, très utilisé en Inde et au Pakistan.")],
    'dizi': ['Dizi (instrument)', tt("Flûte traversière chinoise en bambou, avec une membrane qui bourdonne.")], 'guzheng': ['Guzheng', tt("Grande cithare chinoise à cordes pincées et chevalets mobiles.")],
    'erhu': ['Erhu', tt("Vièle chinoise à deux cordes, l'archet passe entre les cordes.")], 'ban': ['Paiban', tt("Claquoir de bois qui marque le tempo.")],
    'shinobue': ['Shinobue', tt("Flûte traversière japonaise en bambou, au son perçant.")], 'taiko': ['Taiko', tt("Tambours japonais en bois, frappés avec des baguettes (bachi).")],
    'atarigane': ['Atarigane', tt("Petit gong de métal tenu dans la main.")], 'kkwaenggwari': ['Kkwaenggwari', tt("Petit gong coréen qui mène l'ensemble.")],
    'janggu': ['Janggu', tt("Tambour coréen en sablier à deux peaux.")], 'buk': ['Buk (drum)', tt("Tambour coréen en tonneau.")], 'jing': ['Jing (instrument)', tt("Grand gong coréen.")],
    'saron': ['Saron', tt("Lames de bronze posées sur un cadre, cœur de la mélodie du gamelan.")], 'gambang': ['Gambang', tt("Xylophone en bois du gamelan.")], 'kenong': ['Kenong', tt("Gongs bulbés posés à l'horizontale.")],
    'lali': ['Slit drum', tt("Tronc évidé frappé avec deux bâtons, qui s'entend de très loin.")], 'yidaki': ['Didgeridoo', tt("Tronc d'eucalyptus creusé par les termites, joué en souffle continu.")],
    'đàn tranh': ['Đàn tranh', tt("Cithare vietnamienne à seize cordes d'acier.")], 'qraqeb ': ['Krakebs', ''],
    'palitos': ['Claves', tt("Baguettes frappées sur du bois.")], 'madera': ['Candombe', tt("Coup de baguette sur le bois du tambour.")], 'salidor': ['Conga', tt("Conga grave qui ouvre la conversation.")],
    'tres dos': ['Conga', tt("Conga médium.")], 'quinto': ['Conga', tt("Conga aiguë qui improvise.")], 'chekeré': ['Shekere', tt("Calebasse au filet de perles.")], 'campana': ['Cowbell (instrument)', tt("Cloche à main de la musique cubaine.")],
    'kaval': ['Kaval', ''], 'cajón': ['Cajón', tt("Caisse en bois sur laquelle on s'assoit pour la frapper.")], 'palmas': ['Palmas (music)', tt("Frappes de mains sèches ou sourdes qui marquent le compás.")]
  };
  // nom de l'instrument traditionnel joué par chaque piste
  function tradOf(t) {
    const m = t._as && /rôle (?:du |de la |de l'|des )(.+)$/.exec(t._as);
    const raw = (m ? m[1] : t._label).replace(/\s*\(.*\)$/, '').trim(), key = raw.toLowerCase();
    const k2 = Object.keys(TRAD).find(k => key === k || key.startsWith(k + ' ') || key.endsWith(' ' + k)) || (t._label.toLowerCase() in TRAD ? t._label.toLowerCase() : null);
    return { name: tt(raw.charAt(0).toUpperCase() + raw.slice(1)), wiki: k2 ? TRAD[k2][0] : (INST[t.inst] || [t.label])[0], desc: k2 ? TRAD[k2][1] : '', sub: !!m };
  }
  const wkKey = w => 'w:' + w;
  function wantWiki(w) {
    if ((window.INST_PH || {})[w]) return; const k = wkKey(w); if (photos[k] || photoBusy[k]) return; photoBusy[k] = true;
    fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(w.replace(/ /g, '_'))).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
      photos[k] = { u: j.thumbnail ? j.thumbnail.source : '', p: j.content_urls && j.content_urls.desktop ? j.content_urls.desktop.page : '' };
      try { localStorage.setItem('atlas-photos', JSON.stringify(photos)); } catch (e) { }
      document.querySelectorAll(`.ph[data-w="${CSS.escape(w)}"]`).forEach(el => { el.innerHTML = photos[k].u ? `<img alt="" src="${photos[k].u}">` : el.innerHTML; });
    }).catch(() => { photos[k] = { u: '', off: true }; });
  }
  const wikiPh = (w, letter) => { const loc = (window.INST_PH || {})[w], p = loc ? { u: loc } : photos[wkKey(w)]; return `<span class="ph" data-w="${w.replace(/"/g, '&quot;')}">${p && p.u ? `<img alt="" src="${p.u}">` : `<em>${letter}</em>`}</span>`; };

  // --- expérience et niveaux
  const lvlOf = xp => 1 + Math.floor(xp / 400);
  function addXP(n) { if (!n) return; const before = lvlOf(state.xp); state.xp += n; save(); if (lvlOf(state.xp) > before) setTimeout(() => toast(gname(tt('Niveau <b>{n}</b> atteint ! Baba est fier de toi.', { n: lvlOf(state.xp) })), 4200), 1800); }

  // --- lexique : les 4 clés pour comprendre toutes les musiques, démontrées avec de vrais enregistrements
  const LEX = [
    ['⏱', tt('Le tempo (la vitesse)'), tt("Le tempo, c'est la vitesse du battement de la musique, en battements par minute. Lent, il apaise (bossa nova) ; rapide, il fait danser (ska, coupé-décalé)."), [['tempo75', tt('Écouter lent (75)')], ['tempo140', tt('Écouter rapide (140)')]]],
    ['🥁', tt('Les temps et le contretemps'), tt("Quand tu tapes du pied, tu marques les temps : 1, 2, 3, 4. Le contretemps tombe entre deux pas. Le reggae le met en avant, d'où son balancement."), [['temps', tt('Entendre 1-2-3-4')], ['contre', tt('Entendre le contretemps')]]],
    ['🎼', tt('La gamme (la couleur des notes)'), tt("Une gamme est l'escalier de notes choisi par une région. L'Afrique de l'Ouest et l'Asie aiment la gamme à cinq notes ; le Maghreb et l'Orient utilisent des modes (maqâm) aux intervalles plus serrés."), [['penta', tt('Gamme à 5 notes (balafon)')], ['maqam', tt('Mode oriental (violon)')]]],
    ['🎤', tt('Mélodie et accompagnement'), tt("La voix ou l'instrument principal porte la mélodie ; les autres l'accompagnent. Beaucoup de musiques d'Afrique et du Maghreb fonctionnent en appel-réponse : un soliste lance, le groupe répond."), [['appel', tt('Appel et réponse')], ['accomp', tt('Mélodie puis accompagnement')]]]
  ];
  async function lexPlay(k) {
    startAudio(); const need = { tempo75: ['claves'], tempo140: ['claves'], temps: ['kit'], contre: ['kit', 'egtr'], penta: ['balafon'], maqam: ['violin'], appel: ['trumpet', 'clarinet', 'darbuka'], accomp: ['violin', 'darbuka', 'frame'] }[k];
    try { await Promise.all(need.map(i => engine.load(i))); } catch (e) { loadFail(e); return; }
    const t0 = engine.ctx.currentTime + .1, N = (i, n, t, d, v) => engine.note(i, noteToMidi(n), t, d, v, engine.bus, .15, false);
    if (k === 'tempo75' || k === 'tempo140') { const b = 60 / (k === 'tempo75' ? 75 : 140); for (let i = 0; i < 8; i++) playSample('claves', 'a', i % 4 ? .5 : .95, 0, t0 + i * b); }
    if (k === 'temps') { const b = .55; for (let i = 0; i < 8; i++) { playSample('kit', i % 4 ? 'hat' : 'kick', i % 4 ? .5 : .95, 0, t0 + i * b); } }
    if (k === 'contre') { const b = .6; for (let i = 0; i < 8; i++) { playSample('kit', i % 2 ? 'stick' : 'kick', i % 2 ? .6 : .95, 0, t0 + i * b); if (i % 2) ['A3', 'C4', 'E4'].forEach(n => N('egtr', n, t0 + i * b, .18, .45)); } }
    if (k === 'penta') ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4', 'C4'].forEach((n, i) => N('balafon', n, t0 + i * .26, .8, .7));
    if (k === 'maqam') ['D4', 'D#4', 'F#4', 'G4', 'A4', 'A#4', 'C5', 'D5'].forEach((n, i) => N('violin', n, t0 + i * .34, .32, .5));
    if (k === 'appel') for (let r = 0; r < 2; r++) { const o = t0 + r * 3.2; ['G4', 'A4', 'C5'].forEach((n, i) => N('trumpet', n, o + i * .3, .28, .45)); ['C5', 'A4', 'G4'].forEach((n, i) => N('clarinet', n, o + 1.4 + i * .3, .28, .45)); for (let i = 0; i < 8; i++) playSample('darbuka', i % 4 ? '3s' : '1h', .5, 0, o + i * .4); }
    if (k === 'accomp') { const mel = ['D5', 'E5', 'F5', 'G5', 'A5', 'G5', 'F5', 'E5', 'D5']; mel.forEach((n, i) => N('violin', n, t0 + i * .35, .32, .5)); mel.forEach((n, i) => N('violin', n, t0 + 3.6 + i * .35, .32, .5)); for (let i = 0; i < 18; i++) { playSample('darbuka', i % 3 ? '3s' : '1h', .6, 0, t0 + 3.6 + i * .175); if (i % 6 === 0) playSample('frame', 'open', .6, 0, t0 + 3.6 + i * .175); } }
  }
  function openLex(first) {
    $('#lexBody').innerHTML = LEX.map(l => `<div class="lex"><div class="lex-h"><span>${l[0]}</span><b>${l[1]}</b></div><p>${l[2]}</p><div class="lex-b">${l[3].map(a => `<button data-lex="${a[0]}">▶ ${a[1]}</button>`).join('')}</div></div>`).join('');
    $('#lexFoot').hidden = !first; $('#lexD').hidden = false;
  }
  $('#bLex').addEventListener('click', () => openAcad());

  // --- examen du visa : cinq questions sur la région, il en faut quatre justes
  const EXQ = {
    maghreb: [[tt("Quelle est la principale différence entre le gnawa et le chaâbi ?"), [tt("Le gnawa est une tradition spirituelle (guembri, qraqeb) ; le chaâbi est la musique des fêtes (violon, percussions)"), tt("Le gnawa se joue uniquement au piano électrique"), tt("Le chaâbi n'a jamais de chant")], 0, tt("Pense à l'usage : cérémonie spirituelle ou mariage ?")],
      [tt("Comment chante-t-on dans la musique gnawa ?"), [tt("En appel-réponse : le maâlem chante, le chœur répond"), tt("Un chanteur seul, sans instrument"), tt("Uniquement en rap rapide")], 0, tt("Le maître lance l'appel, le groupe répond.")],
      [tt("Que veut dire le mot arabe « chaâbi » ?"), [tt("Populaire, du peuple"), tt("Silencieux"), tt("Royal")], 0, tt("C'est la musique des fêtes de quartier.")]],
    ouest: [[tt("Quel est le rôle des griots en Afrique de l'Ouest ?"), [tt("Ils sont la mémoire vivante : poètes, musiciens et conteurs"), tt("Ils fabriquent des bateaux"), tt("Ils jouent sans jamais chanter")], 0, tt("On dit qu'un griot qui disparaît, c'est une bibliothèque qui brûle.")],
      [tt("Qu'est-ce que la polyrythmie ?"), [tt("Plusieurs rythmes différents joués en même temps"), tt("Une seule note pendant dix minutes"), tt("L'absence de rythme")], 0, tt("« Poly » veut dire plusieurs.")],
      [tt("Qu'est-ce qui distingue le mbalax de la musique mandingue acoustique ?"), [tt("Il mêle les tambours sabar à la guitare électrique, très vite, pour danser"), tt("C'est une musique lente sans percussions"), tt("Il vient d'Europe du Nord")], 0, tt("Pense à Youssou N'Dour et aux tambours de Dakar.")]],
    amsud: [[tt("Comment chante-t-on dans la bossa nova ?"), [tt("D'une voix douce, presque chuchotée"), tt("En criant pour couvrir cent tambours"), tt("Uniquement en chœur d'église")], 0, tt("Elle se jouait dans les appartements face à la plage d'Ipanema.")],
      [tt("Quel gros tambour marque le deuxième temps de la samba ?"), [tt("Le surdo"), tt("Le guembri"), tt("Le koto")], 0, tt("Son nom commence par S.")],
      [tt("Qu'est-ce qui oppose la samba et la bossa nova ?"), [tt("La samba est festive et percussive ; la bossa nova est intime et influencée par le jazz"), tt("La samba vient du Japon"), tt("La bossa nova n'a pas de guitare")], 0, tt("Carnaval dans la rue, ou salon tranquille ?")]],
    caraibes: [[tt("Sur quels temps la guitare du reggae joue-t-elle son accord sec ?"), [tt("Sur les temps 2 et 4, le contretemps"), tt("Seulement sur le temps 1"), tt("Jamais")], 0, tt("1, TCHIK, 3, TCHIK.")],
      [tt("Quelle est la différence principale entre le ska et le reggae ?"), [tt("Le ska est rapide avec des cuivres ; le reggae est lent avec une basse lourde"), tt("Le ska vient du Maroc"), tt("Le reggae n'a pas de guitare")], 0, tt("Le reggae est né en ralentissant le ska.")],
      [tt("Quel artiste a fait connaître le reggae dans le monde entier ?"), [tt("Bob Marley"), tt("João Gilberto"), tt("Toumani Diabaté")], 0, tt("Le chanteur de « One Love ».")]],
    asie: [[tt("Que sont les kakegoe dans les fêtes de tambours japonais ?"), [tt("Des cris poussés par les batteurs pour frapper ensemble"), tt("Des flûtes en métal"), tt("Des guitares électriques")], 0, tt("« Sore ! », « Ha ! »")],
      [tt("Combien de notes a une gamme pentatonique ?"), ["5", "12", "2"], 0, tt("« Penta » veut dire cinq en grec.")]],
    europe: [[tt("Comment appelle-t-on les frappes de mains du flamenco ?"), [tt("Les palmas"), tt("Les qraqeb"), tt("Le surdo")], 0, tt("Ce mot vient de la paume de la main.")],
      [tt("Qu'est-ce que le cajón ?"), [tt("Une caisse en bois sur laquelle on s'assoit pour la frapper"), tt("Une trompette en or"), tt("Un violon à une corde")], 0, tt("« Cajón » veut dire « caisse » en espagnol.")]]
  };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function makeExam(r) {
    const qs = [], gs = shuffle(r.genres.slice()), others = GENRES.filter(g => g.region !== r.id);
    const opt = (good, bad) => { const o = shuffle([good, ...shuffle(bad.filter(b => b !== good)).slice(0, 2)]); return [o, o.indexOf(good)]; };
    { const g = gs[0], [o, c] = opt(g.name, gs.slice(1).map(x => x.name).concat(shuffle(others).map(x => x.name))); qs.push({ q: tt('Écoute bien cet extrait. Quelle musique entends-tu ?'), o, c, h: tt('Écoute les instruments : {x}.', { x: g.tracks.slice(0, 2).map(t => t.label).join(' + ') }), audio: g }); }
    { const g = gs[1 % gs.length], [o, c] = opt(g.country, [...new Set(GENRES.map(x => x.country))]); qs.push({ q: tt('Dans quel pays joue-t-on « {g} » ?', { g: g.name }), o, c, h: tt('Cherche du côté de {p}.', { p: g.place }) }); }
    { const g = gs[2 % gs.length], mine = g.tracks.map(t => t.label), t = mine[Math.floor(Math.random() * mine.length)], [o, c] = opt(t, shuffle(others.flatMap(x => x.tracks.map(y => y.label))).filter(l => !mine.includes(l))); qs.push({ q: tt('Lequel de ces instruments entend-on dans « {g} » ?', { g: g.name }), o, c, h: tt('Ouvre la fiche de la musique : la liste des instruments y est.') }); }
    { const g = gs[3 % gs.length], [o, c] = opt(g.meter, [...new Set(GENRES.map(x => x.meter))]); qs.push({ q: tt('Quelle est la mesure de « {g} » ?', { g: g.name }), o, c, h: tt('Regarde la petite étiquette sous le nom de la musique.') }); }
    const hand = shuffle((EXQ[r.id] || []).slice()).slice(0, 2);
    hand.forEach(h => { const o = h[1].map((x, i) => [x, i]); shuffle(o); qs.push({ q: h[0], o: o.map(x => x[0]), c: o.findIndex(x => x[1] === h[2]), h: h[3] }); });
    return [qs[0]].concat(shuffle(qs.slice(1)).slice(0, 4));
  }
  // test d'un lieu : cinq questions sur la (ou les) musique(s) de ce lieu, il en faut quatre justes
  function makePlaceExam(p) {
    const gs = p.genres, others = GENRES.filter(g => !gs.includes(g)), G = i => gs[i % gs.length], qs = [];
    const opt = (good, bad) => { const o = shuffle([good, ...shuffle([...new Set(bad.filter(b => b !== good))]).slice(0, 3)]); return [o, o.indexOf(good)]; };
    { const g = G(0), [o, c] = opt(g.name, gs.filter(x => x !== g).map(x => x.name).concat(GENRES.filter(x => x.region === g.region && x !== g).map(x => x.name), shuffle(others).map(x => x.name))); qs.push({ q: tt('Écoute bien cet extrait. Quelle musique entends-tu ?'), o, c, h: tt('Écoute les instruments : {x}.', { x: g.tracks.slice(0, 2).map(t => t.label).join(' + ') }), audio: g }); }
    { const g = G(1), mine = g.tracks.map(t => t.label), t = mine[Math.floor(Math.random() * mine.length)], [o, c] = opt(t, shuffle(others.flatMap(x => x.tracks.map(y => y.label))).filter(l => !mine.includes(l))); qs.push({ q: tt('Lequel de ces instruments entend-on dans « {g} » ?', { g: g.name }), o, c, h: tt('Ouvre la fiche de la musique : la liste des instruments y est.') }); }
    { const g = G(2), [o, c] = opt(g.meter, GENRES.map(x => x.meter)); qs.push({ q: tt('Quelle est la mesure de « {g} » ?', { g: g.name }), o, c, h: tt('Regarde la petite étiquette sous le nom de la musique.') }); }
    { const g = G(3), [o, c] = opt(g.era, GENRES.map(x => x.era)); qs.push({ q: tt("D'où vient « {g} » ? Choisis son origine.", { g: g.name }), o, c, h: firstSentence(g.blurb) }); }
    { const g = G(4), o = [tt('Binaire (temps coupé en 2)'), tt('Ternaire (temps coupé en 3)')]; qs.push({ q: tt('Ce rythme est-il binaire ou ternaire ?'), o, c: g.div === 3 ? 1 : 0, h: tt('« {g} » est en {m}.', { g: g.name, m: g.meter }), audio: g }); }
    return qs;
  }
  function openExam(rid, pname) {
    const r = regById[rid]; startAudio(); closeTalk && closeTalk();
    const pl = pname ? r.places.find(q => q.name === pname) : null;
    state.exam = { r, p: pl, qs: pl ? makePlaceExam(pl) : makeExam(r), i: 0, ok: 0, done: false, home: !!(state.avatar.origin && r.places.some(p => p._country === state.avatar.origin)) };
    renderExam(); $('#examD').hidden = false;
  }
  function renderExam() {
    const E = state.exam, r = E.r, n = E.qs.length;
    if (E.i >= n) {
      const pass = E.ok >= n - 1; E.done = true; E.g = null;
      if (E.p) {
        let visa = false; if (pass && !state.placeOK.has(E.p._name)) { state.placeOK.add(E.p._name); addXP(80); sfx('stamp'); if (r.places.every(q => state.placeOK.has(q._name)) && !state.visas.has(r.id)) { state.visas.add(r.id); addXP(150); visa = true; } save(); setTimeout(checkBadges, 1500); }
        const done = r.places.filter(q => state.placeOK.has(q._name)).length;
        $('#examBody').innerHTML = `<div class="ex-res ${pass ? 'ok' : ''}"><div class="visa-big" style="--c:${r.color}">${pass ? '✓<br><b>' + E.p.name + '</b>' : '✗'}</div><h3>${pass ? tt('Test réussi : {p} !', { p: E.p.name }) : tt('Pas encore…')}</h3><p>${tt('{ok} bonnes réponses sur {n}.', { ok: E.ok, n })} ${pass ? tt('Lieux validés dans la région : {n}/{t}.', { n: done, t: r.places.length }) : tt("Il en faut {k}. Réécoute la musique du lieu, regarde ses instruments, puis réessaie.", { k: n - 1 })}</p>${visa ? `<p><b>${tt('Tous les lieux sont validés : visa accordé pour {r} !', { r: r.name })}</b></p>` : ''}<button class="go" data-ex="close">${pass ? tt('Continuer le voyage') : tt('Retourner explorer')}</button>${pass ? '' : `<button class="x" data-ex="retry">${tt('Réessayer maintenant')}</button>`}</div>`;
        cardKey = ''; return;
      }
      if (pass && !state.visas.has(r.id)) { state.visas.add(r.id); save(); addXP(150); sfx('stamp'); setTimeout(checkBadges, 1500); }
      $('#examBody').innerHTML = `<div class="ex-res ${pass ? 'ok' : ''}"><div class="visa-big" style="--c:${r.color}">${pass ? tt('VISA') + '<br><b>' + r.name + '</b>' : '✗'}</div><h3>${pass ? tt('Visa accordé !') : tt('Pas encore…')}</h3><p>${tt('{ok} bonnes réponses sur {n}.', { ok: E.ok, n })} ${pass ? tt('Le tampon est dans ton passeport.') : tt("Il en faut {k}. Explore encore la région, écoute ses musiques, puis retente l'examen.", { k: n - 1 })}</p><button class="go" data-ex="close">${pass ? tt('Continuer le voyage') : tt('Retourner explorer')}</button>${pass ? '' : `<button class="x" data-ex="retry">${tt('Retenter maintenant')}</button>`}</div>`;
      return;
    }
    const q = E.qs[E.i]; E.g = q.audio || null; E.answered = false;
    $('#examBody').innerHTML = `<div class="ex-top"><span>${tt('Question {i}/{n}', { i: E.i + 1, n })}</span><span>${ttp('{n} juste', '{n} justes', E.ok)}</span></div>
      <h3>${q.q}</h3>${q.audio ? `<p class="note">${tt('La musique joue en ce moment. Écoute, puis réponds.')}</p>` : ''}
      <div class="ex-opts">${q.o.map((x, i) => `<button data-ans="${i}">${x}</button>`).join('')}</div>
      <p class="ex-hint" ${E.home ? '' : 'hidden'}>💡 ${E.home ? tt("Bonus pays d'origine : ") : ''}${q.h}</p>${E.home ? '' : `<button class="x" data-ex="hint">${gname(tt('Demander un indice à Baba'))}</button>`}`;
    cardKey = '';
  }
  $('#examBody').addEventListener('click', e => {
    const E = state.exam; if (!E) return; const a = e.target.closest('[data-ans]'), x = e.target.closest('[data-ex]');
    if (x) { const k = x.dataset.ex; if (k === 'hint') { $('#examBody .ex-hint').hidden = false; x.remove(); } if (k === 'close') closeExam(); if (k === 'retry') openExam(E.r.id, E.p && E.p.name); return; }
    if (!a || E.answered) return; E.answered = true; const q = E.qs[E.i], i = +a.dataset.ans, good = i === q.c;
    if (good) { E.ok++; addXP(20); sfx('stamp'); } else sfx('miss');
    $('#examBody').querySelectorAll('[data-ans]').forEach((b, j) => { b.disabled = true; b.classList.toggle('good', j === q.c); b.classList.toggle('bad', j === i && !good); });
    setTimeout(() => { if (state.exam === E) { E.i++; renderExam(); } }, 1500);
  });
  function closeExam() { state.exam = null; $('#examD').hidden = true; cardKey = ''; }
  $('#examD').addEventListener('click', e => { if (e.target.id === 'examD' || e.target.closest('[data-close]')) closeExam(); });

  // --- pays d'origine : point de départ du voyage
  const COUNTRIES = [...new Set(GENRES.map(g => g._country))].sort((a, b) => tt(a).localeCompare(tt(b), I18.locale));
  function applyOrigin() {
    const c = state.avatar.origin; if (!c) return; const g = GENRES.find(x => x._country === c); if (!g) return; const r = regById[g.region];
    state.at = state.sel = r.id; state.av.lat = state.cam.lat = g.lat; state.av.lon = state.cam.lon = g.lon; state.av.reg = r.id;
    state.lat = clamp(r.clat, -80, 80); state.lon = r.clon; save(); refreshLabels(); cardKey = '';
  }

  // ───────────────────────── Académie : apprendre, s'entraîner, réviser, suivre ses progrès, obtenir son diplôme

  // --- leçons : les 4 clés du carnet Odyssée, plus 4 nouvelles ; chacune se termine par une petite vérification
  const LESSONS = [
    ['tempo', ...LEX[0], [tt('Que mesure-t-on en battements par minute ?'), [tt('Le tempo'), tt('La gamme'), tt('Le volume')], 0, tt('Le tempo est la vitesse du battement, comptée en battements par minute.')]],
    ['temps', ...LEX[1], [tt('Dans le reggae, sur quels temps tombe la guitare ?'), [tt('Sur le contretemps (temps 2 et 4)'), tt('Seulement sur le temps 1'), tt('Sur aucun temps')], 0, tt('Le reggae met le contretemps en avant : la guitare joue « tchik » entre les pas.')]],
    ['gamme', ...LEX[2], [tt('Combien de notes a une gamme pentatonique ?'), ['5', '7', '12'], 0, tt('« Penta » veut dire cinq : on la trouve au Mali, en Asie, dans le blues…')]],
    ['voix', ...LEX[3], [tt("Qu'est-ce que l'appel-réponse ?"), [tt('Un soliste lance une phrase, le groupe lui répond'), tt('Tout le monde chante la même chose en même temps'), tt('On joue sans aucune mélodie')], 0, tt('Le maâlem gnawa, le griot ou le pasteur gospel lancent un appel ; le chœur répond.')]],
    ['tern', '🔁', tt('Binaire ou ternaire ?'), tt("Chaque temps peut se couper en deux (binaire : « 1-et, 2-et ») ou en trois (ternaire : « 1-et-a, 2-et-a »). Le ternaire balance, comme le 12/8 du gnawa ou du blues ; le binaire est plus carré, comme la samba ou le reggae."), [['bin', tt('Entendre du binaire')], ['ter', tt('Entendre du ternaire')]],
      [tt('Un rythme ternaire coupe chaque temps en…'), [tt('trois'), tt('deux'), tt('quatre')], 0, tt('Ternaire = trois. Le 6/8 et le 12/8 sont ternaires.')]],
    ['fam', '🎻', tt("Les familles d'instruments"), tt("Les cordes peuvent être pincées (guitare, kora), frottées (violon) ou frappées (piano). Les vents se jouent avec le souffle (flûte, clarinette, trompette). Les percussions se frappent ou se secouent. Les lamellophones, comme la mbira, ont des lamelles qu'on pince avec les pouces."), [['cordes', tt('Cordes')], ['vents', tt('Vents')], ['perc', tt('Percussions')], ['lames', tt('Lamellophones')]],
      [tt('La mbira et la kalimba sont des…'), [tt('lamellophones'), tt('cuivres'), tt('cordes frottées')], 0, tt('On pince leurs lamelles de métal avec les pouces.')]],
    ['qt', '🎚', tt('Les quarts de ton'), tt("Entre deux touches voisines d'un piano, il y a un demi-ton. Beaucoup de musiques du Maghreb, du Moyen-Orient et de Turquie utilisent des notes placées entre les deux : des quarts de ton. C'est ce qui donne leur couleur aux maqâms."), [['qt', tt('Mi, puis mi un quart de ton plus bas')]],
      [tt("Où entend-on souvent des quarts de ton ?"), [tt('Dans la musique arabe et turque'), tt('Dans le rock américain'), tt('Dans la valse viennoise')], 0, tt('Les maqâms arabes et turcs utilisent des notes « entre les touches ».')]],
    ['poly', '🥁', tt('La polyrythmie'), tt("La polyrythmie, c'est jouer plusieurs rythmes différents en même temps. Le plus célèbre : « trois contre deux », trois frappes régulières pendant que l'autre musicien en joue deux. On l'entend partout en Afrique de l'Ouest, à Cuba et au Brésil."), [['p3', tt('Trois')], ['p2', tt('Deux')], ['p32', tt('Trois contre deux')]],
      [tt('« Poly » veut dire…'), [tt('plusieurs'), tt('rapide'), tt('grave')], 0, tt("La polyrythmie superpose plusieurs rythmes.")]]
  ];
  async function lessonPlay(k) {
    const NEED = { bin: ['kit', 'shaker'], ter: ['kit', 'shaker'], cordes: ['nylon', 'violin', 'piano'], vents: ['flute', 'clarinet', 'trumpet'], perc: ['conga', 'darbuka', 'claves', 'cowbell'], lames: ['mbira', 'kalimba', 'balafon'], qt: ['violin'], p3: ['claves'], p2: ['conga'], p32: ['claves', 'conga'] };
    if (!NEED[k]) return lexPlay(k);
    startAudio(); try { await Promise.all(NEED[k].map(i => engine.load(i))); } catch (e) { loadFail(e); return; }
    const t0 = engine.ctx.currentTime + .1, N = (i, n, t, d, v) => engine.note(i, noteToMidi(n), t, d, v, engine.bus, .15, false);
    if (k === 'bin' || k === 'ter') { const div = k === 'bin' ? 2 : 3, b = .62; for (let i = 0; i < 6; i++) { playSample('kit', 'kick', .9, 0, t0 + i * b); for (let j = 0; j < div; j++) playSample('shaker', j ? 'up' : 'down', j ? .45 : .8, 0, t0 + i * b + j * b / div); } }
    if (k === 'cordes') { ['E3', 'A3', 'D4', 'G4'].forEach((n, i) => N('nylon', n, t0 + i * .3, .8, .7)); ['A4', 'C5', 'E5'].forEach((n, i) => N('violin', n, t0 + 1.6 + i * .45, .42, .5)); ['C4', 'E4', 'G4', 'C5'].forEach((n, i) => N('piano', n, t0 + 3.2 + i * .3, .8, .6)); }
    if (k === 'vents') { ['C5', 'E5', 'G5'].forEach((n, i) => N('flute', n, t0 + i * .42, .38, .5)); ['C4', 'E4', 'G4'].forEach((n, i) => N('clarinet', n, t0 + 1.5 + i * .42, .38, .5)); ['C4', 'E4', 'G4'].forEach((n, i) => N('trumpet', n, t0 + 3 + i * .42, .38, .45)); }
    if (k === 'perc') { ['open', 'mute', 'open', 'tumba'].forEach((x, i) => playSample('conga', x, .8, 0, t0 + i * .3)); ['1h', '3h', '3s', '1h'].forEach((x, i) => playSample('darbuka', x, .8, 0, t0 + 1.4 + i * .3)); for (let i = 0; i < 4; i++) playSample('claves', 'a', .8, 0, t0 + 2.8 + i * .3); for (let i = 0; i < 4; i++) playSample('cowbell', 'open', .7, 0, t0 + 4.2 + i * .3); }
    if (k === 'lames') { ['B3', 'D#4', 'F#4', 'B4'].forEach((n, i) => N('mbira', n, t0 + i * .3, 1, .7)); ['B3', 'D#4', 'F#4', 'B4'].forEach((n, i) => N('kalimba', n, t0 + 1.5 + i * .3, 1, .7)); ['C4', 'D4', 'E4', 'G4'].forEach((n, i) => N('balafon', n, t0 + 3 + i * .3, 1, .7)); }
    if (k === 'qt') { ['D5', 'E5', 'F5', 'E5', 'D5'].forEach((n, i) => N('violin', n, t0 + i * .45, .42, .5)); ['D5', 'E5<', 'F5', 'E5<', 'D5'].forEach((n, i) => N('violin', n, t0 + 2.6 + i * .45, .42, .5)); }
    const bar = 1.5;
    if (k === 'p3' || k === 'p32') for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) playSample('claves', 'a', i ? .6 : .9, 0, t0 + r * bar + i * bar / 3);
    if (k === 'p2' || k === 'p32') for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) playSample('conga', i ? 'mute' : 'open', i ? .6 : .9, 0, t0 + r * bar + i * bar / 2);
  }

  // --- dates d'apparition (approximatives) pour l'exercice de chronologie
  const YEAR = { baroque: 1680, valse: 1830, polka: 1835, tango: 1880, ragtime: 1897, jazz: 1905, samba: 1917, highlife: 1920, rebetiko: 1922, country: 1925, rumba: 1945, marrabenta: 1945, rocknroll: 1954,
    bossa: 1958, ska: 1960, mbaqanga: 1962, funk: 1965, ethiojazz: 1966, reggae: 1968, afrobeat: 1970, hiphop: 1973, mbalax: 1977, sambareggae: 1985, zouglou: 1990, coupedecale: 2002 };
  const SKILLS = { oreille: tt('Oreille'), geo: tt('Géographie'), inst: tt('Instruments'), rythme: tt('Rythme'), culture: tt('Culture') };
  const EXOS = [
    ['ear', '🎧', tt('Reconnaître à l\'oreille'), tt('Une musique joue : laquelle est-ce ?')],
    ['where', '🌍', tt("D'où vient cette musique ?"), tt('Écoutez, puis trouvez la région du monde.')],
    ['solo', '🎻', tt('Quel instrument joue seul ?'), tt('Un seul instrument joue : reconnaissez-le.')],
    ['bt', '🔁', tt('Binaire ou ternaire ?'), tt('Écoutez la pulsation et sa division.')],
    ['tap', '👆', tt('Tapez le tempo'), tt('Tapez en rythme sur le bouton : votre tempo est mesuré.')],
    ['match', '🧩', tt('Associer'), tt('Reliez chaque musique à son pays.')],
    ['order', '📅', tt('Remettre dans l\'ordre'), tt("Classez les musiques de la plus ancienne à la plus récente.")],
    ['vf', '✔', tt('Vrai ou faux'), tt('Une affirmation sur une musique : vraie ou fausse ?')],
    ['quiz', '📖', tt('Culture musicale'), tt('Questions sur les traditions, les instruments et les notions.')]
  ];
  const CULTURE = [
    [tt('Quel instrument a 21 cordes ?'), [tt('La kora'), tt("L'oud"), tt('Le guembri')], 0, tt('La kora, harpe-luth des griots mandingues, a 21 cordes.')],
    [tt('Combien de temps compte le cycle du tintal indien ?'), ['16', '8', '12'], 0, tt('Le tintal compte seize temps, « parlés » par le joueur de tabla.')],
    [tt('Combien de temps compte le compás de la bulería ?'), ['12', '4', '7'], 0, tt('Un cycle de douze temps, avec des accents sur 12, 3, 6, 8 et 10.')],
    [tt('Où est né le tango ?'), [tt('Dans le Río de la Plata (Buenos Aires, Montevideo)'), tt('En Espagne'), tt('Au Japon')], 0, tt('Dans les faubourgs portuaires du Río de la Plata, vers 1880.')],
    [tt('Que montre la projection Equal Earth ?'), [tt('La vraie surface des continents'), tt('Les fuseaux horaires'), tt('Le relief des montagnes')], 0, tt("Les surfaces sont justes : l'Afrique y retrouve sa vraie taille.")],
    [tt('Le yidaki (didgeridoo) est fait…'), [tt("d'un tronc d'eucalyptus creusé par les termites"), tt('de bambou'), tt('de métal')], 0, tt('Les termites creusent le tronc, les Yolngu le transforment en instrument.')],
    [tt('Quel genre est né en ralentissant le ska ?'), [tt('Le reggae'), tt('Le tango'), tt('Le qawwali')], 0, tt('Le ska accéléré a d\'abord ralenti en rocksteady, puis en reggae.')],
    [tt('La musique qawwali est liée à…'), [tt('la mystique soufie'), tt('la danse de salon'), tt('les fanfares militaires')], 0, tt('Le qawwali est le chant de dévotion des soufis, au Pakistan et en Inde.')],
    [tt('Le zouglou est né…'), [tt("dans les cités universitaires d'Abidjan"), tt('à Paris'), tt('à Lagos')], 0, tt('À Yopougon, vers 1990, chez des étudiants qui racontaient leur quotidien.')],
    [tt('Le balafon est un…'), [tt('xylophone à calebasses'), tt('tambour parlant'), tt('luth à trois cordes')], 0, tt('Ses lames de bois sont posées sur des calebasses qui amplifient le son.')],
    [tt('Que veut dire « samulnori » en coréen ?'), [tt('Le jeu des quatre objets'), tt('La fête des moissons'), tt('Le chant du soir')], 0, tt('Deux gongs et deux tambours : tonnerre, vent, pluie et nuages.')],
    [tt('Quel instrument marque le deuxième temps de la samba ?'), [tt('Le surdo'), tt('Le cavaquinho'), tt("L'agogô")], 0, tt('Le gros tambour surdo appuie sur le 2, ce qui fait balancer la samba.')]
  ].concat(Object.values(EXQ).flat().map(q => [q[0], q[1], q[2], q[3]]));

  // --- état de l'Académie
  const AC = state.ac = Object.assign({ box: {}, due: {}, sess: 0, stats: {}, days: [], lessons: [], best: 0, sessions: 0 }, (() => { try { return JSON.parse(localStorage.getItem('atlas-acad') || '{}'); } catch (e) { return {}; } })());
  const saveAC = () => { try { localStorage.setItem('atlas-acad', JSON.stringify(AC)); } catch (e) { } };
  const mastery = ids => ids.length ? ids.reduce((s, id) => s + (AC.box[id] || 0), 0) / (5 * ids.length) : 0;
  const pct = x => Math.round(x * 100) + ' %';
  const firstSentence = s => { const m = /^(.+?[.!?。！？])(\s|$)/.exec(s || ''); return m ? m[1] : s; };
  const today = () => new Date().toISOString().slice(0, 10);
  function streak() { const d = new Set(AC.days); let n = 0, t = new Date(); while (d.has(t.toISOString().slice(0, 10))) { n++; t = new Date(t - 864e5); } return n; }
  const pool = n => { const f = GENRES.filter(g => state.found.has(g.id)); return shuffle((f.length >= 8 ? f.concat(shuffle(GENRES.slice()).slice(0, 6)) : GENRES.slice())).filter((g, i, a) => a.indexOf(g) === i).slice(0, n); };
  const distract = (good, cands, k) => { const o = shuffle([good, ...shuffle(cands.filter(x => x !== good)).filter((x, i, a) => a.indexOf(x) === i).slice(0, k)]); return [o, o.indexOf(good)]; };
  const ctx = g => tt('C\'était « {g} » ({p}, {c}).', { g: g.name, p: g.place, c: g.country });

  // --- fabrique de questions
  function makeQ(type, g) {
    g = g || pool(1)[0];
    if (type === 'ear') { const [o, c] = distract(g.name, GENRES.filter(x => x !== g).map(x => x.name), 3); return { type, skill: 'oreille', gid: g.id, q: tt('Quelle musique entendez-vous ?'), o, c, audio: { g }, ex: ctx(g) + ' ' + firstSentence(g.blurb) }; }
    if (type === 'where') { const r = regById[g.region], [o, c] = distract(r.name, REGIONS.map(x => x.name), 3); return { type, skill: 'geo', gid: g.id, q: tt("De quelle région du monde vient cette musique ?"), o, c, audio: { g }, ex: ctx(g) }; }
    if (type === 'solo') {
      const groups = []; g.tracks.forEach((t, i) => { const T = tradOf(t); let G = groups.find(x => x.name === T.name); if (!G) { G = { name: T.name, ids: [] }; groups.push(G); } G.ids.push(i); });
      const G = groups[Math.floor(Math.random() * groups.length)], all = GENRES.flatMap(x => x.tracks.map(t => tradOf(t).name)).filter(n => !groups.some(x => x.name === n));
      const [o, c] = distract(G.name, groups.map(x => x.name).filter(n => n !== G.name).concat(shuffle(all)), 3);
      return { type, skill: 'inst', gid: g.id, q: tt('Un seul instrument joue. Lequel ?'), o, c, audio: { g, pr: 'solo:' + G.ids.join('.') }, ex: tt('C\'était : {i}, dans « {g} ».', { i: G.name, g: g.name }) };
    }
    if (type === 'bt') { const ter = g.div === 3; return { type, skill: 'rythme', gid: g.id, q: tt('Ce rythme est-il binaire ou ternaire ?'), o: [tt('Binaire (temps coupé en 2)'), tt('Ternaire (temps coupé en 3)')], c: ter ? 1 : 0, audio: { g, pr: hasPerc(g) ? 'rythme' : 'tout' }, ex: tt('« {g} » est en {m} : {k}.', { g: g.name, m: g.meter, k: ter ? tt('ternaire') : tt('binaire') }) }; }
    if (type === 'tap') return { type, skill: 'rythme', gid: g.id, q: tt('Tapez sur le bouton à chaque battement, au moins 8 fois.'), audio: { g }, taps: [] };
    if (type === 'match') { const gs = []; for (const x of shuffle(GENRES.slice())) if (gs.length < 4 && !gs.some(y => y.country === x.country)) gs.push(x); return { type, skill: 'geo', gs, right: shuffle(gs.map(x => x.country)), done: [], err: 0, sel: null }; }
    if (type === 'order') { const gs = []; for (const id of shuffle(Object.keys(YEAR))) if (gs.length < 4 && gs.every(x => Math.abs(YEAR[x.id] - YEAR[id]) >= 8)) gs.push(byId[id]); return { type, skill: 'culture', gs: shuffle(gs), picked: [] }; }
    if (type === 'vf') {
      const kind = Math.floor(Math.random() * 3), truth = Math.random() < .5, other = shuffle(GENRES.filter(x => x.region !== g.region))[0];
      let stmt, ex;
      if (kind === 0) { stmt = tt('« {g} » vient de ce pays : {c}.', { g: g.name, c: truth ? g.country : other.country }); ex = ctx(g); }
      else if (kind === 1) { const m = truth ? g.meter : shuffle(GENRES.map(x => x.meter).filter(x => x !== g.meter))[0]; stmt = tt('« {g} » a cette mesure : {m}.', { g: g.name, m }); ex = tt('« {g} » est en {m}.', { g: g.name, m: g.meter }); }
      else { const mine = g.tracks.map(t => tradOf(t).name), x = truth ? mine[Math.floor(Math.random() * mine.length)] : shuffle(GENRES.flatMap(y => y.tracks.map(t => tradOf(t).name)).filter(n => !mine.includes(n)))[0]; stmt = tt('On entend cet instrument dans « {g} » : {i}.', { g: g.name, i: x }); ex = tt('Dans « {g} », on entend : {l}.', { g: g.name, l: [...new Set(mine)].join(SEP) }); }
      return { type, skill: kind === 2 ? 'inst' : kind === 1 ? 'rythme' : 'geo', gid: g.id, q: stmt, o: [tt('Vrai'), tt('Faux')], c: truth ? 0 : 1, ex };
    }
    if (type === 'quiz') { const k = CULTURE[Math.floor(Math.random() * CULTURE.length)], o = k[1].map((x, i) => [x, i]); shuffle(o); return { type, skill: 'culture', q: k[0], o: o.map(x => x[0]), c: o.findIndex(x => x[1] === k[2]), ex: k[3] }; }
  }
  const MIX = ['ear', 'where', 'solo', 'bt', 'vf', 'quiz', 'ear', 'match', 'tap', 'order'];
  function startSession(kind, focus) {
    startAudio(); closeTalk(); let qs;
    if (kind === 'mix') qs = shuffle(MIX.slice()).map(t => makeQ(t));
    else if (kind === 'revise') {
      const seen = GENRES.filter(g => AC.box[g.id] != null), due = seen.filter(g => (AC.due[g.id] || 0) <= AC.sess).sort((a, b) => (AC.box[a.id] || 0) - (AC.box[b.id] || 0));
      const gs = (due.length ? due : pool(8)).slice(0, 8); while (gs.length < 8) gs.push(pool(1)[0]);
      qs = gs.map((g, i) => makeQ(['ear', 'where', 'solo', 'vf', 'bt'][i % 5], g));
    } else if (kind === 'focus') { const g = byId[focus]; qs = ['ear', 'where', 'solo', 'vf', 'bt'].map(t => makeQ(t, g)); }
    else qs = Array.from({ length: kind === 'match' || kind === 'order' || kind === 'tap' ? 4 : 8 }, () => makeQ(kind));
    state.acad = { kind, qs, i: 0, ok: 0, streak: 0, best: 0, xp: 0, wrong: [], res: {} };
    AC.sess++; renderQ();
  }
  function playQ(q) { state.acadPlay = q && q.audio ? { g: q.audio.g, pr: q.audio.pr || 'tout' } : null; if (q && q.audio && engine) engine.ensure(q.audio.g).catch(loadFail); }
  function head(A) { return `<div class="ac-top"><div class="ac-bar"><i style="width:${100 * A.i / A.qs.length}%"></i></div><span>${tt('Question {i}/{n}', { i: Math.min(A.i + 1, A.qs.length), n: A.qs.length })} · ${tt('{n} justes', { n: A.ok })}${A.streak > 1 ? ' · 🔥 ' + A.streak : ''}</span></div>`; }
  function renderQ() {
    const A = state.acad, el = $('#acBody'); if (!A) return;
    if (A.i >= A.qs.length) return endSession();
    const q = A.qs[A.i]; playQ(q); A.answered = false;
    const audioBar = q.audio ? `<div class="ac-audio"><span class="ac-eq"><i></i><i></i><i></i><i></i></span>${tt('La musique joue')} <button data-ac="replay">${tt('Réécouter')}</button><button data-ac="mute">${tt('Couper le son')}</button></div>` : '';
    let body = '';
    if (q.type === 'tap') body = `<h3>${q.q}</h3>${audioBar}<button class="ac-tap" data-ac="tap">${tt('TAP')}</button><p class="ac-tapn">${tt('{n} frappes', { n: 0 })}</p>`;
    else if (q.type === 'match') body = `<h3>${tt('Reliez chaque musique à son pays : cliquez une musique, puis son pays.')}</h3><div class="ac-match"><div>${q.gs.map((g, i) => `<button data-ml="${i}">${g.name}</button>`).join('')}</div><div>${q.right.map((c, i) => `<button data-mr="${i}">${c}</button>`).join('')}</div></div>`;
    else if (q.type === 'order') body = `<h3>${tt('Cliquez les musiques de la plus ancienne à la plus récente.')}</h3><div class="ac-order">${q.gs.map((g, i) => `<button data-or="${i}"><b></b>${g.name}<small>${g.place}</small></button>`).join('')}</div>`;
    else body = `<h3>${q.q}</h3>${audioBar}<div class="ex-opts">${q.o.map((x, i) => `<button data-aa="${i}">${x}</button>`).join('')}</div>`;
    el.innerHTML = head(A) + `<div class="ac-q"><span class="ac-skill">${SKILLS[q.skill]}</span>${body}</div><div id="acFb"></div>`;
  }
  function feedback(good, text, q) {
    const A = state.acad; A.answered = true; A.ok += good ? 1 : 0; A.streak = good ? A.streak + 1 : 0; A.best = Math.max(A.best, A.streak);
    const st = AC.stats[q.skill] || (AC.stats[q.skill] = [0, 0]); st[1]++; if (good) st[0]++;
    if (q.gid) { const b = AC.box[q.gid] || 0; AC.box[q.gid] = good ? Math.min(5, b + 1) : Math.max(0, b - 1); AC.due[q.gid] = AC.sess + (good ? Math.pow(2, AC.box[q.gid]) : 1); }
    if (!good) A.wrong.push({ q: q.q || SKILLS[q.skill], ex: text });
    const gain = good ? 10 + 2 * Math.min(A.streak, 5) : 0; A.xp += gain; saveAC();
    sfx(good ? 'stamp' : 'miss');
    $('#acFb').innerHTML = `<div class="ac-fb ${good ? 'ok' : 'ko'}"><b>${good ? (A.streak >= 3 ? tt('Excellent ! Série de {n}.', { n: A.streak }) : tt('Bonne réponse !')) : tt('Pas tout à fait.')}</b><p>${text || ''}</p><button class="go" data-ac="next">${A.i + 1 >= A.qs.length ? tt('Voir le résultat') : tt('Question suivante')}</button></div>`;
    $('#acFb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function endSession() {
    const A = state.acad, el = $('#acBody'), n = A.qs.length, r = A.ok / n; state.acadPlay = null;
    if (!AC.days.includes(today())) AC.days.push(today()); AC.sessions++; AC.best = Math.max(AC.best, A.best); saveAC(); addXP(A.xp + (r >= .8 ? 50 : 0)); checkBadges();
    el.innerHTML = `<div class="ac-end"><div class="ac-ring" style="--p:${r}"><b>${A.ok}/${n}</b></div><h3>${r >= .8 ? tt('Bravo, vous maîtrisez !') : r >= .5 ? tt('Bien joué, continuez !') : tt('On apprend en se trompant : réessayez.')}</h3>
      <p>${tt('+{xp} XP · meilleure série : {s} · série de jours : {d}', { xp: A.xp + (r >= .8 ? 50 : 0), s: A.best, d: streak() })}</p>
      ${A.wrong.length ? `<div class="ac-wrong"><h4>${tt('À retenir')}</h4>${A.wrong.map(w => `<p><b>${w.q}</b><br>${w.ex}</p>`).join('')}</div>` : ''}
      <div class="ac-btns"><button class="go" data-ac="again">${tt('Recommencer')}</button><button class="x" data-tab="train">${tt('Autres exercices')}</button><button class="x" data-tab="prog">${tt('Voir mes progrès')}</button></div></div>`;
    state.acad = null;
  }

  // --- onglets
  let acTab = 'lessons';
  function openAcad(tab, first) { acTab = tab || acTab; state.acadOpen = true; closeTalk(); $('#acadD').hidden = false; $('#acFirst').hidden = !first; renderTab(); }
  function closeAcad() { state.acadOpen = false; $('#acadD').hidden = true; state.acad = null; state.acadPlay = null; cardKey = ''; }
  function renderTab() {
    document.querySelectorAll('#acTabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === acTab));
    const el = $('#acBody'); state.acad = null; state.acadPlay = null;
    if (acTab === 'lessons') el.innerHTML = `<p class="ac-lead">${tt('Huit leçons courtes. Écoutez les exemples, puis répondez à la question pour valider la leçon.')}</p><div class="lexg">${LESSONS.map(l => { const done = AC.lessons.includes(l[0]); return `<div class="lex${done ? ' done' : ''}" data-les="${l[0]}"><div class="lex-h"><span>${l[1]}</span><b>${l[2]}</b>${done ? '<em>✓</em>' : ''}</div><p>${l[3]}</p><div class="lex-b">${l[4].map(a => `<button data-lex="${a[0]}">▶ ${a[1]}</button>`).join('')}</div><div class="lex-q"><b>${l[5][0]}</b>${l[5][1].map((o, i) => `<button data-lq="${l[0]}|${i}">${o}</button>`).join('')}<p class="lex-fb"></p></div></div>`; }).join('')}</div>`;
    if (acTab === 'train') el.innerHTML = `<p class="ac-lead">${tt('Choisissez un exercice, ou lancez un mélange de dix questions.')}</p><button class="go ac-mix" data-start="mix">🎲 ${tt('Mélange de 10 questions')}</button><div class="ac-grid">${EXOS.map(e => `<button data-start="${e[0]}"><span>${e[1]}</span><b>${e[2]}</b><small>${e[3]}</small></button>`).join('')}</div>`;
    if (acTab === 'review') { const seen = GENRES.filter(g => AC.box[g.id] != null), due = seen.filter(g => (AC.due[g.id] || 0) <= AC.sess); el.innerHTML = `<div class="ac-card"><h3>${tt('Révision espacée')}</h3><p>${tt("Chaque musique a une boîte de 0 à 5. Une bonne réponse la fait monter et l'éloigne dans le temps ; une erreur la fait redescendre et la ramène vite. Ainsi, vous revoyez surtout ce que vous oubliez.")}</p><div class="ac-boxes">${[0, 1, 2, 3, 4, 5].map(b => `<div><b>${seen.filter(g => (AC.box[g.id] || 0) === b).length}</b><small>${tt('boîte {b}', { b })}</small></div>`).join('')}</div><p><b>${ttp('{n} musique à revoir aujourd\'hui.', '{n} musiques à revoir aujourd\'hui.', due.length)}</b></p><button class="go" data-start="revise">${tt('Lancer la révision')}</button></div>`; }
    if (acTab === 'prog') renderProg(el);
    if (acTab === 'dipl') renderDipl(el);
  }
  function renderProg(el) {
    const all = GENRES.map(g => g.id), weak = GENRES.filter(g => AC.box[g.id] != null && AC.box[g.id] <= 1).slice(0, 6);
    el.innerHTML = `<div class="ac-kpis"><div><b>${pct(mastery(all))}</b><small>${tt('maîtrise globale')}</small></div><div><b>${AC.lessons.length}/8</b><small>${tt('leçons validées')}</small></div><div><b>${AC.sessions}</b><small>${tt('séances')}</small></div><div><b>🔥 ${streak()}</b><small>${tt('jours de suite')}</small></div></div>
      <h4>${tt('Par compétence')}</h4><div class="ac-bars">${Object.keys(SKILLS).map(k => { const s = AC.stats[k] || [0, 0], v = s[1] ? s[0] / s[1] : 0; return `<div><span>${SKILLS[k]}</span><i><em style="width:${100 * v}%"></em></i><b>${s[1] ? pct(v) : '—'}</b></div>`; }).join('')}</div>
      <h4>${tt('Par région')}</h4><div class="ac-bars">${REGIONS.map(r => { const v = mastery(r.ids); return `<div><span>${r.name}</span><i><em style="width:${100 * v}%;background:${r.color}"></em></i><b>${pct(v)}</b></div>`; }).join('')}</div>
      <h4>${tt('À retravailler')}</h4>${weak.length ? `<div class="near">${weak.map(g => `<button data-start="focus" data-g="${g.id}"><span class="arrow">↻</span><span><b>${g.name}</b><small>${g.place} · ${tt('boîte {b}', { b: AC.box[g.id] || 0 })}</small></span></button>`).join('')}</div>` : `<p class="note">${tt('Rien pour le moment. Faites quelques exercices, et vos points faibles apparaîtront ici.')}</p>`}`;
  }
  const LEVELS = [
    ['bronze', tt('Bronze'), tt('Apprenti des musiques du monde'), [[() => AC.lessons.length >= 4, tt('4 leçons validées')], [() => AC.sessions >= 3, tt('3 séances d\'entraînement')]]],
    ['argent', tt('Argent'), tt('Voyageur mélomane'), [[() => AC.lessons.length >= 8, tt('Les 8 leçons validées')], [() => mastery(GENRES.map(g => g.id)) >= .3, tt('30 % de maîtrise globale')], [() => state.visas.size >= 3, tt('3 visas')]]],
    ['or', tt('Or'), tt('Ethnomusicologue en herbe'), [[() => mastery(GENRES.map(g => g.id)) >= .6, tt('60 % de maîtrise globale')], [() => state.visas.size >= 8, tt('8 visas')], [() => Object.values(AC.stats).every(s => s[1] >= 5 && s[0] / s[1] >= .7) && Object.keys(AC.stats).length >= 5, tt('70 % de réussite dans chaque compétence')]]]
  ];
  function renderDipl(el) {
    let got = null; for (const L of LEVELS) if (L[3].every(c => c[0]())) got = L;
    el.innerHTML = `<div class="ac-levels">${LEVELS.map(L => `<div class="ac-lvl ${L[0]}${L[3].every(c => c[0]()) ? ' ok' : ''}"><b>${L[1]}</b><small>${L[2]}</small><ul>${L[3].map(c => `<li class="${c[0]() ? 'ok' : ''}">${c[0]() ? '✓' : '○'} ${c[1]}</li>`).join('')}</ul></div>`).join('')}</div>
      ${got ? `<div class="cert ${got[0]}" id="cert"><small>${tt('Atlas Sonore · Académie des musiques du monde')}</small><h2>${tt('Diplôme')}</h2><p>${tt('décerné à')}</p><h3>${state.avatar.name || tt('Voyageur')}</h3><p>${tt('pour avoir obtenu le niveau')} <b>${got[1]}</b> : ${got[2]}.</p>
        <div class="cert-stats"><span>${tt('{n} musiques découvertes', { n: state.found.size })}</span><span>${tt('{n} visas', { n: state.visas.size })}</span><span>${tt('maîtrise {p}', { p: pct(mastery(GENRES.map(g => g.id))) })}</span></div>
        <div class="cert-foot"><span>${new Date().toLocaleDateString(I18.locale, { day: 'numeric', month: 'long', year: 'numeric' })}</span><span class="sig">${AVATAR.svg(state.guide.cfg, { size: 44, portrait: true })}<em>${state.guide.name}</em></span></div></div><button class="x" data-ac="print">${tt('Imprimer le diplôme')}</button>`
        : `<p class="note">${tt('Remplissez les conditions du niveau Bronze pour recevoir votre premier diplôme.')}</p>`}`;
  }

  // --- clics dans l'Académie
  $('#acTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { acTab = b.dataset.tab; renderTab(); } });
  $('#acBody').addEventListener('click', e => {
    const tb = e.target.closest('[data-tab]'); if (tb) { acTab = tb.dataset.tab; renderTab(); return; }
    const lx = e.target.closest('[data-lex]'); if (lx) { lessonPlay(lx.dataset.lex); return; }
    const lq = e.target.closest('[data-lq]');
    if (lq) { const [id, i] = lq.dataset.lq.split('|'), L = LESSONS.find(l => l[0] === id), good = +i === L[5][2], box = lq.closest('.lex'); box.querySelectorAll('[data-lq]').forEach((b, j) => { b.classList.toggle('good', j === L[5][2] && good); b.classList.toggle('bad', b === lq && !good); }); box.querySelector('.lex-fb').textContent = good ? '✓ ' + L[5][3] : tt('Pas tout à fait. Réécoutez les exemples, puis réessayez.'); if (good && !AC.lessons.includes(id)) { AC.lessons.push(id); saveAC(); addXP(40); sfx('stamp'); box.classList.add('done'); } return; }
    const st = e.target.closest('[data-start]'); if (st) { startSession(st.dataset.start, st.dataset.g); return; }
    const A = state.acad, ac = e.target.closest('[data-ac]');
    if (ac) {
      const k = ac.dataset.ac;
      if (k === 'next') { A.i++; renderQ(); } if (k === 'again') startSession(state.lastKind || 'mix');
      if (k === 'replay' && A) { const q = A.qs[A.i]; state.acadPlay = null; if (engine && engine.players[q.audio.g.id]) engine.players[q.audio.g.id].stop(); setTimeout(() => playQ(q), 250); }
      if (k === 'mute') state.acadPlay = null;
      if (k === 'print') { try { document.body.classList.add('printing'); window.print(); } catch (x) { toast(tt("L'impression n'est pas possible ici : ouvrez le fichier téléchargé.")); } setTimeout(() => document.body.classList.remove('printing'), 500); }
      if (k === 'tap' && A && !A.answered) {
        const q = A.qs[A.i], now = performance.now(); q.taps.push(now); ac.classList.add('hit'); setTimeout(() => ac.classList.remove('hit'), 90);
        $('#acBody .ac-tapn').textContent = tt('{n} frappes', { n: q.taps.length });
        if (q.taps.length >= 9) {
          const d = q.taps.slice(1).map((t, i) => t - q.taps[i]).sort((a, b) => a - b), med = d[Math.floor(d.length / 2)], bpm = 60000 / med, g = q.audio.g;
          const err = Math.min(...[1, .5, 2, 1 / 3, 3].map(k2 => Math.abs(bpm * k2 / g.bpm - 1)));
          feedback(err <= .1, tt('Vous avez tapé à {b} battements par minute ; « {g} » est à {t}. {v}', { b: Math.round(bpm), g: g.name, t: g.bpm, v: err <= .05 ? tt('Précision remarquable !') : err <= .1 ? tt('Très proche.') : tt('Écoutez la grosse caisse ou le tambour grave : ils marquent souvent le battement.') }), q);
        }
      }
      return;
    }
    if (!A || A.answered) return; const q = A.qs[A.i];
    const aa = e.target.closest('[data-aa]');
    if (aa) { const i = +aa.dataset.aa, good = i === q.c; $('#acBody').querySelectorAll('[data-aa]').forEach((b, j) => { b.disabled = true; b.classList.toggle('good', j === q.c); b.classList.toggle('bad', j === i && !good); }); feedback(good, q.ex, q); return; }
    const ml = e.target.closest('[data-ml]'), mr = e.target.closest('[data-mr]');
    if (ml && !ml.disabled) { q.sel = +ml.dataset.ml; $('#acBody').querySelectorAll('[data-ml]').forEach(b => b.classList.toggle('sel', b === ml)); return; }
    if (mr && !mr.disabled && q.sel != null) {
      const g = q.gs[q.sel], good = q.right[+mr.dataset.mr] === g.country;
      if (good) { mr.disabled = true; mr.classList.add('good'); const l = $(`#acBody [data-ml="${q.sel}"]`); l.disabled = true; l.classList.remove('sel'); l.classList.add('good'); q.done.push(q.sel); q.sel = null; }
      else { q.err++; mr.classList.add('bad'); setTimeout(() => mr.classList.remove('bad'), 500); sfx('miss'); }
      if (q.done.length === q.gs.length) feedback(q.err <= 1, q.gs.map(x => `${x.name} → ${x.country}`).join(' · ') + (q.err ? ' · ' + ttp('{n} erreur', '{n} erreurs', q.err) : ''), q);
      return;
    }
    const or = e.target.closest('[data-or]');
    if (or && !or.disabled) {
      q.picked.push(+or.dataset.or); or.disabled = true; or.querySelector('b').textContent = q.picked.length;
      if (q.picked.length === q.gs.length) {
        const right = q.gs.map((g, i) => i).sort((a, b) => YEAR[q.gs[a].id] - YEAR[q.gs[b].id]), good = right.every((x, i) => x === q.picked[i]);
        $('#acBody').querySelectorAll('[data-or]').forEach((b, i) => { b.classList.add(right.indexOf(i) === q.picked.indexOf(i) ? 'good' : 'bad'); b.querySelector('small').textContent = '≈ ' + YEAR[q.gs[i].id]; });
        feedback(good, right.map(i => `${q.gs[i].name} (≈ ${YEAR[q.gs[i].id]})`).join(' → '), q);
      }
    }
  });
  $('#acadD').addEventListener('click', e => { if (e.target.id === 'acadD' || e.target.closest('[data-close]')) closeAcad(); });
  $('#acGo').addEventListener('click', () => { closeAcad(); guideSay('lex', tt("Tu peux revenir à l'Académie quand tu veux : leçons, exercices, révisions et diplôme t'y attendent. Maintenant, choisis une région sur la carte !"), true); });
  document.addEventListener('keydown', e => { if (e.code === 'Space' && !$('#acadD').hidden && $('#acBody .ac-tap')) { e.preventDefault(); $('#acBody .ac-tap').click(); } });
  const _start = startSession; startSession = (k, f) => { state.lastKind = k === 'focus' ? 'mix' : k; _start(k, f); };

  // ───────────────────────── boucle
  const tmp = new THREE.Vector3(), camDir = new THREE.Vector3();
  let lastMix = 0, lastHud = 0, prev = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - prev); prev = now;
    if (now - lastHud > 220) { lastHud = now; hudTick(); }
    if (now - lastMix > 110) { lastMix = now; mixTick(); }
    vizTick();
    quizFrame(now); guideTick(now);
    if (state.mode === 'region') { regionTick(dt, now); drawRegion(now); }
    else if (!document.hidden) {
      flightTick(now); atmoMat.uniforms.beat.value = bass; atmo.scale.setScalar(1 + bass * .035);
      if (state.fly && !(state.flight && now >= state.flight.t0)) {
        const f = state.fly, u = clamp((now - f.t0) / f.dur, 0, 1), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        state.lat = f.la0 + (f.la1 - f.la0) * e; state.lon = f.lo0 + (f.lo1 - f.lo0) * e; state.dist = f.d0 + (f.d1 - f.d0) * e + Math.sin(Math.PI * u) * f.bump; if (u >= 1) state.fly = null;
      } else if (!state.flight) {
        const k = degPerPx() * dt * .5;
        if (keys.has('ArrowLeft')) state.lon -= k; if (keys.has('ArrowRight')) state.lon += k; if (keys.has('ArrowUp')) state.lat += k; if (keys.has('ArrowDown')) state.lat -= k;
        if (!ptrs.size && (Math.abs(state.vLat) + Math.abs(state.vLon) > .002)) { state.lat += state.vLat; state.lon += state.vLon; state.vLat *= .93; state.vLon *= .93; }
        state.lat = clamp(state.lat, -84, 84);
      }
      camera.position.copy(vec(state.lat, state.lon, state.dist)); camera.lookAt(0, 0, 0); camDir.copy(camera.position).normalize();
      const placed = [];
      for (const r of REGIONS) {
        const m = markers[r.id], sel = r.id === state.sel && !state.quiz;
        m.outline.material.opacity = sel ? 1 : .75;
        const qz = state.quiz; let show = m.p.dot(camDir) > .15 && (!qz || qz.mode === 'easy' || (qz.mode === 'normal' && state.hoverReg === r.id));   // face cachée : on ne calcule rien
        if (show) {
          tmp.copy(m.p).project(camera); const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H, wd = 20 + r.name.length * 7;
          for (const q of placed) if (Math.abs(x - q[0]) < (wd + q[2]) / 2 && Math.abs(y - q[1]) < 34) { show = false; break; }
          if (show) { placed.push([x, y, wd]); m.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`; m.el.classList.toggle('sel', sel); }
        }
        m.el.style.visibility = show ? 'visible' : 'hidden';
      }
      if (state.view === 'flat') drawFlat(now); else renderer.render(scene, camera);
    }
    // activité des instruments et pas de la mesure
    if (engine && state.current && engine.players[state.current.id] && engine.players[state.current.id].playing) {
      const pl = engine.players[state.current.id], t = engine.ctx.currentTime;
      while (pl.hits.length && pl.hits[0][0] <= t) { const i = pl.hits.shift()[1], c = card.querySelector(`.icard[data-ts~="${i}"]`); if (c) { c.classList.add('hit'); clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove('hit'), 90); } }
      const dots = card.querySelectorAll('.steps i'), n = ((pl.currentStep() % dots.length) + dots.length) % dots.length;
      if (dots.length && pl._n !== n) { if (dots[pl._n]) dots[pl._n].classList.remove('now'); dots[n].classList.add('now'); pl._n = n; }
    }
    for (const id in (engine ? engine.players : {})) { const h = engine.players[id].hits; if (h.length > 400) h.splice(0, h.length - 100); }
    requestAnimationFrame(frame);
  }

  // ───────────────────────── lancement
  refreshAvatar(); refreshLabels(); setView(state.view); layout(); hudTick(); mixTick(); renderCreator(); checkBadges(true);
  $('#bLang').textContent = I18.lang.toUpperCase();
  const langList = () => I18.LANGS.map(l => `<button class="opt${l[0] === I18.lang ? ' on' : ''}" data-lang="${l[0]}">${l[1]}</button>`).join('');
  $('#bLang').addEventListener('click', () => { $('#langList').innerHTML = langList(); $('#langD').hidden = false; });
  $('#crLang').innerHTML = langList();
  document.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== I18.lang) { save(); I18.set(b.dataset.lang); } });
  $('#bMenu').addEventListener('click', e => { e.stopPropagation(); $('#menuP').hidden = !$('#menuP').hidden; $('#bMenu').classList.toggle('on', !$('#menuP').hidden); });
  $('#menuP').addEventListener('click', e => { if (e.target.closest('.mbtn')) { $('#menuP').hidden = true; $('#bMenu').classList.remove('on'); } });
  document.addEventListener('click', e => { if (!$('#menuP').hidden && !e.target.closest('#menuP,#bMenu')) { $('#menuP').hidden = true; $('#bMenu').classList.remove('on'); } });
  $('#bGuide').addEventListener('click', () => openCreator('guide'));
  $('#bRules').addEventListener('click', () => showRule(0));
  $('#bLang2').addEventListener('click', () => $('#bLang').click());
  if (state.hasAvatar) $('#crGo').textContent = tt('Reprendre le voyage');
  requestAnimationFrame(frame);

  window.__atlas = {
    state, boardTo, enterRegion, setMode, walkTo, GENRES, openExam, lexPlay, localOf, fv, looper, questOf, regById, lru, get engine() { return engine; },
    async render(id, secs) {
      const g = byId[id], off = new OfflineAudioContext(2, 44100 * secs, 44100), e = new Engine(off);
      e.master.gain.value = 1; await e.ensure(g); const p = e.player(g); p.out.gain.value = 1; p.start(.05); p.schedule(secs, false);
      const buf = await off.startRendering(); let pk = 0, sq = 0; const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; sq += a * a; }
      return { id, peak: +pk.toFixed(3), rms: +Math.sqrt(sq / d.length).toFixed(4) };
    }
  };
}
// données des régions et des genres : fichier léger chargé au démarrage (ou déjà présent dans les versions hors ligne)
(window.META ? Promise.resolve(window.META) : fetch('data/regions-meta.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }))
  .then(m => { window.GENRES = m.genres; window.REGIONS = m.regions; atlasMain(); })
  .catch(e => { console.error(e); const el = document.getElementById('err'); el.hidden = false; el.firstElementChild.textContent = window.I18N ? I18N.tt("Les données de l'atlas n'ont pas pu être chargées. Rechargez la page.") : "Les données de l'atlas n'ont pas pu être chargées. Rechargez la page."; });
