/* Atlas Sonore — personnages : dessin vectoriel réaliste (proportions adultes, ombrages, visage détaillé) */
(function () {
  const OPT = {
    skin: ['#fbe5d3', '#f3cfb0', '#e8b992', '#d69e72', '#c08456', '#a66a3f', '#8a5230', '#6d3e22', '#52301a', '#3b2213'],
    build: ['mince', 'moyen', 'costaud'],
    buildLabel: { mince: 'Mince', moyen: 'Moyenne', costaud: 'Costaude' },
    age: ['jeune', 'adulte', 'ancien'],
    ageLabel: { jeune: 'Jeune', adulte: 'Adulte', ancien: 'Ancien' },
    face: ['ovale', 'rond', 'carre', 'long'],
    faceLabel: { ovale: 'Ovale', rond: 'Rond', carre: 'Carré', long: 'Allongé' },
    eyes: ['amande', 'ronds', 'fins'],
    eyesLabel: { amande: 'En amande', ronds: 'Ronds', fins: 'Fins' },
    eyeColor: ['#3b2416', '#6b4423', '#8a6a3b', '#4f7a3a', '#4f7fae', '#6d7a86'],
    brows: ['fins', 'epais'],
    browsLabel: { fins: 'Fins', epais: 'Épais' },
    nose: ['fin', 'moyen', 'large'],
    noseLabel: { fin: 'Fin', moyen: 'Moyen', large: 'Large' },
    lips: ['fines', 'moyennes', 'pleines'],
    lipsLabel: { fines: 'Fines', moyennes: 'Moyennes', pleines: 'Pleines' },
    beardStyle: ['aucune', 'courte', 'bouc', 'longue', 'moustache'],
    beardStyleLabel: { aucune: 'Aucune', courte: 'Courte', bouc: 'Bouc', longue: 'Longue', moustache: 'Moustache' },
    glasses: ['aucunes', 'rondes', 'carrees'],
    glassesLabel: { aucunes: 'Aucunes', rondes: 'Rondes', carrees: 'Carrées' },
    hair: ['court', 'degrade', 'afro', 'locks', 'tresses', 'long', 'ondule', 'chignon', 'queue', 'rase', 'chauve', 'foulard'],
    hairLabel: { court: 'Courts', degrade: 'Dégradé', afro: 'Afro', locks: 'Locks', tresses: 'Tresses', long: 'Longs', ondule: 'Ondulés', chignon: 'Chignon', queue: 'Queue de cheval', rase: 'Rasés', chauve: 'Chauve', foulard: 'Foulard' },
    hairColor: ['#151010', '#2e1c12', '#553620', '#8a5a2e', '#c99a5b', '#e6cf96', '#9b2f22', '#a8a8a8', '#eeeeea', '#4f6bd8'],
    outfit: ['tshirt', 'hoodie', 'boubou', 'djellaba', 'thobe', 'kurta', 'sari', 'kimono', 'poncho', 'veste', 'robe', 'maillot'],
    outfitLabel: { tshirt: 'T-shirt', hoodie: 'Sweat à capuche', boubou: 'Boubou', djellaba: 'Djellaba', thobe: 'Thobe', kurta: 'Kurta', sari: 'Sari', kimono: 'Kimono', poncho: 'Poncho', veste: 'Veste', robe: 'Robe', maillot: 'Maillot de foot' },
    color: ['#ffb454', '#ef5b5b', '#3fa7ff', '#35c48a', '#b06cf5', '#f7f3ea', '#22262f', '#f25fa3', '#1f4e9c', '#9c6b3f'],
    hat: ['aucun', 'kufi', 'chechia', 'turban', 'keffieh', 'beret', 'paille', 'cowboy', 'chullo', 'sombrero', 'conique'],
    hatLabel: { aucun: 'Rien', kufi: 'Kufi', chechia: 'Chéchia', turban: 'Turban', keffieh: 'Keffieh', beret: 'Béret', paille: 'Chapeau de paille', cowboy: 'Cowboy', chullo: 'Chullo', sombrero: 'Sombrero', conique: 'Chapeau conique' },
    acc: ['aucun', 'casque', 'lunettes', 'sac'],
    accLabel: { aucun: 'Rien', casque: 'Casque audio', lunettes: 'Lunettes de soleil', sac: 'Sac à dos' }
  };
  const DEF = { name: '', skin: '#a66a3f', build: 'moyen', age: 'jeune', face: 'ovale', eyes: 'amande', eyeColor: '#3b2416', brows: 'fins', nose: 'moyen', lips: 'moyennes', beardStyle: 'aucune', glasses: 'aucunes',
    hair: 'court', hairColor: '#151010', outfit: 'tshirt', color: '#ffb454', acc: 'casque', hat: 'aucun', origin: '' };
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = a => '#' + a.map(c => clamp(c).toString(16).padStart(2, '0')).join('');
  const shade = (h, k) => hex(rgb(h).map(c => c * k));
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((c, i) => c + (B[i] - c) * t)); };
  let uid = 0;

  function svg(c0, opts) {
    const c = Object.assign({}, DEF, c0 || {}), o = opts || {}, id = 'av' + (++uid) + '_', defs = [], G = {};
    if (c.beard && c.beardStyle === 'aucune') { c.beardStyle = 'longue'; c.beardColor = c.beard; }   // anciens réglages
    if (c.acc === 'chapeau') { c.acc = 'aucun'; if (c.hat === 'aucun') c.hat = 'paille'; }
    // dégradé « lumière en haut à gauche » pour chaque couleur pleine
    const g = (col, k1 = 1.14, k2 = .8) => { if (G[col + k1 + k2]) return G[col + k1 + k2]; const n = id + 'g' + Object.keys(G).length; G[col + k1 + k2] = `url(#${n})`;
      defs.push(`<linearGradient id="${n}" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="${shade(col, k1)}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${shade(col, k2)}"/></linearGradient>`); return G[col + k1 + k2]; };
    const sk = c.skin, skd = shade(sk, .8), skl = shade(sk, 1.1), hc = c.hairColor, bc = c.beardColor || hc, col = c.color, cold = shade(col, .7), coll = shade(col, 1.25);
    const lip = mix(sk, '#a8453f', .38), lipd = shade(lip, .72), ink = '#2a1712';
    const cx = 60, B = { mince: [18, 13, 15], moyen: [21, 15, 17], costaud: [25, 19, 21] }[c.build] || [21, 15, 17], sw = B[0], ww = B[1], hw = B[2];
    const F = { ovale: [11, 41, 7], rond: [12, 39.5, 9], carre: [11.6, 40, 10], long: [10.4, 43, 6.5] }[c.face] || [11, 41, 7], fw = F[0], chin = F[1], jaw = F[2];
    const LONG = ['boubou', 'djellaba', 'thobe', 'kimono', 'sari'].includes(c.outfit), DRESS = c.outfit === 'robe', TUNIC = c.outfit === 'kurta';
    const sleeves = ['hoodie', 'veste', 'boubou', 'djellaba', 'thobe', 'kimono', 'kurta'].includes(c.outfit);
    const pants = c.outfit === 'kurta' ? '#efe9dc' : col === '#22262f' ? '#4a5368' : '#2b3142';
    const p = [];
    // ombre au sol
    p.push(`<ellipse cx="${cx}" cy="167" rx="${hw + 6}" ry="3.2" fill="#000" opacity=".18"/>`);
    // ----- derrière la tête : cheveux longs, capuches, sac
    const hairG = g(hc, 1.3, .75);
    if (c.acc === 'sac') p.push(`<rect x="${cx - sw + 2}" y="52" width="${2 * sw - 4}" height="40" rx="9" fill="${g('#3a4257')}"/>`);
    if (c.outfit === 'hoodie') p.push(`<path d="M${cx - 13} 50 Q${cx} 38 ${cx + 13} 50 L${cx + 10} 56 Q${cx} 50 ${cx - 10} 56 Z" fill="${cold}"/>`);
    if (c.outfit === 'djellaba') p.push(`<path d="M${cx - 14} 52 Q${cx} 20 ${cx + 14} 52 Z" fill="${cold}"/>`);
    if (c.hair === 'afro') p.push(`<ellipse cx="${cx}" cy="21" rx="${fw + 9}" ry="18" fill="${hairG}"/>`);
    if (c.hair === 'long') p.push(`<path d="M${cx - fw - 2} 22 Q${cx - fw - 3} 6 ${cx} 6 Q${cx + fw + 3} 6 ${cx + fw + 2} 22 L${cx + fw + 4} 60 Q${cx} 64 ${cx - fw - 4} 60 Z" fill="${hairG}"/>`);
    if (c.hair === 'ondule') p.push(`<path d="M${cx - fw - 2} 22 Q${cx - fw - 3} 6 ${cx} 6 Q${cx + fw + 3} 6 ${cx + fw + 2} 22 Q${cx + fw + 7} 32 ${cx + fw + 3} 40 Q${cx + fw + 8} 48 ${cx + fw + 3} 54 Q${cx} 58 ${cx - fw - 3} 54 Q${cx - fw - 8} 48 ${cx - fw - 3} 40 Q${cx - fw - 7} 32 ${cx - fw - 2} 22 Z" fill="${hairG}"/>`);
    if (c.hair === 'locks') for (let i = 0; i < 9; i++) { const x = cx - fw - 3 + i * (2 * fw + 6) / 8, len = 48 + (i % 3) * 4 - (i > 2 && i < 6 ? 8 : 0); p.push(`<path d="M${x} 14 Q${x + (i % 2 ? 1.5 : -1.5)} ${len / 2 + 10} ${x} ${len}" stroke="${shade(hc, .9 + (i % 3) * .1)}" stroke-width="3.4" stroke-linecap="round" fill="none"/>`); }
    if (c.hair === 'tresses') [-1, 1].forEach(s => { const x = cx + s * (fw + 1); let d = ''; for (let y = 28; y < 66; y += 4) d += `<ellipse cx="${x + (y % 8 ? .8 : -.8) * s}" cy="${y}" rx="2.4" ry="2.6" fill="${hairG}"/>`; p.push(d + `<circle cx="${x}" cy="67" r="1.8" fill="${col}"/>`); });
    if (c.hair === 'queue') p.push(`<path d="M${cx + 6} 10 Q${cx + 22} 14 ${cx + 17} 34 Q${cx + 15} 46 ${cx + 19} 54 Q${cx + 9} 48 ${cx + 10} 30 Q${cx + 11} 18 ${cx + 4} 13 Z" fill="${hairG}"/>`);
    if (c.hair === 'foulard') p.push(`<path d="M${cx - fw - 4} 26 Q${cx - fw - 5} 3 ${cx} 3 Q${cx + fw + 5} 3 ${cx + fw + 4} 26 L${cx + fw + 9} 56 Q${cx} 62 ${cx - fw - 9} 56 Z" fill="${g(cold)}"/>`);
    // ----- jambes et chaussures
    const legTop = 98, ank = 158;
    const leg = (s, fill) => `<path d="M${cx + s * 1.2} ${legTop} L${cx + s * (hw - .5)} ${legTop} Q${cx + s * (hw - 1)} ${legTop + 26} ${cx + s * 9} ${ank} L${cx + s * 3.2} ${ank} Q${cx + s * 2.5} ${legTop + 30} ${cx + s * 1.2} ${legTop} Z" fill="${fill}"/>`;
    if (c.outfit === 'maillot') { p.push(leg(-1, g(sk)), leg(1, g(sk))); p.push(`<rect x="${cx - hw + 1}" y="${legTop - 2}" width="${2 * hw - 2}" height="22" rx="4" fill="${g(cold)}"/><rect x="${cx - 10.5}" y="144" width="6.5" height="14" rx="2" fill="#f4f1ea"/><rect x="${cx + 4}" y="144" width="6.5" height="14" rx="2" fill="#f4f1ea"/>`); }
    else if (DRESS || LONG) p.push(leg(-1, g(sk)), leg(1, g(sk)));
    else { p.push(leg(-1, g(pants)), leg(1, g(pants))); p.push(`<path d="M${cx} ${legTop + 2} L${cx} ${legTop + 14}" stroke="${shade(pants, .7)}" stroke-width=".8"/>`); }
    const shoe = LONG ? '#6b4a2e' : '#1f2230';
    p.push(`<path d="M${cx - 11.5} ${ank - 1} Q${cx - 13} ${ank + 6} ${cx - 3} ${ank + 6} Q${cx - 2} ${ank} ${cx - 4} ${ank - 1} Z" fill="${g(shoe, 1.6)}"/><path d="M${cx + 11.5} ${ank - 1} Q${cx + 13} ${ank + 6} ${cx + 3} ${ank + 6} Q${cx + 2} ${ank} ${cx + 4} ${ank - 1} Z" fill="${g(shoe, 1.6)}"/>`);
    // ----- bras (manches) et mains
    const armCol = sleeves ? (c.outfit === 'veste' ? cold : col) : sk;
    const wide = ['boubou', 'kimono', 'djellaba'].includes(c.outfit);
    [-1, 1].forEach(s => {
      const x0 = cx + s * sw;
      p.push(`<path d="M${x0 - s * 3} 52 Q${x0 + s * 4} 51 ${x0 + s * 4.5} 60 L${x0 + s * 5.5} 80 L${x0 + s * 4.5} 101 L${x0 - s * .5} 101 L${x0 - s * .5} 80 L${x0 - s * 3} 62 Z" fill="${g(armCol)}"/>`);
      if (!sleeves) p.push(`<path d="M${x0 - s * 3} 51 Q${x0 + s * 4.5} 50 ${x0 + s * 5.2} 62 L${x0 - s * 1.5} 66 Z" fill="${g(col)}"/>`);
      if (wide) p.push(`<path d="M${x0 - s * 2} 54 L${x0 + s * 11} 90 Q${x0 + s * 6} 98 ${x0 - s * 1} 96 Z" fill="${g(col)}"/>`);
      p.push(`<ellipse cx="${x0 + s * 2}" cy="105" rx="2.9" ry="4" fill="${g(sk)}"/><path d="M${x0 + s * .4} 104 L${x0 + s * .2} 108" stroke="${skd}" stroke-width=".5"/>`);
    });
    // ----- buste / vêtements
    const torso = (bot, wb, fill) => `<path d="M${cx - sw + 1} 52 Q${cx} 47 ${cx + sw - 1} 52 Q${cx + sw + 1} 56 ${cx + sw - 1} 66 L${cx + wb} ${bot} Q${cx} ${bot + 3} ${cx - wb} ${bot} L${cx - sw + 1} 66 Q${cx - sw - 1} 56 ${cx - sw + 1} 52 Z" fill="${fill}"/>`;
    const O = c.outfit;
    if (O === 'boubou') p.push(torso(150, hw + 12, g(col)), `<path d="M${cx - 6} 48 Q${cx} 58 ${cx + 6} 48" fill="none" stroke="${coll}" stroke-width="1.6"/><path d="M${cx} 56 L${cx} 82" stroke="${coll}" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M${cx - 8} 60 Q${cx} 70 ${cx + 8} 60" fill="none" stroke="${coll}" stroke-width="1"/>`);
    else if (O === 'djellaba') p.push(torso(153, hw + 5, g(col)), `<path d="M${cx} 52 L${cx} 152" stroke="${cold}" stroke-width="1.6"/><path d="M${cx - 5} 49 Q${cx} 56 ${cx + 5} 49" fill="none" stroke="${cold}" stroke-width="1.6"/>${[60, 66, 72, 78].map(y => `<circle cx="${cx}" cy="${y}" r=".9" fill="${coll}"/>`).join('')}`);
    else if (O === 'thobe') p.push(torso(154, hw + 2, g(col)), `<path d="M${cx} 50 L${cx} 74" stroke="${cold}" stroke-width="1"/>${[55, 61, 67].map(y => `<circle cx="${cx}" cy="${y}" r=".8" fill="${cold}"/>`).join('')}<path d="M${cx - 4} 48 L${cx} 51 L${cx + 4} 48" fill="none" stroke="${cold}" stroke-width="1.2"/>`);
    else if (O === 'kimono') p.push(torso(153, hw + 4, g(col)), `<path d="M${cx - 6} 48 L${cx + 6} 84 M${cx + 6} 48 L${cx - 2} 70" stroke="${coll}" stroke-width="2.4" fill="none"/><rect x="${cx - sw + 1}" y="84" width="${2 * sw - 2}" height="8" fill="${g(cold)}"/><path d="M${cx + 6} 92 L${cx + 10} 102 L${cx + 2} 100 Z" fill="${cold}"/>`);
    else if (O === 'sari') p.push(torso(156, hw + 4, g(col)), `<path d="M${cx + sw} 52 L${cx - hw - 2} 100 L${cx - hw - 3} 118 L${cx + sw + 2} 70 Z" fill="${g(coll)}"/><path d="M${cx + sw} 52 L${cx - hw - 2} 100" stroke="#e8b931" stroke-width="1.6"/><path d="M${cx - hw - 3} 152 Q${cx} 158 ${cx + hw + 3} 152" stroke="#e8b931" stroke-width="2" fill="none"/>`);
    else if (O === 'kurta') p.push(torso(126, hw + 3, g(col)), `<path d="M${cx} 50 L${cx} 72" stroke="${cold}" stroke-width="1.2"/><path d="M${cx - 4} 48 Q${cx} 54 ${cx + 4} 48" fill="none" stroke="${cold}" stroke-width="1.5"/>`);
    else if (O === 'robe') p.push(torso(80, ww, g(col)), `<path d="M${cx - ww} 80 L${cx + ww} 80 L${cx + hw + 10} 134 Q${cx} 140 ${cx - hw - 10} 134 Z" fill="${g(col)}"/><rect x="${cx - ww}" y="78" width="${2 * ww}" height="3.5" fill="${cold}"/><path d="M${cx - 5} 48 Q${cx} 55 ${cx + 5} 48" fill="none" stroke="${cold}" stroke-width="1.4"/>`);
    else if (O === 'poncho') p.push(torso(100, hw, g('#e8dcc4')), `<path d="M${cx} 44 L${cx + sw + 16} 94 Q${cx} 108 ${cx - sw - 16} 94 Z" fill="${g(col)}"/><path d="M${cx - sw - 9} 86 Q${cx} 98 ${cx + sw + 9} 86 M${cx - sw - 13} 91 Q${cx} 104 ${cx + sw + 13} 91" stroke="${coll}" stroke-width="2" fill="none"/><path d="M${cx - sw - 4} 81 Q${cx} 92 ${cx + sw + 4} 81" stroke="#ffd23f" stroke-width="1.4" fill="none" stroke-dasharray="3 2"/>`);
    else {
      p.push(torso(100, hw, g(O === 'veste' ? cold : col)));
      if (O === 'hoodie') p.push(`<path d="M${cx - 9} 50 Q${cx} 60 ${cx + 9} 50" fill="none" stroke="${cold}" stroke-width="2.4"/><path d="M${cx - 3} 56 L${cx - 3} 68 M${cx + 3} 56 L${cx + 3} 68" stroke="#f4f1ea" stroke-width="1"/><path d="M${cx - 10} 84 L${cx + 10} 84 L${cx + 12} 96 L${cx - 12} 96 Z" fill="${cold}" opacity=".6"/>`);
      if (O === 'veste') p.push(`<path d="M${cx - 5} 49 L${cx} 100 L${cx + 5} 49 Z" fill="#f4f1ea"/><path d="M${cx - 5} 49 L${cx - 1} 72 L${cx - 9} 62 Z M${cx + 5} 49 L${cx + 1} 72 L${cx + 9} 62 Z" fill="${g(col)}"/><circle cx="${cx + 2}" cy="82" r=".9" fill="#333"/>`);
      if (O === 'maillot') p.push(`<rect x="${cx - 3}" y="50" width="6" height="50" fill="#f4f1ea" opacity=".85"/><text x="${cx}" y="80" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="11" fill="${cold}">10</text><path d="M${cx - 5} 48 L${cx} 53 L${cx + 5} 48" fill="none" stroke="#f4f1ea" stroke-width="1.4"/>`);
      if (O === 'tshirt') p.push(`<path d="M${cx - 6} 48 Q${cx} 54 ${cx + 6} 48" fill="none" stroke="${cold}" stroke-width="1.6"/><circle cx="${cx}" cy="72" r="6" fill="none" stroke="${cold}" stroke-width="1.6"/><path d="M${cx} 66 L${cx} 78 M${cx - 4} 72 L${cx + 4} 72" stroke="${cold}" stroke-width="1"/>`);
      p.push(`<path d="M${cx - hw} 99 L${cx + hw} 99" stroke="${shade(pants, .6)}" stroke-width="1.6"/>`);
    }
    if (c.acc === 'sac') p.push(`<path d="M${cx - sw + 5} 51 L${cx - sw + 6} 90 M${cx + sw - 5} 51 L${cx + sw - 6} 90" stroke="#3a4257" stroke-width="2.6" stroke-linecap="round"/>`);
    if (c.hair === 'foulard') p.push(`<path d="M${cx - 14} 44 Q${cx} 58 ${cx + 14} 44 L${cx + sw - 2} 54 Q${cx} 64 ${cx - sw + 2} 54 Z" fill="${g(cold)}"/>`);
    // ----- cou et tête
    p.push(`<path d="M${cx - 5.5} 36 L${cx - 6} 49 Q${cx} 52 ${cx + 6} 49 L${cx + 5.5} 36 Z" fill="${g(sk, 1, .78)}"/><path d="M${cx - 5.5} 40 Q${cx} 44 ${cx + 5.5} 40" fill="${skd}" opacity=".55"/>`);
    p.push(`<ellipse cx="${cx - fw - .3}" cy="27" rx="2.2" ry="3.6" fill="${skd}"/><ellipse cx="${cx + fw + .3}" cy="27" rx="2.2" ry="3.6" fill="${skd}"/><path d="M${cx - fw - .8} 25 Q${cx - fw - 1.8} 27 ${cx - fw - .6} 29.5 M${cx + fw + .8} 25 Q${cx + fw + 1.8} 27 ${cx + fw + .6} 29.5" stroke="${shade(sk, .65)}" stroke-width=".6" fill="none"/>`);
    const fid = id + 'face';
    defs.push(`<radialGradient id="${fid}" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${skl}"/><stop offset=".55" stop-color="${sk}"/><stop offset="1" stop-color="${shade(sk, .8)}"/></radialGradient>`);
    p.push(`<path d="M${cx - fw} 25 Q${cx - fw} 9 ${cx} 9 Q${cx + fw} 9 ${cx + fw} 25 C${cx + fw} 33 ${cx + jaw} ${chin - 1} ${cx} ${chin} C${cx - jaw} ${chin - 1} ${cx - fw} 33 ${cx - fw} 25 Z" fill="url(#${fid})"/>`);
    // ----- visage
    const ey = 26.3, ex = 4.8;
    const eh = { amande: 1.9, ronds: 2.3, fins: 1.25 }[c.eyes] || 1.9, el = c.eyes === 'ronds' ? 2.6 : 3;
    [-1, 1].forEach(s => {
      const x = cx + s * ex, cid = id + 'eye' + s;
      const shape = `M${x - el} ${ey} Q${x - s * .3} ${ey - eh * 1.25} ${x + el} ${ey - .2 * s * 0} Q${x} ${ey + eh} ${x - el} ${ey} Z`;
      defs.push(`<clipPath id="${cid}"><path d="${shape}"/></clipPath>`);
      p.push(`<path d="M${x - el - .6} ${ey + .2} Q${x} ${ey - eh * 1.6} ${x + el + .6} ${ey + .2}" fill="${skd}" opacity=".45"/>`);
      p.push(`<path d="${shape}" fill="#fbf8f3"/><g clip-path="url(#${cid})"><circle cx="${x}" cy="${ey}" r="1.45" fill="${c.eyeColor}"/><circle cx="${x}" cy="${ey}" r=".68" fill="#0d0907"/><circle cx="${x + .45}" cy="${ey - .5}" r=".34" fill="#fff"/></g>`);
      p.push(`<path d="M${x - el} ${ey} Q${x - s * .3} ${ey - eh * 1.25} ${x + el} ${ey}" fill="none" stroke="${ink}" stroke-width=".65" stroke-linecap="round"/>`);
      if (c.age === 'ancien') p.push(`<path d="M${x - 2} ${ey + 2.2} Q${x} ${ey + 3.1} ${x + 2} ${ey + 2.2}" stroke="${shade(sk, .72)}" stroke-width=".4" fill="none"/><path d="M${x + s * 3.4} ${ey - .4} l${s * 1.4} -.8 M${x + s * 3.4} ${ey + .4} l${s * 1.4} .6" stroke="${shade(sk, .72)}" stroke-width=".35"/>`);
      const bw = c.brows === 'epais' ? 1.5 : .9, bcol = c.age === 'ancien' && c.hairColor !== '#151010' ? shade(hc, .85) : shade(c.hair === 'chauve' || c.hair === 'rase' ? '#2a1c14' : hc, .9);
      p.push(`<path d="M${x - s * 3.2} ${ey - 3.4} Q${x - s * .2} ${ey - 5.1} ${x + s * 3.2} ${ey - 3.9}" fill="none" stroke="${bcol}" stroke-width="${bw}" stroke-linecap="round"/>`);
    });
    const nw = { fin: 1.8, moyen: 2.5, large: 3.4 }[c.nose] || 2.5;
    p.push(`<path d="M${cx - .8} 27.5 Q${cx - 1.6} 31.5 ${cx - nw} 33.6" stroke="${shade(sk, .74)}" stroke-width=".55" fill="none"/>`);
    p.push(`<path d="M${cx - nw} 33.4 Q${cx - nw - .4} 35.3 ${cx - 1} 35 Q${cx} 35.9 ${cx + 1} 35 Q${cx + nw + .4} 35.3 ${cx + nw} 33.4" fill="none" stroke="${shade(sk, .66)}" stroke-width=".6"/><ellipse cx="${cx + .3}" cy="33" rx="${nw * .5}" ry="1" fill="${skl}" opacity=".6"/>`);
    const mw = { fines: 3.4, moyennes: 3.8, pleines: 4.3 }[c.lips] || 3.8, lt = { fines: .7, moyennes: 1.2, pleines: 1.8 }[c.lips] || 1.2, my = 37.8;
    p.push(`<path d="M${cx - mw} ${my} Q${cx - mw / 2} ${my - lt - .4} ${cx} ${my - lt * .55} Q${cx + mw / 2} ${my - lt - .4} ${cx + mw} ${my} Q${cx} ${my + .3} ${cx - mw} ${my} Z" fill="${lipd}"/>`);
    p.push(`<path d="M${cx - mw} ${my} Q${cx} ${my + .4} ${cx + mw} ${my} Q${cx} ${my + lt + 1.1} ${cx - mw} ${my} Z" fill="${lip}"/><path d="M${cx - mw} ${my} Q${cx} ${my + .7} ${cx + mw} ${my}" stroke="${shade(lip, .5)}" stroke-width=".5" fill="none"/>`);
    p.push(`<ellipse cx="${cx - 7.2}" cy="32" rx="2.6" ry="1.6" fill="#e0675c" opacity=".14"/><ellipse cx="${cx + 7.2}" cy="32" rx="2.6" ry="1.6" fill="#e0675c" opacity=".14"/>`);
    if (c.age === 'ancien') p.push(`<path d="M${cx - 5} 15.5 Q${cx} 14.6 ${cx + 5} 15.5 M${cx - 4} 17.4 Q${cx} 16.7 ${cx + 4} 17.4 M${cx - nw - .6} 34.5 Q${cx - mw - 1.4} 37 ${cx - mw - .8} 39.5 M${cx + nw + .6} 34.5 Q${cx + mw + 1.4} 37 ${cx + mw + .8} 39.5" stroke="${shade(sk, .72)}" stroke-width=".45" fill="none"/>`);
    // ----- barbe
    const bG = g(bc, 1.2, .8), bs = c.beardStyle;
    if (bs === 'courte') p.push(`<path d="M${cx - fw} 27 C${cx - fw} 34 ${cx - jaw} ${chin} ${cx} ${chin + .6} C${cx + jaw} ${chin} ${cx + fw} 34 ${cx + fw} 27 L${cx + fw - 1} 30 Q${cx + 6} 39 ${cx} 39.4 Q${cx - 6} 39 ${cx - fw + 1} 30 Z" fill="${bG}" opacity=".85"/>`);
    if (bs === 'longue') p.push(`<path d="M${cx - fw} 26 C${cx - fw} 40 ${cx - 7} 52 ${cx} 54 C${cx + 7} 52 ${cx + fw} 40 ${cx + fw} 26 L${cx + fw - 1} 30 Q${cx + 6} 40 ${cx} 40.4 Q${cx - 6} 40 ${cx - fw + 1} 30 Z" fill="${bG}"/>${[-4, 0, 4].map(d => `<path d="M${cx + d} 42 Q${cx + d * 1.2} 47 ${cx + d * .8} 51" stroke="${shade(bc, .8)}" stroke-width=".5" fill="none"/>`).join('')}`);
    if (bs === 'bouc') p.push(`<path d="M${cx - 3} 39.6 Q${cx} 46 ${cx + 3} 39.6 Q${cx} 40.6 ${cx - 3} 39.6 Z" fill="${bG}"/>`);
    if (bs !== 'aucune') p.push(`<path d="M${cx - mw - .6} ${my - .3} Q${cx - mw} ${my - 2.8} ${cx} ${my - 2.4} Q${cx + mw} ${my - 2.8} ${cx + mw + .6} ${my - .3} Q${cx} ${my - 1.6} ${cx - mw - .6} ${my - .3} Z" fill="${bG}"/>`);
    // ----- cheveux devant
    const cap = (top, side, fill, op) => `<path d="M${cx - fw - .8} ${side} Q${cx - fw - 1.5} ${top} ${cx} ${top} Q${cx + fw + 1.5} ${top} ${cx + fw + .8} ${side} Q${cx + fw - .5} 15 ${cx + 3} 14.4 Q${cx - 5} 14.6 ${cx - fw + .6} 19 Q${cx - fw + .2} ${side - 2} ${cx - fw - .8} ${side} Z" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`;
    const H = c.hair;
    if (['court', 'locks', 'tresses', 'chignon', 'queue', 'long', 'ondule'].includes(H)) p.push(cap(6.5, 24, hairG));
    if (H === 'court') p.push(`<path d="M${cx - 6} 9 Q${cx - 2} 12 ${cx - 4} 15 M${cx + 2} 8 Q${cx + 6} 11 ${cx + 5} 14" stroke="${shade(hc, 1.5)}" stroke-width=".5" fill="none"/>`);
    if (H === 'degrade') p.push(cap(7, 21, hairG), `<path d="M${cx - fw - .5} 20 L${cx - fw} 27 M${cx + fw + .5} 20 L${cx + fw} 27" stroke="${hc}" stroke-width="1.4" opacity=".35"/>`);
    if (H === 'rase') p.push(cap(8, 23, hc, .42));
    if (H === 'chauve') p.push(`<ellipse cx="${cx - 3}" cy="13" rx="4" ry="2" fill="#fff" opacity=".18"/>`);
    if (H === 'afro') p.push(`<path d="M${cx - fw - 1} 23 Q${cx - fw - 2} 9 ${cx} 9 Q${cx + fw + 2} 9 ${cx + fw + 1} 23 Q${cx + fw - 1} 15 ${cx} 15 Q${cx - fw + 1} 15 ${cx - fw - 1} 23 Z" fill="${hairG}"/>`);
    if (H === 'tresses') p.push([-6, -2, 2, 6].map(d => `<path d="M${cx + d} 7.5 Q${cx + d * 1.4} 12 ${cx + d * 1.9} 18" stroke="${shade(hc, 1.6)}" stroke-width=".5" fill="none"/>`).join(''));
    if (H === 'locks') p.push([-7, -3.5, 0, 3.5, 7].map(d => `<path d="M${cx + d} 8 Q${cx + d * 1.3} 12 ${cx + d * 1.6} 17" stroke="${shade(hc, 1.5)}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`).join(''));
    if (H === 'chignon') p.push(`<circle cx="${cx}" cy="5" r="5.5" fill="${hairG}"/><path d="M${cx - 3} 3 Q${cx} 6 ${cx + 3} 3" stroke="${shade(hc, 1.5)}" stroke-width=".5" fill="none"/>`);
    if (H === 'long' || H === 'ondule') p.push(`<path d="M${cx + 2} 7 Q${cx - 6} 11 ${cx - fw} 22" stroke="${shade(hc, 1.5)}" stroke-width=".6" fill="none"/>`);
    if (H === 'foulard') p.push(`<path d="M${cx - fw - 3} 27 Q${cx - fw - 4} 3 ${cx} 3 Q${cx + fw + 4} 3 ${cx + fw + 3} 27 Q${cx + fw} 13 ${cx} 12 Q${cx - fw} 13 ${cx - fw - 3} 27 Z" fill="${g(col)}"/><path d="M${cx - fw - 2} 22 Q${cx} 9 ${cx + fw + 2} 22" stroke="${coll}" stroke-width=".8" fill="none"/>`);
    // ----- lunettes
    if (c.glasses === 'rondes' || c.glasses === 'carrees') {
      const fr = c.glasses === 'rondes' ? [-1, 1].map(s => `<circle cx="${cx + s * ex}" cy="${ey}" r="3.3" fill="#fff" fill-opacity=".12" stroke="#2b2b2b" stroke-width=".7"/>`).join('') : [-1, 1].map(s => `<rect x="${cx + s * ex - 3.5}" y="${ey - 2.6}" width="7" height="5.2" rx="1.2" fill="#fff" fill-opacity=".12" stroke="#2b2b2b" stroke-width=".8"/>`).join('');
      p.push(fr + `<path d="M${cx - 1.5} ${ey - .4} Q${cx} ${ey - 1.3} ${cx + 1.5} ${ey - .4}" stroke="#2b2b2b" stroke-width=".7" fill="none"/>`);
    }
    if (c.acc === 'lunettes') p.push([-1, 1].map(s => `<rect x="${cx + s * ex - 3.8}" y="${ey - 2.4}" width="7.6" height="5" rx="2.4" fill="${g('#2a2e3a', 1.8, .8)}"/>`).join('') + `<path d="M${cx - 1.2} ${ey - 1} L${cx + 1.2} ${ey - 1}" stroke="#16181f" stroke-width="1"/>`);
    // ----- couvre-chefs
    const hcol = c.hatColor || col, HT = c.hat;
    if (HT === 'chechia') p.push(`<path d="M${cx - 9} 14 L${cx - 7.5} 0 Q${cx} -2 ${cx + 7.5} 0 L${cx + 9} 14 Q${cx} 11.5 ${cx - 9} 14 Z" fill="${g('#b3232a')}"/><path d="M${cx} -1 Q${cx + 5} 3 ${cx + 6} 9" stroke="#1b1b1b" stroke-width="1"/>`);
    if (HT === 'kufi') p.push(`<path d="M${cx - fw - 1} 17 Q${cx - fw} 3 ${cx} 3 Q${cx + fw} 3 ${cx + fw + 1} 17 Q${cx} 13 ${cx - fw - 1} 17 Z" fill="${g(hcol)}"/><path d="M${cx - fw} 15 Q${cx} 10.5 ${cx + fw} 15" stroke="${shade(hcol, 1.35)}" stroke-width="1.4" fill="none" stroke-dasharray="2 1.5"/>`);
    if (HT === 'keffieh') p.push(`<path d="M${cx - fw - 3} 27 Q${cx - fw - 4} 3 ${cx} 3 Q${cx + fw + 4} 3 ${cx + fw + 3} 27 L${cx + fw + 7} 56 Q${cx + fw + 1} 58 ${cx + fw - 1} 46 L${cx + fw} 28 Q${cx} 11 ${cx - fw} 28 L${cx - fw + 1} 46 Q${cx - fw - 1} 58 ${cx - fw - 7} 56 Z" fill="${g('#f4f1ea')}"/><path d="M${cx - fw - 2} 15 Q${cx} 6 ${cx + fw + 2} 15" stroke="#1b1b1b" stroke-width="2.6" fill="none"/>`);
    if (HT === 'beret') p.push(`<ellipse cx="${cx + 2}" cy="10" rx="${fw + 5}" ry="5.5" fill="${g(hcol)}"/><path d="M${cx + 2} 4.5 L${cx + 2} 2" stroke="${hcol}" stroke-width="1.6" stroke-linecap="round"/>`);
    if (HT === 'turban') p.push(`<path d="M${cx - fw - 2} 22 Q${cx - fw - 4} 0 ${cx} 0 Q${cx + fw + 4} 0 ${cx + fw + 2} 22 Q${cx + 6} 13 ${cx} 14 Q${cx - 6} 13 ${cx - fw - 2} 22 Z" fill="${g(hcol)}"/><path d="M${cx - fw} 17 Q${cx - 2} 3 ${cx + fw} 12 M${cx - fw + 2} 8 Q${cx} 11 ${cx + fw - 1} 5" stroke="${shade(hcol, .72)}" stroke-width="1" fill="none"/>`);
    if (HT === 'conique') p.push(`<path d="M${cx - 27} 17 L${cx} -4 L${cx + 27} 17 Q${cx} 22 ${cx - 27} 17 Z" fill="${g('#e9d39c')}" stroke="#c9ae6e" stroke-width=".8"/><path d="M${cx - 10} 9 L${cx} -4 L${cx + 10} 9" stroke="#c9ae6e" stroke-width=".5" fill="none"/>`);
    if (HT === 'cowboy') p.push(`<path d="M${cx - 25} 15 Q${cx - 26} 10 ${cx - 18} 13 Q${cx} 18 ${cx + 18} 13 Q${cx + 26} 10 ${cx + 25} 15 Q${cx} 22 ${cx - 25} 15 Z" fill="${g('#8a5a34')}"/><path d="M${cx - 11} 14 Q${cx - 12} -2 ${cx - 4} 0 Q${cx} 4 ${cx + 4} 0 Q${cx + 12} -2 ${cx + 11} 14 Z" fill="${g('#9c6a40')}"/><path d="M${cx - 11} 11 Q${cx} 14 ${cx + 11} 11" stroke="#3d2714" stroke-width="1.8" fill="none"/>`);
    if (HT === 'chullo') p.push(`<path d="M${cx - fw - 1.5} 23 Q${cx - fw - 2} 2 ${cx} 2 Q${cx + fw + 2} 2 ${cx + fw + 1.5} 23 Q${cx + 7} 15 ${cx} 15 Q${cx - 7} 15 ${cx - fw - 1.5} 23 Z" fill="${g(hcol)}"/><path d="M${cx - fw - 1.5} 21 L${cx - fw - 2} 36 L${cx - fw + 2} 36 L${cx - fw + 1} 22 Z M${cx + fw + 1.5} 21 L${cx + fw + 2} 36 L${cx + fw - 2} 36 L${cx + fw - 1} 22 Z" fill="${hcol}"/><path d="M${cx - fw + 1} 12 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3" stroke="#fff" stroke-width="1.2" fill="none"/><circle cx="${cx}" cy="1" r="2.6" fill="#fff"/>`);
    if (HT === 'sombrero') p.push(`<ellipse cx="${cx}" cy="15" rx="31" ry="6.5" fill="${g('#e6c88e')}" stroke="${hcol}" stroke-width="1.6"/><path d="M${cx - 9} 14 Q${cx - 9} -6 ${cx} -6 Q${cx + 9} -6 ${cx + 9} 14 Z" fill="${g('#edd5a3')}"/><path d="M${cx - 9} 10 Q${cx} 13 ${cx + 9} 10" stroke="${hcol}" stroke-width="2.4" fill="none"/>`);
    if (HT === 'paille') p.push(`<ellipse cx="${cx}" cy="14" rx="22" ry="5" fill="${g('#d9b779')}"/><path d="M${cx - 11} 14 Q${cx - 11} -1 ${cx} -1 Q${cx + 11} -1 ${cx + 11} 14 Z" fill="${g('#e6c88e')}"/><rect x="${cx - 11}" y="9" width="22" height="3.2" fill="${cold}"/>`);
    if (c.acc === 'casque') p.push(`<path d="M${cx - fw - 2} 27 Q${cx - fw - 3} 1 ${cx} 1 Q${cx + fw + 3} 1 ${cx + fw + 2} 27" fill="none" stroke="#20242e" stroke-width="2.4" stroke-linecap="round"/><rect x="${cx - fw - 4.5}" y="21.5" width="5.5" height="11" rx="2.6" fill="${g('#2a2f3c', 1.6)}"/><rect x="${cx + fw - 1}" y="21.5" width="5.5" height="11" rx="2.6" fill="${g('#2a2f3c', 1.6)}"/><rect x="${cx - fw - 4}" y="24" width="1.4" height="6" rx=".7" fill="${col}"/><rect x="${cx + fw + 2.6}" y="24" width="1.4" height="6" rx=".7" fill="${col}"/>`);
    // portrait (tête et épaules) ou corps entier
    const vb = o.portrait ? '34 -2 52 56' : '-6 -6 132 176';
    const size = o.size ? (o.portrait ? ` width="${o.size}" height="${o.size}"` : ` width="${o.size}" height="${Math.round(o.size * 176 / 132)}"`) : ' width="132" height="176"';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${size}><defs>${defs.join('')}</defs>${p.join('')}</svg>`;
  }
  window.AVATAR = { OPT, DEF, svg, shade };
})();
