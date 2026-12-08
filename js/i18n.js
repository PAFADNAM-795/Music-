/* Atlas Sonore — langues. Le français est la langue source : chaque dictionnaire associe un texte français à sa traduction. */
(function () {
  const LANGS = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية'], ['es', 'Español'], ['zgh', 'ⵜⴰⵎⴰⵣⵉⵖⵜ'], ['ja', '日本語'], ['zh', '中文'], ['ko', '한국어']];
  let lang = null;
  try { lang = localStorage.getItem('atlas-lang'); } catch (e) { }
  if (!lang) {
    const n = (navigator.language || 'fr').toLowerCase();
    lang = /^(zgh|tzm|ber|kab|shi)/.test(n) ? 'zgh' : (LANGS.find(l => n.startsWith(l[0])) || ['fr'])[0];
  }
  if (!LANGS.some(l => l[0] === lang)) lang = 'fr';
  const D = Object.assign({}, (window.L10N || {})[lang] || {});
  const SRC = window.L10N_SRC || [], TR = (window.L10N_T || {})[lang];
  if (TR && lang !== 'fr') SRC.forEach((k, i) => { if (TR[i] != null && TR[i] !== '') D[k] = TR[i]; });
  const fill = (s, v) => v ? String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s;
  const tt = (s, v) => { if (s == null) return s; const tr = lang === 'fr' ? null : D[s]; return fill(tr != null && tr !== '' ? (Array.isArray(tr) ? tr[0] : tr) : s, v); };
  const ttp = (one, many, n, v) => {
    const tr = lang === 'fr' ? null : (D[many] != null ? D[many] : D[one]);
    const s = Array.isArray(tr) ? tr[n > 1 ? 1 : 0] : (tr != null && tr !== '' ? tr : (n > 1 ? many : one));
    return fill(s, Object.assign({ n }, v));
  };
  const LOCALE = { fr: 'fr-FR', en: 'en-GB', ar: 'ar-MA', es: 'es-ES', zgh: 'fr-MA', ja: 'ja-JP', zh: 'zh-CN', ko: 'ko-KR' }[lang];
  const FONT = '"Instrument Sans", ' + ({ ar: '"Noto Sans Arabic", ', zgh: '"Noto Sans Tifinagh", Ebrima, ', ja: '"Noto Sans JP", ', zh: '"Noto Sans SC", ', ko: '"Noto Sans KR", ' }[lang] || '') + 'system-ui, sans-serif';
  const html = document.documentElement;
  html.lang = lang === 'zgh' ? 'zgh-Tfng' : lang; html.dir = lang === 'ar' ? 'rtl' : 'ltr'; html.classList.add('lang-' + lang);

  // traduction du texte fixe de la page (boutons, titres, fenêtres)
  function translateStatic(root) {
    if (lang === 'fr') return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) && n.nodeValue.trim() ? 1 : 2 });
    const list = []; while (w.nextNode()) list.push(w.currentNode);
    for (const n of list) { const s = n.nodeValue.trim(), tr = D[s]; if (tr) n.nodeValue = n.nodeValue.replace(s, Array.isArray(tr) ? tr[0] : tr); }
    root.querySelectorAll('[title],[aria-label],[placeholder]').forEach(el => ['title', 'aria-label', 'placeholder'].forEach(a => { const v = el.getAttribute(a); if (v && D[v]) el.setAttribute(a, D[v]); }));
  }
  document.title = tt(document.title);
  translateStatic(document.body);

  window.I18N = {
    lang, LANGS, tt, ttp, locale: LOCALE, font: FONT, latin: ['fr', 'en', 'es'].includes(lang), rtl: lang === 'ar',
    set(l) { try { localStorage.setItem('atlas-lang', l); } catch (e) { } location.reload(); }
  };
})();
