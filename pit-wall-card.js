/* pit-wall-card v1.10.7
 * A playful illustrated F1 card: a little floodlit circuit scene where the
 * start lights fill up as race weekend gets closer, the championship top three
 * wait on the grid in team colours, and during a live session (or replay) the
 * live top three race past the grandstand. A marshal waves the real track flag,
 * the LED ticker scrolls race control, and the side panels show the weekend
 * schedule, standings, last race podium, circuit facts and the season so far.
 * Race-week Spoiler Shield: user-configurable scope (Practice, Quali, Sprint,
 * Race, Standings), configurable post-race delay (default 48h), master On/Off
 * toggle, per-round Reveal / Re-hide, season-schedule rollover protection,
 * and automatic off-season finale hold (switches to next season 30 days before
 * Round 1). Modern F1 car artwork with live Pirelli tyre compound sidewalls,
 * automatic f1_sensor entity auto-discovery (supports both sensor.f1_* and
 * newer prefixed sensor.f1_race_f1_* names), selectable °F / °C forecast units
 * (Auto from HA, °F/mph, or °C/km/h), selectable 12h / 24h time format (Auto
 * from HA, 12h, or 24h), timing tower driver_positions fallback + full-field
 * toggle, graceful unavailable-feed handling with season calendar fallback,
 * plus optional Race Lights / TV Backlight pill & On/Off toggle.
 * All artwork is original and drawn in code as SVG. Built for the f1_sensor
 * integration (Nicxe/f1_sensor) entity layout.
 */
const PWC_VERSION = '1.10.7';
const PWC_REVEAL_KEY = 'pwc_revealed_rounds_v1';
const PWC_SHIELD_KEY = 'pwc_shield_enabled_v1';
const PWC_DELAY_KEY = 'pwc_shield_hours_v1';
const PWC_SCOPE_KEY = 'pwc_shield_scope_v1';
const PWC_UNIT_KEY = 'pwc_temp_unit_v1';
const PWC_TIME_KEY = 'pwc_time_format_v1';
const PWC_TOWER_KEY = 'pwc_tower_full_v1';
const DEFAULT_SHIELD_SCOPE = { practice: false, quali: true, sprint: true, race: true, standings: true };

/* ---------- helpers ---------- */
const hx = (h) => { h = String(h || '#888888').replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) || 0); };
const shade = (h, a) => {
  const t = a < 0 ? 0 : 255, p = Math.abs(a);
  return '#' + hx(h).map((v) => Math.round((t - v) * p + v).toString(16).padStart(2, '0')).join('');
};
const lum = (h) => { const [r, g, b] = hx(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const ink = (h) => (lum(h) > 0.62 ? '#14161C' : '#FFFFFF');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const cToF = (c) => (c == null || isNaN(c) ? null : Math.round(c * 9 / 5 + 32));
const mph = (ms) => (ms == null || isNaN(ms) ? null : Math.round(ms * 2.237));
const kmh = (ms) => (ms == null || isNaN(ms) ? null : Math.round(ms * 3.6));
const BAD = ['unavailable', 'unknown', '', null, undefined];
const shortGP = (n) => String(n || '').replace(/ Grand Prix.*$/i, ' GP');
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

const SESSIONS = [
  ['first_practice', 'FP1', 'Practice 1', 60],
  ['second_practice', 'FP2', 'Practice 2', 60],
  ['sprint_qualifying', 'SQ', 'Sprint Qualifying', 45],
  ['third_practice', 'FP3', 'Practice 3', 60],
  ['sprint', 'Sprint', 'Sprint', 60],
  ['qualifying', 'Quali', 'Qualifying', 60],
  ['race', 'Race', 'Race', 120],
];
const TEAM_FALLBACK = { mercedes: '#00D7B6', ferrari: '#ED1131', red_bull: '#4781D7', mclaren: '#F47600', rb: '#6C98FF', alpine: '#00A1E8', haas: '#9C9FA2', audi: '#F50537', williams: '#1868DB', aston_martin: '#229971', cadillac: '#909090' };
const TYRE_COLORS = { SOFT: '#E10600', MEDIUM: '#FFD400', HARD: '#F2F3F7', INTERMEDIATE: '#29C75B', WET: '#2E9BFF' };

/* ---------- art: modern F1 car (side view, facing right, origin = rear wheel contact, ~165 wide) ---------- */
function carArt(c, num, opts = {}) {
  const body = c;
  const dark = shade(c, -0.42);
  const deep = shade(c, -0.62);
  const lite = shade(c, 0.34);
  const carbon = '#1C1E26';
  const carbonHi = '#2E313D';
  const helmet = opts.helmet || (lum(c) < 0.25 ? '#E6E9F0' : shade(c, 0.52));
  const tyreRing = opts.tyre || '#E10600';
  const tcam = opts.tcam || '#FFD400';

  const wheel = (x, r) => `<g transform="translate(${x} ${-r})"><g class="whl">` +
    `<circle r="${r}" fill="#14151A"/>` +
    `<circle r="${r - 2.2}" fill="none" stroke="#262832" stroke-width="2"/>` +
    `<circle r="${r - 4.3}" fill="none" stroke="${tyreRing}" stroke-width="1.8" stroke-dasharray="14 6"/>` +
    `<circle r="${r - 6.8}" fill="#22252E" stroke="#363A47" stroke-width="1"/>` +
    `<path d="M${-(r - 7.5)} 0 H${r - 7.5} M0 ${-(r - 7.5)} V${r - 7.5}" stroke="#444958" stroke-width="1.6"/>` +
    `<circle r="2.6" fill="${dark}"/></g></g>`;

  return `<g class="car">
    <ellipse cx="72" cy="1.5" rx="88" ry="4.8" fill="#000" opacity=".42"/>
    <path d="M-2 -18 L2 -38 L7 -38 L4 -18 Z" fill="${carbon}"/>
    <path d="M-16 -24 L4 -25 L2 -20 L-15 -20 Z" fill="${carbonHi}"/>
    <path d="M-20 -45 L4 -45 L2 -37 L-17 -37 Z" fill="${body}"/>
    <path d="M-20 -45 L4 -45 L3 -42 L-19 -42 Z" fill="${lite}" opacity=".55"/>
    <path d="M-21 -47 L-1 -47 C2 -47 3 -44 2 -40 L-1 -23 C-2 -20 -5 -19 -9 -19 L-14 -19 C-16 -19 -17 -21 -17 -24 L-17 -32 L-21 -42 Z" fill="${carbon}" stroke="${carbonHi}" stroke-width="1"/>
    <path d="M-18 -44 L-3 -44 L-4 -39 L-17 -39 Z" fill="${body}"/>
    <rect x="-10" y="-14" width="12" height="5" rx="1.5" fill="${carbon}"/>
    <rect x="-11" y="-13" width="2.4" height="3.2" rx="1" fill="#FF2A1F"/>
    <path d="M-6 -8 L138 -7 L146 -5 L146 -3.5 L-7 -4.5 Z" fill="${carbon}"/>
    <path d="M26 -9 L106 -9 L104 -6.5 L26 -6.5 Z" fill="${carbonHi}"/>
    <path d="M12 -15 L30 -21 M12 -15 L28 -11" stroke="${carbonHi}" stroke-width="2" stroke-linecap="round"/>
    <path d="M1 -23 L16 -38 L52 -41 L64 -43 L68 -39 L64 -26 L4 -14 Z" fill="${dark}"/>
    <path d="M4 -24 L17 -37 L48 -39 L48 -36 L19 -33 L7 -21 Z" fill="${body}"/>
    <path d="M51 -42 L67 -44 C70 -44 71 -41 70 -38 L66 -31 L50 -31 Z" fill="${body}"/>
    <path d="M64 -43 L69 -42 L68 -36 L63 -36 Z" fill="#0F1016"/>
    <rect x="59.5" y="-49.5" width="2.2" height="6.5" fill="${carbon}"/>
    <rect x="56" y="-51" width="9.5" height="2.6" rx="1.2" fill="${tcam}"/>
    <path d="M8 -15 C16 -24 34 -31 54 -31 L78 -31 C86 -31 92 -29 102 -26 L136 -18 L156 -12.5 C159 -11.5 159 -8.5 155 -8 L120 -8 L108 -10 L10 -10 Z" fill="${body}"/>
    <path d="M24 -25 C40 -30 62 -30 84 -28 L132 -17 L153 -11.8 L130 -15 L82 -24 C62 -26 42 -26 24 -22 Z" fill="${lite}" opacity=".42"/>
    <path d="M26 -14 C36 -23 58 -25 88 -25 C92 -25 94 -22 93 -17 L88 -10 L28 -10 Z" fill="${body}"/>
    <path d="M26 -14 C40 -19 64 -20 88 -19 L86 -15 C64 -16 42 -15 28 -11 Z" fill="${deep}" opacity=".6"/>
    <path d="M86 -24.5 L93 -24 C95 -22 94 -17 91 -15 L85 -16 Z" fill="#101218"/>
    <path d="M32 -19 L84 -21.5 L83 -18.5 L31 -16.5 Z" fill="${lite}" opacity=".75"/>
    <path d="M64 -31 L85 -30 L82 -25 L63 -26 Z" fill="#101218"/>
    <circle cx="72" cy="-31.5" r="6.8" fill="${helmet}"/>
    <path d="M73.5 -34.2 H79.5 A2.2 2.2 0 0 1 79.5 -29.8 H73.5 Z" fill="#13151C"/>
    <path d="M74.5 -33.2 H78.8" stroke="#6CE5FF" stroke-width="1" opacity=".65" stroke-linecap="round"/>
    <path d="M62 -35.5 C71 -40 83 -38 94 -27.5" fill="none" stroke="${carbon}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M62 -35.5 C71 -40 83 -38 94 -27.5" fill="none" stroke="${carbonHi}" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M82 -35.5 L85.5 -28.5" stroke="${carbon}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M110 -19 L129 -15 M112 -11 L129 -15" stroke="${carbonHi}" stroke-width="2" stroke-linecap="round"/>
    <path d="M138 -9 L163 -7.5 L165 -4.5 L139 -4.5 Z" fill="${carbon}"/>
    <path d="M144 -12.5 L160 -10.2 L162 -7.5 L145 -8.5 Z" fill="${body}"/>
    <path d="M150 -14 L158 -12.5 L158 -10.2 L150 -11 Z" fill="${lite}" opacity=".7"/>
    <rect x="148" y="-14" width="14" height="9.5" rx="1.8" fill="none" stroke="${carbonHi}" stroke-width="1.1" opacity=".85"/>
    <text x="45" y="-26.5" font-size="10" font-weight="900" font-style="italic" fill="${ink(body)}" text-anchor="middle" font-family="inherit">${esc(num)}</text>
    ${wheel(14, 15.2)}${wheel(129, 14.2)}
  </g>`;
}
function safetyCarArt() {
  return `<g class="car sc">
    <ellipse cx="60" cy="1" rx="70" ry="5" fill="#000" opacity=".35"/>
    <path d="M0 -10 C0 -22 8 -26 22 -28 L44 -40 C54 -46 82 -46 94 -38 L108 -28 C124 -26 132 -22 134 -14 L134 -8 H0z" fill="#E9ECEF"/>
    <path d="M48 -38 C56 -43 80 -43 90 -37 L100 -29 H40z" fill="#30343D"/>
    <rect x="58" y="-49" width="26" height="5" rx="2" fill="#333"/><rect class="sclight a" x="58" y="-50" width="12" height="5" rx="2" fill="#FFB000"/><rect class="sclight b" x="72" y="-50" width="12" height="5" rx="2" fill="#FFB000"/>
    <path d="M4 -16 H130" stroke="#F2B200" stroke-width="4"/>
    <text x="68" y="-12" font-size="9" font-weight="800" fill="#14161C" text-anchor="middle">SAFETY CAR</text>
    <g transform="translate(24 -12)"><circle r="12" fill="#15161A"/><circle r="5" fill="#888"/></g>
    <g transform="translate(110 -12)"><circle r="12" fill="#15161A"/><circle r="5" fill="#888"/></g>
  </g>`;
}

/* ---------- art: marshal mascot (origin = feet) ---------- */
function marshalArt(flag, live) {
  let f = '';
  const pole = '<path d="M30 -96 V-150" stroke="#8B6A44" stroke-width="3.5" stroke-linecap="round"/>';
  const cloth = (fill, extra = '') => `<g class="flag"><path d="M31 -150 C46 -156 60 -144 76 -150 L76 -118 C60 -112 46 -124 31 -118z" fill="${fill}" ${extra}/></g>`;
  if (flag === 'chequered') {
    f = pole + `<defs><pattern id="pwchk" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#fff"/><rect width="5" height="5" fill="#111"/><rect x="5" y="5" width="5" height="5" fill="#111"/></pattern></defs>` + cloth('url(#pwchk)', 'stroke="#111" stroke-width="1"');
  } else if (flag === 'SC' || flag === 'VSC') {
    f = pole.replace('-150', '-140') + `<g class="board"><rect x="10" y="-160" width="${flag === 'SC' ? 44 : 56}" height="26" rx="3" fill="#FFD400" stroke="#14161C" stroke-width="2"/><text x="${flag === 'SC' ? 32 : 38}" y="-141" font-size="16" font-weight="900" fill="#14161C" text-anchor="middle">${flag}</text></g>`;
  } else if (flag) {
    const col = { YELLOW: '#FFD400', RED: '#E10600', CLEAR: '#1FB35A' }[flag] || '#1FB35A';
    f = pole + cloth(col);
  }
  const up = !!flag;
  return `<g class="marshal ${up ? 'waving' : ''} ${live ? 'live' : ''}">
    <ellipse cx="0" cy="0" rx="24" ry="5" fill="#000" opacity=".3"/>
    <rect x="-12" y="-34" width="9" height="34" rx="4" fill="#E0661B"/><rect x="3" y="-34" width="9" height="34" rx="4" fill="#E0661B"/>
    <rect x="-15" y="-4" width="12" height="6" rx="3" fill="#1C1C1C"/><rect x="3" y="-4" width="12" height="6" rx="3" fill="#1C1C1C"/>
    <rect x="-17" y="-80" width="34" height="50" rx="14" fill="#F07A22"/>
    <rect x="-17" y="-58" width="34" height="5" fill="#F4F4F4" opacity=".85"/>
    <path d="M-15 -70 C-30 -60 -30 -44 -24 -38" stroke="#F07A22" stroke-width="9" fill="none" stroke-linecap="round"/>
    <g class="arm"><path d="M15 -70 C26 -78 30 -88 30 -98" stroke="#F07A22" stroke-width="9" fill="none" stroke-linecap="round"/>${f}</g>
    <circle cx="0" cy="-96" r="18" fill="#F2C9A0"/>
    <path d="M-19 -100 C-18 -118 18 -118 19 -100 z" fill="#F4F4F4"/><rect x="-19" y="-103" width="38" height="5" rx="2.5" fill="#E0661B"/>
    <circle cx="-6" cy="-94" r="2.8" fill="#2B2320"/><circle cx="7" cy="-94" r="2.8" fill="#2B2320"/>
    ${flag === 'RED' ? '<ellipse cx="0.5" cy="-85" rx="4" ry="3.4" fill="#5A2A22"/>' : '<path d="M-5 -87 q5.5 6 11 0" stroke="#5A2A22" stroke-width="2.6" fill="none" stroke-linecap="round"/>'}
    <circle cx="-12" cy="-88" r="3" fill="#F28E7F" opacity=".5"/><circle cx="12" cy="-88" r="3" fill="#F28E7F" opacity=".5"/>
  </g>`;
}

/* ---------- the scene ---------- */
const VB_W = 1000, VB_H = 560;
function sceneSVG(m) {
  const R = rng(22);
  const night = m.phase === 'night', dusk = m.phase === 'dusk';
  const sky = night ? ['#0B1230', '#1E2550', '#3A3566'] : dusk ? ['#2E3570', '#9C5C7E', '#F29B6B'] : ['#5DB3E8', '#97D0F0', '#D6EEF8'];
  let s = `<defs>
    <linearGradient id="pwsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
    <linearGradient id="pwasph" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#26282F' : '#3B3E46'}"/><stop offset="1" stop-color="${night ? '#30323A' : '#4A4D56'}"/></linearGradient>
    <radialGradient id="pwpool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6D8" stop-opacity=".22"/><stop offset="1" stop-color="#FFF6D8" stop-opacity="0"/></radialGradient>
    <linearGradient id="pwbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D8" stop-opacity=".28"/><stop offset="1" stop-color="#FFF6D8" stop-opacity="0"/></linearGradient>
    <pattern id="pwchk2" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#F4F4F4"/><rect width="6" height="6" fill="#16171B"/><rect x="6" y="6" width="6" height="6" fill="#16171B"/></pattern>
    <pattern id="pwkerb" width="36" height="12" patternUnits="userSpaceOnUse"><rect width="36" height="12" fill="#F2F2F2"/><rect width="18" height="12" fill="#D7263D"/></pattern>
    <clipPath id="pwtick"><rect x="130" y="292" width="740" height="24" rx="3"/></clipPath>
    <clipPath id="pwscr"><rect x="398" y="62" width="204" height="92" rx="4"/></clipPath>
    <filter id="pwglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>`;
  s += `<rect width="${VB_W}" height="${VB_H}" fill="url(#pwsky)"/>`;
  /* stars / sun / moon */
  if (night || dusk) {
    for (let i = 0; i < 46; i++) {
      const x = R() * VB_W, y = R() * 150, r = R() * 1.4 + 0.5;
      s += `<circle class="star" style="animation-delay:${n1(R() * 4)}s" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="#fff" opacity="${night ? 0.8 : 0.35}"/>`;
    }
    s += night ? `<circle cx="880" cy="56" r="20" fill="#F4EEDC"/><circle cx="889" cy="50" r="18" fill="${sky[0]}"/>` : `<circle cx="860" cy="160" r="34" fill="#FFC27A" opacity=".85"/>`;
  } else {
    s += `<circle cx="860" cy="62" r="30" fill="#FFE38A"/><circle cx="860" cy="62" r="44" fill="#FFE38A" opacity=".25"/>`;
  }
  /* clouds */
  const cloudN = m.cloud > 70 ? 5 : m.cloud > 35 ? 3 : m.cloud > 10 ? 1 : 0;
  const cloudC = night ? '#3B4270' : dusk ? '#C995A8' : '#FFFFFF';
  for (let i = 0; i < cloudN; i++) {
    const x = 60 + i * 190 + R() * 40, y = 40 + R() * 60;
    s += `<g class="cloud" style="animation-delay:-${n1(R() * 60)}s" opacity="${m.rain ? 0.95 : 0.8}"><ellipse cx="${n1(x)}" cy="${n1(y)}" rx="46" ry="16" fill="${m.rain ? shade(cloudC, -0.35) : cloudC}"/><ellipse cx="${n1(x + 22)}" cy="${n1(y - 10)}" rx="26" ry="16" fill="${m.rain ? shade(cloudC, -0.35) : cloudC}"/></g>`;
  }
  /* skyline (generic, original) */
  const sk = night ? '#161B3A' : dusk ? '#55406A' : '#8FB8CF';
  s += `<path d="M0 190 L0 150 Q120 120 240 146 T470 138 T720 150 T1000 132 L1000 190z" fill="${shade(sk, 0.08)}" opacity=".9"/>`;
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 112 + R() * 30, w = 22 + R() * 26, h = 30 + R() * 70;
    s += `<rect x="${n1(x)}" y="${n1(190 - h)}" width="${n1(w)}" height="${n1(h)}" fill="${sk}"/>`;
    if (night) for (let j = 0; j < 4; j++) s += `<rect x="${n1(x + 4 + R() * (w - 8))}" y="${n1(194 - h + R() * (h - 10))}" width="3" height="3" fill="#FFD98A" opacity=".7"/>`;
  }
  /* floodlight towers (lit at night / dusk) */
  const lit = night || dusk;
  [[60, 120], [940, 120]].forEach(([x, top]) => {
    s += `<path d="M${x} 330 L${x} ${top + 18}" stroke="#565B66" stroke-width="5"/><rect x="${x - 22}" y="${top}" width="44" height="18" rx="3" fill="#3C4049"/>`;
    for (let k = 0; k < 4; k++) s += `<circle cx="${x - 15 + k * 10}" cy="${top + 9}" r="3.6" fill="${lit ? '#FFF8DC' : '#8C929E'}"/>`;
    if (lit) s += `<circle cx="${x}" cy="${top + 9}" r="26" fill="#FFF6D8" opacity=".25" filter="url(#pwglow)"/><path d="M${x - 20} ${top + 18} L${x < 500 ? 420 : 580} 480 L${x < 500 ? 120 : 880} 480z" fill="url(#pwbeam)" opacity=".55"/>`;
  });
  /* big screen */
  s += `<rect x="440" y="150" width="8" height="40" fill="#4A4E58"/><rect x="552" y="150" width="8" height="40" fill="#4A4E58"/>
    <rect x="392" y="56" width="216" height="104" rx="7" fill="#1B1D23" stroke="#4A4E58" stroke-width="3"/>
    <rect x="398" y="62" width="204" height="92" rx="4" fill="#0D0F14"/>`;
  s += `<g clip-path="url(#pwscr)">${m.screen}</g>`;
  /* grandstand */
  s += `<path d="M118 178 L882 178 L862 160 L138 160z" fill="${night ? '#2F3340' : '#D9DDE3'}"/>
    <rect x="118" y="176" width="764" height="6" fill="#E10600"/>
    <rect x="130" y="182" width="740" height="112" fill="${night ? '#252833' : '#8D96A3'}"/>`;
  [150, 330, 500, 670, 850].forEach((x) => { s += `<rect x="${x - 3}" y="182" width="6" height="112" fill="${night ? '#1A1C24' : '#6F7884'}"/>`; });
  const crowdCols = ['#E10600', '#F4F4F4', '#00D7B6', '#F47600', '#4781D7', '#FFD400', '#229971', '#ED1131', '#6C98FF', '#F2C9A0'];
  for (let row = 0; row < 6; row++) {
    const y = 194 + row * 16;
    s += `<rect x="134" y="${y + 5}" width="732" height="5" fill="${night ? '#1C1F28' : '#7A838F'}"/>`;
    s += `<g class="crowd r${row % 3}">`;
    for (let x = 140 + (row % 2) * 5; x < 862; x += 10.5) {
      if (R() < 0.12) continue;
      const cc = crowdCols[Math.floor(R() * crowdCols.length)];
      s += `<circle cx="${n1(x)}" cy="${y}" r="3.6" fill="${night ? shade(cc, -0.25) : cc}"/>`;
    }
    s += '</g>';
  }
  if (lit) s += `<rect x="130" y="182" width="740" height="112" fill="url(#pwpool)"/>`;
  /* LED ticker */
  s += `<rect x="126" y="288" width="748" height="32" rx="4" fill="#0E0F13"/><rect x="130" y="292" width="740" height="24" rx="3" fill="#15120A"/>`;
  const tick = esc(m.ticker);
  s += `<g clip-path="url(#pwtick)"><g class="ticker" style="animation-duration:${Math.max(16, Math.round(m.ticker.length * 0.32))}s"><text x="140" y="310" font-size="15" font-weight="700" fill="${m.tickerColor}" letter-spacing="1.5" font-family="'Courier New',monospace">${tick}&#160;&#160;&#160;&#160;&#9670;&#160;&#160;&#160;&#160;${tick}&#160;&#160;&#160;&#160;&#9670;&#160;&#160;&#160;&#160;</text></g></g>`;
  /* catch fence + barrier */
  s += `<rect x="0" y="320" width="${VB_W}" height="16" fill="${night ? '#5D626D' : '#B8BDC6'}"/><rect x="0" y="320" width="${VB_W}" height="3" fill="${night ? '#7A808C' : '#D7DBE1'}"/>`;
  for (let x = 6; x < VB_W; x += 44) s += `<rect x="${x}" y="324" width="22" height="8" rx="1" fill="${night ? '#4A4F59' : '#9CA2AC'}"/>`;
  /* track */
  s += `<rect x="0" y="336" width="${VB_W}" height="144" fill="url(#pwasph)"/>`;
  if (m.rain) s += `<rect x="0" y="336" width="${VB_W}" height="144" fill="#9FC7E8" opacity=".10"/><g opacity=".35">${[120, 330, 560, 820].map((x) => `<ellipse cx="${x}" cy="${430 + (x % 3) * 12}" rx="70" ry="5" fill="#BFD9F0"/>`).join('')}</g>`;
  s += `<rect x="0" y="340" width="${VB_W}" height="3" fill="#EDEDED" opacity=".85"/><rect x="0" y="472" width="${VB_W}" height="3" fill="#EDEDED" opacity=".85"/>`;
  s += `<rect x="0" y="404" width="${VB_W}" height="6" fill="#000" opacity=".12"/>`;
  if (lit) s += `<ellipse cx="300" cy="420" rx="260" ry="60" fill="url(#pwpool)"/><ellipse cx="720" cy="420" rx="260" ry="60" fill="url(#pwpool)"/>`;
  /* grid slots */
  [[742, 468], [636, 400], [500, 468], [394, 400], [258, 468], [152, 400]].forEach(([x, y]) => {
    s += `<path d="M${x - 4} ${y - 30} h14 M${x + 10} ${y - 30} v32" stroke="#F4F4F4" stroke-width="3" opacity=".7" fill="none"/>`;
  });
  /* start / finish line */
  s += `<polygon points="770,343 794,343 806,472 782,472" fill="url(#pwchk2)" opacity=".95"/>`;
  /* cars */
  s += m.cars;
  /* gantry */
  s += `<rect x="878" y="236" width="10" height="252" fill="#3E424C"/><rect x="694" y="234" width="194" height="30" rx="4" fill="#24262D"/>`;
  for (let i = 0; i < 5; i++) {
    const x = 704 + i * 34, on = i < m.lights;
    s += `<rect x="${x}" y="240" width="26" height="40" rx="5" fill="#111216"/>`;
    for (let j = 0; j < 2; j++) {
      const cy = 251 + j * 18;
      s += `<circle cx="${x + 13}" cy="${cy}" r="6.8" fill="${on ? '#FF1E12' : '#3A1414'}" class="${on && m.lightsFlash ? 'flash' : ''}"/>`;
      if (on) s += `<circle cx="${x + 13}" cy="${cy}" r="11" fill="#FF3B2E" opacity=".35" filter="url(#pwglow)"/>`;
    }
  }
  if (m.lightsGreen) for (let i = 0; i < 5; i++) s += `<circle cx="${717 + i * 34}" cy="${287}" r="3.4" fill="#2EE66B"/>`;
  /* kerb + grass */
  s += `<rect x="0" y="476" width="${VB_W}" height="12" fill="url(#pwkerb)"/>`;
  s += `<rect x="0" y="488" width="${VB_W}" height="${VB_H - 488}" fill="${night ? '#1E4430' : dusk ? '#3E6F48' : '#4E9A55'}"/>`;
  for (let i = 0; i < 40; i++) { const x = R() * VB_W, y = 496 + R() * 60; s += `<path d="M${n1(x)} ${n1(y)} l3 -7 l3 7" stroke="${night ? '#2A5A3F' : '#63B06A'}" stroke-width="2" fill="none"/>`; }
  /* tyre stack */
  s += `<g transform="translate(250 540)">${[0, 1, 2].map((k) => `<ellipse cx="0" cy="${-k * 11}" rx="20" ry="7" fill="#17181C"/><ellipse cx="0" cy="${-k * 11 - 2}" rx="9" ry="3" fill="#2E3038"/>`).join('')}<rect x="-20" y="-25" width="40" height="5" fill="#E10600" opacity=".8"/></g>`;
  /* pit board */
  s += `<g class="pitboard" transform="translate(70 548)"><path d="M0 0 V-120" stroke="#8B6A44" stroke-width="5"/>
    <rect x="-46" y="-178" width="92" height="88" rx="5" fill="#14161C" stroke="#E10600" stroke-width="3"/>
    ${m.board.map((t, i) => `<text x="0" y="${-150 + i * 26}" font-size="${i === 1 ? 23 : 18}" font-weight="900" fill="${i === 1 ? '#FFD400' : '#F4F4F4'}" text-anchor="middle" font-family="'Courier New',monospace">${esc(t)}</text>`).join('')}</g>`;
  /* marshal */
  s += `<g transform="translate(940 548)">${marshalArt(m.flag, m.live)}</g>`;
  /* rain */
  if (m.rain) { s += '<g class="rain">'; for (let i = 0; i < 70; i++) { const x = R() * VB_W, y = R() * VB_H; s += `<path d="M${n1(x)} ${n1(y)} l-6 16" stroke="#CFE6FA" stroke-width="1.6" opacity=".55"/>`; } s += '</g>'; }
  /* confetti on chequered */
  if (m.confetti) { s += '<g class="confetti">'; for (let i = 0; i < 46; i++) { const x = 480 + R() * 300, y = 260 + R() * 160; s += `<rect x="${n1(x)}" y="${n1(y)}" width="6" height="3" fill="${crowdCols[i % crowdCols.length]}" transform="rotate(${Math.round(R() * 180)} ${n1(x)} ${n1(y)})" style="animation-delay:-${n1(R() * 3)}s"/>`; } s += '</g>'; }
  return `<svg viewBox="0 0 ${VB_W} ${VB_H}" class="scene" role="img" aria-label="Race track scene">${s}</svg>`;
}

/* ---------- styles ---------- */
const CSS = `
:host{display:block;container-type:inline-size;-webkit-tap-highlight-color:transparent}
.card{position:relative;border-radius:24px;overflow:hidden;padding:16px 18px;
background:radial-gradient(ellipse 80% 70% at 30% 15%,#2A2D3A 0%,#1D1F29 55%,#15161D 100%);
font-family:Poppins,Nunito,'Segoe UI',Roboto,system-ui,sans-serif;color:#F2F3F7;user-select:none}
.card::before{content:'';position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#E10600 0 34%,transparent 34%)}
.muted{color:#9EA3B5}
.grid{display:grid;grid-template-columns:1fr;gap:12px}
.hdr{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.title{font-size:30px;font-weight:900;letter-spacing:-.5px;line-height:1;font-style:italic;font-family:'Formula1 Display',Poppins,system-ui,sans-serif;
text-shadow:0 1px 0 #B8BCCB,0 2px 0 #9DA2B3,0 3px 0 #82889B,0 6px 10px rgba(0,0,0,.45)}
.title i{color:#E10600;font-style:italic}
.hdr .sub{font-size:13px}
.hdr .sp{flex:1}
.pill{font:inherit;display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:700;color:#F2F3F7;background:rgba(255,255,255,.09);cursor:pointer}
.pill svg{width:16px;height:16px}
.pill.red{background:#E10600;color:#fff}
.pill.warn{background:rgba(255,196,0,.16);color:#FFD866;box-shadow:inset 0 0 0 1px rgba(255,212,0,.4)}
.scenewrap{position:relative;margin:2px -4px 0;border-radius:18px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.scene{width:100%;height:auto;display:block;aspect-ratio:${VB_W}/${VB_H}}
.scene .screen{cursor:pointer}
.panel{background:rgba(255,255,255,.055);border-radius:18px;padding:12px 14px;position:relative}
.panel h3{margin:0 0 8px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#9EA3B5;font-weight:700;display:flex;align-items:center;gap:8px}
.panel h3 .sp{flex:1}
.k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:#9EA3B5}
.status .gp{display:flex;align-items:center;gap:10px;margin-top:4px}
.status .gp img{width:34px;height:22px;border-radius:4px;object-fit:cover;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
.status .gp .cc{width:34px;height:22px;border-radius:4px;background:rgba(255,255,255,.12);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center}
.status .gp b{font-size:21px;line-height:1.1;font-weight:800}
.cd{display:flex;gap:8px;margin-top:10px;align-items:flex-end;flex-wrap:wrap}
.cd .u{background:#0F1016;border-radius:10px;padding:6px 9px 4px;text-align:center;min-width:46px;box-shadow:inset 0 -2px 0 rgba(225,6,0,.7)}
.cd .u b{display:block;font-size:24px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;font-family:'Courier New',monospace}
.cd .u small{font-size:9.5px;letter-spacing:.1em;color:#9EA3B5;text-transform:uppercase}
.cd .lbl{font-size:13px;line-height:1.25;margin-left:2px;padding-bottom:4px}
.cd .lbl b{display:block;font-size:15px}
.line{font-size:12.5px;margin-top:8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.warnrow{margin-top:8px;font-size:12px;padding:6px 10px;border-radius:10px;background:rgba(255,196,0,.12);color:#FFD866;display:flex;gap:6px;align-items:center;cursor:pointer}
.warnrow svg{width:16px;height:16px;flex:none}
.livehead{display:flex;align-items:center;gap:8px}
.dot{width:10px;height:10px;border-radius:50%;background:#E10600;box-shadow:0 0 0 0 rgba(225,6,0,.7);animation:pulse 1.4s infinite}
.flagchip{font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:8px;background:#1FB35A;color:#fff}
.flagchip.YELLOW,.flagchip.SC,.flagchip.VSC{background:#FFD400;color:#14161C}.flagchip.RED{background:#E10600}
.bar{height:8px;border-radius:4px;background:rgba(255,255,255,.12);margin-top:8px;overflow:hidden}
.bar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#E10600,#FF6A5E)}
.tower{display:grid;gap:5px;margin-top:10px}
.tower.full{max-height:280px;overflow-y:auto;scrollbar-width:thin;padding-right:4px;gap:4px}
.tower .r{display:grid;grid-template-columns:22px 4px 1fr auto;align-items:center;gap:8px;font-size:14px;font-weight:700}
.tower.full .r{font-size:12.5px}
.tower .r i{height:18px;border-radius:2px}
.tower.full .r i{height:15px}
.tower .r small{font-weight:500;color:#9EA3B5;font-size:12px;font-variant-numeric:tabular-nums}
.tower-bar{display:flex;align-items:center;justify-content:space-between;margin-top:8px;gap:8px}
.tower-tog{font:inherit;font-size:11px;font-weight:700;border:0;border-radius:999px;padding:3px 9px;cursor:pointer;background:rgba(255,255,255,.09);color:#C9CCD8}
.tower-tog:hover{background:rgba(255,255,255,.16);color:#fff}
.rc{font-size:12px;margin-top:8px;color:#C9CCD8;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.wk{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:6px}
.wk .s{border-radius:12px;padding:7px 4px 6px;text-align:center;background:rgba(255,255,255,.05);font-size:11px;line-height:1.25}
.wk .s b{display:block;font-size:14px;font-weight:800}
.wk .s.done{opacity:.4}.wk .s.done b{text-decoration:line-through}
.wk .s.next{background:rgba(225,6,0,.18);box-shadow:inset 0 0 0 1px rgba(255,90,80,.55)}
.wk .s.live{background:#E10600;color:#fff}
.wk .s.race b{color:#FFD400}.wk .s.live.race b{color:#fff}
.tabs{display:inline-flex;background:rgba(0,0,0,.25);border-radius:999px;padding:2px}
.tabs button{font:inherit;font-size:11px;font-weight:700;border:0;background:none;color:#9EA3B5;padding:3px 10px;border-radius:999px;cursor:pointer;letter-spacing:.04em;text-transform:none}
.tabs button.sel{background:#E10600;color:#fff}
.st{display:grid;gap:4px}
.st .r{display:grid;grid-template-columns:20px 4px minmax(0,1fr) 46px;align-items:center;gap:8px;font-size:13.5px;cursor:pointer}
.st .r .p{font-weight:800;color:#9EA3B5;text-align:right;font-variant-numeric:tabular-nums}
.st .r .sw{height:22px;border-radius:2px}
.st .r .nm{display:flex;flex-direction:column;min-width:0}
.st .r .nm b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15}
.st .r .tr{height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin-top:3px;overflow:hidden}
.st .r .tr i{display:block;height:100%;border-radius:2px}
.st .r .pt{text-align:right;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1}
.st .r .pt small{display:block;font-weight:500;font-size:10.5px;color:#9EA3B5}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pod{display:flex;align-items:flex-end;justify-content:center;gap:6px;height:96px;margin-top:2px}
.pod .c{flex:1;max-width:86px;display:flex;flex-direction:column;align-items:center;gap:4px}
.pod .t{font-size:12px;font-weight:800;padding:2px 8px;border-radius:7px}
.pod .b{width:100%;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,#3A3E4C,#2A2D38);display:flex;align-items:flex-start;justify-content:center;font-size:20px;font-weight:900;color:#D9DCE6;padding-top:4px}
.pod .b.p1{height:52px;background:linear-gradient(180deg,#B8902A,#7E621B);color:#FFF3C9}
.pod .b.p2{height:38px}.pod .b.p3{height:28px}
.pod .tm{font-size:10.5px;color:#9EA3B5;font-variant-numeric:tabular-nums}
.facts{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12.5px}
.facts dt{color:#9EA3B5}.facts dd{margin:0;font-weight:600}
.sea{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:2px;align-items:start}
.sea::before{content:'';position:absolute;left:2%;right:2%;top:11px;height:3px;border-radius:2px;background:rgba(255,255,255,.12)}
.sea .rd{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10px;cursor:default}
.sea .rd .o{width:22px;height:22px;border-radius:50%;background:#2A2D38;border:2px solid #3A3E4C;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;color:#9EA3B5;position:relative;z-index:1}
.sea .rd.done .o{border-color:var(--c);background:var(--c);color:var(--i)}
.sea .rd.shielded .o{border-color:#FFD400;background:#2A2618;color:#FFD866}
.sea .rd.shielded .w{color:#FFD866}
.sea .rd.next .o{border-color:#E10600;background:#14161C;color:#fff;animation:pulse 1.6s infinite}
.shieldbox{border-radius:14px;padding:12px 12px 11px;background:rgba(255,196,0,.07);box-shadow:inset 0 0 0 1px rgba(255,212,0,.28);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;min-height:92px}
.shieldbox.tall{min-height:140px;padding:16px 14px}
.shieldbox .sh-ic{width:28px;height:28px;border-radius:9px;background:rgba(255,212,0,.16);color:#FFD866;display:flex;align-items:center;justify-content:center}
.shieldbox .sh-ic svg{width:17px;height:17px}
.shieldbox .sh-t{font-size:13px;font-weight:800;color:#F6EDE0;line-height:1.2}
.shieldbox .sh-s{font-size:11.5px;color:#B9BCCC;line-height:1.35}
.shieldbox .sh-btn{margin-top:2px;font:inherit;font-size:11.5px;font-weight:700;border:0;border-radius:999px;padding:5px 12px;cursor:pointer;background:rgba(255,212,0,.18);color:#FFE28A;box-shadow:inset 0 0 0 1px rgba(255,212,0,.38);display:inline-flex;align-items:center;gap:5px}
.shieldbox .sh-btn:hover{background:rgba(255,212,0,.28)}
.shieldbox .sh-btn svg{width:14px;height:14px}
.sea .rd .w{font-weight:800;color:#C9CCD8;letter-spacing:.02em}
.sea .rd .cc{color:#6F7487;text-transform:uppercase}
.sea .rd.sprint .o::after{content:'';position:absolute;top:-4px;right:-4px;width:7px;height:7px;border-radius:50%;background:#FFD400}
.foot{font-size:10.5px;margin-top:8px;opacity:.5;display:flex;gap:10px;justify-content:flex-end}
.right,.col{display:flex;flex-direction:column;gap:12px;min-width:0}
.right{container-type:inline-size}
@container (min-width: 620px){
  .grid{grid-template-columns:minmax(0,1.6fr) minmax(330px,1fr);grid-template-rows:auto minmax(0,1fr);column-gap:16px;row-gap:12px}
  .hdr{grid-column:1 / -1}
  .left{grid-column:1;grid-row:2;display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0}
  .right{grid-column:2;grid-row:2;min-height:0}
  .scenewrap{background:#0F1016;display:flex;justify-content:center;align-items:center}
  .scene{max-width:100%}
  @media (min-height: 560px){
    .card{box-sizing:border-box;height:calc(100vh - var(--pw-offset, 56px));height:calc(100dvh - var(--pw-offset, 56px));display:flex;flex-direction:column}
    .grid{flex:1 1 auto;min-height:0}
    .scenewrap{flex:1 1 0;min-height:180px}
    .scene{height:100%;width:auto}
    .duo{flex:none}
    .right{overflow-y:auto;scrollbar-width:thin}
  }
}
@container (max-width: 760px){.sea .rd{font-size:8.5px}.sea .rd .w{letter-spacing:-.02em}.sea .rd .o{width:19px;height:19px;font-size:8.5px}.sea::before{top:9px}}
/* unfolded foldables and small tablets (620-899px) get the wide layout with balanced columns */
@container (min-width: 620px) and (max-width: 899px){.grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:12px;align-items:start}
  .card{height:auto;display:block}.left{align-self:start}.scenewrap{flex:none;min-height:0}.scene{height:auto;width:100%}.right{overflow:visible}}
@container (max-width: 619px){.left{display:contents}.hdr{order:0}.scenewrap{order:1}.right{order:2}.duo{order:3}}
@container (max-width: 520px){.card{padding:12px}.title{font-size:25px}.duo{grid-template-columns:1fr}.scenewrap{margin:2px -6px 0}
  .sea{grid-template-columns:repeat(12,minmax(0,1fr));row-gap:8px}.sea::before{display:none}.wk .s{padding:6px 2px}.wk .s b{font-size:12.5px}.wk{gap:4px}.cd .u b{font-size:21px}.cd .u{min-width:40px}}
/* sheet */
.sheet{position:fixed;inset:0;background:rgba(8,9,12,.65);display:none;align-items:center;justify-content:center;z-index:5;padding:14px}
.sheet.show{display:flex}
.box{background:#22242F;border-radius:22px;padding:16px 18px;box-shadow:0 18px 40px rgba(0,0,0,.5);width:min(560px,100%);max-height:100%;overflow:auto}
.box .bh{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.box .bh b{font-size:19px;flex:1}
.box .x{font:inherit;border:0;background:rgba(255,255,255,.08);color:#F2F3F7;border-radius:50%;width:34px;height:34px;cursor:pointer;font-size:18px}
.sec{background:rgba(255,255,255,.05);border-radius:16px;padding:12px 14px;margin-top:10px}
.sec h4{margin:0 0 8px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#9EA3B5;display:flex;gap:8px;align-items:center}
.sec h4 .sp{flex:1}
.sec p{margin:6px 0 0;font-size:12px;color:#9EA3B5;line-height:1.4}
.btns{display:flex;gap:6px;flex-wrap:wrap}
.b{font:inherit;font-size:13px;font-weight:700;border:0;border-radius:12px;padding:9px 12px;cursor:pointer;color:#F2F3F7;background:rgba(255,255,255,.09);display:inline-flex;align-items:center;gap:6px}
.b svg{width:18px;height:18px}
.b:active{transform:scale(.97)}
.b.pri{background:#E10600;color:#fff}.b.on{background:rgba(31,179,90,.25);box-shadow:inset 0 0 0 1px rgba(31,179,90,.6)}
.b.sel{background:#E10600;color:#fff}
.b[disabled]{opacity:.4;pointer-events:none}
.num{display:flex;align-items:center;gap:8px}
.num b{font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;min-width:74px;text-align:center}
select{font:inherit;font-size:13px;background:#14161C;color:#F2F3F7;border:1px solid #3A3E4C;border-radius:10px;padding:8px 10px;flex:1;min-width:0}
.toast{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);background:#0F1016;color:#fff;border-radius:12px;padding:8px 14px;font-size:13px;opacity:0;transition:opacity .25s;pointer-events:none;z-index:6}
.toast.show{opacity:1}
/* animation */
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(225,6,0,.6)}70%{box-shadow:0 0 0 8px rgba(225,6,0,0)}100%{box-shadow:0 0 0 0 rgba(225,6,0,0)}}
@keyframes tick{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes twinkle{0%,100%{opacity:.85}50%{opacity:.2}}
@keyframes drift{from{transform:translateX(-60px)}to{transform:translateX(60px)}}
@keyframes cheer{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes wave{0%,100%{transform:skewY(0)}50%{transform:skewY(-6deg) scaleX(.94)}}
@keyframes armwave{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}
@keyframes drive{from{transform:translateX(-300px)}to{transform:translateX(1300px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes idle{0%,100%{transform:translateY(0)}50%{transform:translateY(-.8px)}}
@keyframes flash{0%,49%{opacity:1}50%,100%{opacity:.15}}
@keyframes fall{from{transform:translateY(-40px) rotate(0)}to{transform:translateY(140px) rotate(320deg)}}
@keyframes rain{from{transform:translate(0,-40px)}to{transform:translate(-12px,40px)}}
@keyframes haze{0%,100%{opacity:.0}50%{opacity:.35}}
.scene .ticker{transform-box:fill-box;animation:tick 24s linear infinite}
.scene .star{animation:twinkle 3.5s ease-in-out infinite}
.scene .cloud{animation:drift 40s ease-in-out infinite alternate}
.scene .crowd.r1{animation-delay:.25s}.scene .crowd.r2{animation-delay:.5s}
.scene.live .crowd{animation:cheer .9s ease-in-out infinite}
.scene .marshal.waving .arm{transform-box:fill-box;transform-origin:0% 100%;animation:armwave 1.1s ease-in-out infinite}
.scene .marshal .flag{transform-box:fill-box;transform-origin:0 50%;animation:wave .7s ease-in-out infinite}
.scene .racer{animation:drive var(--t,6s) linear infinite;animation-delay:var(--d,0s)}
.scene .racer .whl{transform-origin:0 0;animation:spin .25s linear infinite}
.scene .racer .lines{animation:haze .4s linear infinite}
.scene .grid .car{animation:idle 1.6s ease-in-out infinite}
.scene .flash{animation:flash 1s steps(1) infinite}
.scene .sclight.b{animation:flash .6s steps(1) infinite}.scene .sclight.a{animation:flash .6s steps(1) infinite .3s}
.scene .confetti rect{transform-box:fill-box;animation:fall 2.6s linear infinite}
.scene .rain{animation:rain .5s linear infinite}
@media (prefers-reduced-motion: reduce){.scene *{animation:none!important}}
`;

const ICON = {
  tune: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17v2h6v-2H3M3 5v2h10V5H3m10 16v-2h8v-2h-8v-2h-2v6h2M7 9v2H3v2h4v2h2V9H7m14 4v-2H11v2h10m-6-4h2V7h4V5h-4V3h-2v6Z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13 14h-2V9h2m0 9h-2v-2h2M1 21h22L12 2 1 21Z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.14v14l11-7-11-7Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14 19h4V5h-4M6 19h4V5H6v14Z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 18H6V6h12v12Z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11.5 12 20 18V6m-9 12V6l-8.5 6 8.5 6Z"/></svg>',
  fwd: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13 6v12l8.5-6M4 18l8.5-6L4 6v12Z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z"/></svg>',
  load: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 20h14v-2H5m14-9h-4V3H9v6H5l7 7 7-7Z"/></svg>',
  leds: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21 17H3V5h18m0-2H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4Zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8Z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5ZM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5Zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3Z"/></svg>',
};

/* ---------- card ---------- */
const fmtHMS = (sec) => { const t = Math.max(0, Math.floor(Number(sec) || 0)); const p = (n) => String(n).padStart(2, '0'); return `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`; };

class PitWallCard extends HTMLElement {
  setConfig(config) {
    const d = {
      title: 'Pit Wall',
      next_race: 'sensor.f1_next_race', weather: 'sensor.f1_weather', track_time: 'sensor.f1_race_track_time',
      race_week: 'binary_sensor.f1_race_week', season: 'sensor.f1_current_season', season_results: 'sensor.f1_season_results',
      last_race: 'sensor.f1_last_race_results', driver_standings: 'sensor.f1_driver_standings',
      constructor_standings: 'sensor.f1_constructor_standings', driver_list: 'sensor.f1_driver_list',
      session_status: 'sensor.f1_session_status', current_session: 'sensor.f1_current_session', track_status: 'sensor.f1_track_status',
      safety_car: 'binary_sensor.f1_safety_car', lap_count: 'sensor.f1_race_lap_count', time_remaining: 'sensor.f1_session_session_time_remaining',
      time_elapsed: 'sensor.f1_session_session_time_elapsed', track_weather: 'sensor.f1_track_weather',
      race_control: 'sensor.f1_officials_race_control', top_three: ['sensor.f1_drivers_top_three_p1', 'sensor.f1_drivers_top_three_p2', 'sensor.f1_drivers_top_three_p3'],
      driver_positions: 'sensor.f1_driver_positions',
      season_calendar: 'calendar.f1_season_calendar',
      current_tyres: 'sensor.f1_drivers_current_tyres',
      no_spoiler: 'switch.f1_no_spoiler_mode', token_expires: 'sensor.f1_system_f1_f1tv_token_expires_at',
      leds: '', leds_active: '',
      lights: {},
      temperature_unit: 'auto',
      time_format: 'auto',
      show_full_tower: false,
      offseason_switch_days: 30,
      spoiler_shield: true, spoiler_delay_hours: 48, race_duration_hours: 2, spoiler_scope: {},
      replay: {}, delay: {},
    };
    this._rawConfig = Object.assign({}, config || {});
    this._c = Object.assign({}, d, config || {});
    this._c.lights = Object.assign({
      entity: this._c.leds || '',
      active: this._c.leds_active || '',
      toggle: '',
      label: 'Race Lights',
    }, (config || {}).lights || {});
    this._revealed = this._loadRevealed();
    this._shieldOn = this._loadShieldOn();
    this._shieldHours = this._loadShieldHours();
    this._shieldScope = this._loadShieldScope();
    this._tempUnit = this._loadTempUnit();
    this._timeFmt = this._loadTimeFmt();
    this._towerFull = this._loadTowerFull();
    this._c.replay = Object.assign({
      status: 'sensor.f1_replay_status', year: 'select.f1_replay_year', session: 'select.f1_replay_session',
      refresh: 'button.f1_replay_refresh_sessions', load: 'button.f1_replay_load', play: 'button.f1_replay_play',
      pause: 'button.f1_replay_pause', stop: 'button.f1_replay_stop', back: 'button.f1_replay_back_30',
      forward: 'button.f1_replay_forward_30', skip_script: 'script.f1_replay_skip_forward',
      player: 'media_player.f1_replay_player',
    }, (config || {}).replay || {});
    this._c.delay = Object.assign({
      value: 'number.f1_live_delay', reference: 'select.f1_live_delay_reference',
      calibrate: 'switch.f1_delay_calibration', match: 'button.f1_match_live_delay',
    }, (config || {}).delay || {});
    this._discoveredCount = -1;
    this._tab = this._tab || 'drivers';
    if (this._c.height_offset != null) this.style.setProperty('--pw-offset', `${Number(this._c.height_offset) || 0}px`);
    this._built = false;
    if (this.shadowRoot) this.shadowRoot.innerHTML = '';
  }
  getCardSize() { return 12; }
  static getStubConfig() { return {}; }

  connectedCallback() {
    if (!this._timer) this._timer = setInterval(() => { if (this._hass) this._render(true); }, 1000);
  }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }

  _autoDiscover(h) {
    if (!h || !h.states) return;
    const keys = Object.keys(h.states);
    if (keys.length === this._discoveredCount) return;
    this._discoveredCount = keys.length;
    const raw = this._rawConfig || {};
    const find = (dom, suffixes, needF1 = true) => {
      const domPrefix = `${dom}.`;
      const cand = keys.filter((k) => k.startsWith(domPrefix));
      const f1Cand = cand.filter((k) => /(^|\.)(f1|formula)[_0-9]|_f1_/i.test(k));
      for (const sfx of suffixes) {
        const tail = `_${sfx}`;
        const hitF1 = f1Cand.find((k) => k.endsWith(tail));
        if (hitF1) return hitF1;
        if (!needF1) {
          const hitAny = cand.find((k) => k.endsWith(tail));
          if (hitAny) return hitAny;
        }
      }
      return null;
    };
    const resolveKey = (obj, prop, rawObj, dom, suffixes, needF1 = true) => {
      if (rawObj && rawObj[prop]) return; // respect explicit user YAML override
      if (obj[prop] && h.states[obj[prop]]) return; // default already exists
      const hit = find(dom, suffixes, needF1);
      if (hit) obj[prop] = hit;
    };
    const c = this._c;
    resolveKey(c, 'next_race', raw, 'sensor', ['next_race'], true);
    resolveKey(c, 'weather', raw, 'sensor', ['weather'], true);
    resolveKey(c, 'track_time', raw, 'sensor', ['race_track_time', 'track_time'], true);
    resolveKey(c, 'race_week', raw, 'binary_sensor', ['race_week'], true);
    resolveKey(c, 'season', raw, 'sensor', ['current_season'], true);
    resolveKey(c, 'season_results', raw, 'sensor', ['season_results'], true);
    resolveKey(c, 'last_race', raw, 'sensor', ['last_race_results'], true);
    resolveKey(c, 'driver_standings', raw, 'sensor', ['driver_standings'], true);
    resolveKey(c, 'constructor_standings', raw, 'sensor', ['constructor_standings'], true);
    resolveKey(c, 'driver_list', raw, 'sensor', ['driver_list'], true);
    resolveKey(c, 'session_status', raw, 'sensor', ['session_status'], true);
    resolveKey(c, 'current_session', raw, 'sensor', ['current_session'], true);
    resolveKey(c, 'track_status', raw, 'sensor', ['track_status'], true);
    resolveKey(c, 'safety_car', raw, 'binary_sensor', ['safety_car'], true);
    resolveKey(c, 'lap_count', raw, 'sensor', ['race_lap_count', 'lap_count'], true);
    resolveKey(c, 'time_remaining', raw, 'sensor', ['session_time_remaining', 'time_remaining'], true);
    resolveKey(c, 'race_control', raw, 'sensor', ['officials_race_control', 'race_control'], true);
    resolveKey(c, 'time_elapsed', raw, 'sensor', ['session_time_elapsed', 'time_elapsed'], true);
    resolveKey(c, 'track_weather', raw, 'sensor', ['session_track_weather', 'track_weather'], true);
    resolveKey(c, 'driver_positions', raw, 'sensor', ['drivers_driver_positions', 'driver_positions'], true);
    resolveKey(c, 'season_calendar', raw, 'calendar', ['season_calendar'], true);
    resolveKey(c, 'current_tyres', raw, 'sensor', ['drivers_current_tyres', 'current_tyres'], true);
    resolveKey(c, 'no_spoiler', raw, 'switch', ['no_spoiler_mode'], true);
    resolveKey(c, 'token_expires', raw, 'sensor', ['f1tv_token_expires_at', 'token_expires_at'], false);
    if (!raw.top_three) {
      ['p1', 'p2', 'p3'].forEach((p, idx) => {
        if (c.top_three[idx] && h.states[c.top_three[idx]]) return;
        const hit = find('sensor', [`top_three_${p}`, `drivers_top_three_${p}`], true);
        if (hit) c.top_three[idx] = hit;
      });
    }
    const rr = raw.replay || {};
    resolveKey(c.replay, 'status', rr, 'sensor', ['replay_status'], true);
    resolveKey(c.replay, 'year', rr, 'select', ['replay_year'], true);
    resolveKey(c.replay, 'session', rr, 'select', ['replay_session'], true);
    resolveKey(c.replay, 'refresh', rr, 'button', ['replay_refresh_sessions'], true);
    resolveKey(c.replay, 'load', rr, 'button', ['replay_load'], true);
    resolveKey(c.replay, 'play', rr, 'button', ['replay_play'], true);
    resolveKey(c.replay, 'pause', rr, 'button', ['replay_pause'], true);
    resolveKey(c.replay, 'stop', rr, 'button', ['replay_stop'], true);
    resolveKey(c.replay, 'back', rr, 'button', ['replay_back_30'], true);
    resolveKey(c.replay, 'forward', rr, 'button', ['replay_forward_30'], true);
    resolveKey(c.replay, 'player', rr, 'media_player', ['replay_player'], true);
    const rd = raw.delay || {};
    resolveKey(c.delay, 'value', rd, 'number', ['live_delay'], true);
    resolveKey(c.delay, 'reference', rd, 'select', ['live_delay_reference'], true);
    resolveKey(c.delay, 'calibrate', rd, 'switch', ['delay_calibration'], true);
    resolveKey(c.delay, 'match', rd, 'button', ['match_live_delay'], true);
  }

  set hass(h) {
    this._hass = h;
    if (!this._built) this._build();
    this._autoDiscover(h);
    const ids = this._watchIds();
    const sig = ids.map((e) => { const s = h.states[e]; return s ? s.state + '|' + s.last_updated : '-'; }).join(';');
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }

  _watchIds() {
    const c = this._c;
    return [c.next_race, c.weather, c.track_time, c.race_week, c.season, c.season_results, c.last_race, c.driver_standings,
      c.constructor_standings, c.driver_list, c.session_status, c.current_session, c.track_status, c.safety_car, c.lap_count,
      c.time_remaining, c.time_elapsed, c.track_weather, c.race_control, ...c.top_three, c.driver_positions, c.season_calendar, c.current_tyres, c.no_spoiler, c.token_expires,
      c.lights.entity, c.lights.active, c.lights.toggle,
      ...Object.values(c.replay), ...Object.values(c.delay)].filter(Boolean);
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><div class="card"><div class="grid" id="main"></div><div class="sheet" id="sheet"></div><div class="toast" id="toast"></div></div>`;
    this._main = root.getElementById('main');
    this._slots = null;
    this._sheet = root.getElementById('sheet');
    this._toast = root.getElementById('toast');
    root.querySelector('.card').addEventListener('click', (e) => this._onClick(e));
    root.querySelector('.card').addEventListener('change', (e) => this._onChange(e));
    this._built = true;
  }

  /* ---------- state helpers ---------- */
  _st(e) { return e && this._hass.states[e]; }
  _v(e) { const s = this._st(e); return s ? s.state : undefined; }
  _a(e, k) { const s = this._st(e); return s && s.attributes ? s.attributes[k] : undefined; }
  _ok(e) { return !BAD.includes(this._v(e)); }
  _tz() { return (this._hass.config && this._hass.config.time_zone) || undefined; }
  _normTimeFmt(f) {
    const s = String(f || 'auto').trim().toLowerCase();
    if (s === '24' || s === '24h' || s === '24hr' || s === 'hour24') return '24h';
    if (s === '12' || s === '12h' || s === '12hr' || s === 'hour12' || s === 'ampm') return '12h';
    return 'auto';
  }
  _loadTimeFmt() {
    const rawCfg = this._rawConfig && this._rawConfig.time_format;
    const cfg = this._normTimeFmt(rawCfg != null ? rawCfg : this._c.time_format);
    try {
      const saved = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_TIME_KEY);
      if (saved) return this._normTimeFmt(saved);
    } catch (_) {}
    return cfg;
  }
  _saveTimeFmt() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_TIME_KEY, this._timeFmt || 'auto'); } catch (_) {}
  }
  _use24h() {
    if (this._timeFmt === '24h') return true;
    if (this._timeFmt === '12h') return false;
    // HA profile setting: '12', '24', 'language' (follow HA language) or 'system' (follow the browser).
    const loc = this._hass && this._hass.locale;
    const tf = loc && loc.time_format;
    if (tf === '24') return true;
    if (tf === '12') return false;
    try {
      const lang = tf === 'system' ? undefined : ((loc && loc.language) || (this._hass && this._hass.language) || undefined);
      return !new Intl.DateTimeFormat(lang, { hour: 'numeric' }).resolvedOptions().hour12;
    } catch (_) {
      return false;
    }
  }
  _fmt(d, o) {
    const use24 = this._use24h();
    const loc = use24 ? 'en-GB' : 'en-US';
    const opts = Object.assign({ timeZone: this._tz() }, o);
    if (opts.hour) {
      opts.hour12 = !use24;
      opts.hour = use24 ? '2-digit' : 'numeric';
    }
    try { return new Intl.DateTimeFormat(loc, opts).format(d); } catch (e) { delete opts.timeZone; return new Intl.DateTimeFormat(loc, opts).format(d); }
  }
  _when(d) { return `${this._fmt(d, { weekday: 'short' })} ${this._fmt(d, { hour: 'numeric', minute: '2-digit' })}`; }
  _sessTime(d) {
    const t = this._fmt(d, { hour: 'numeric', minute: '2-digit' });
    return this._use24h() ? t : t.replace(':00', '').replace(' ', '').toLowerCase();
  }

  _teams() {
    if (this._teamCache && this._teamCache.k === this._v(this._c.driver_list) + this._v(this._c.driver_standings)) return this._teamCache;
    const byTla = {}, byTeam = {}, byNum = {};
    const dlRaw = this._a(this._c.driver_list, 'drivers') || [];
    const dlArr = Array.isArray(dlRaw) ? dlRaw : Object.values(dlRaw || {});
    dlArr.forEach((d) => {
      if (!d) return;
      const info = { tla: d.tla, color: d.team_color || '#888', num: d.racing_number, team: d.team, name: d.last_name };
      if (d.tla) byTla[d.tla] = info;
      if (d.racing_number != null) byNum[String(d.racing_number)] = info;
    });
    (this._a(this._c.driver_standings, 'driver_standings') || []).forEach((r) => {
      const code = r.Driver && r.Driver.code, con = r.Constructors && r.Constructors[0];
      if (con && byTla[code] && !byTeam[con.constructorId]) byTeam[con.constructorId] = byTla[code].color;
    });
    Object.keys(TEAM_FALLBACK).forEach((k) => { if (!byTeam[k]) byTeam[k] = TEAM_FALLBACK[k]; });
    this._teamCache = { k: this._v(this._c.driver_list) + this._v(this._c.driver_standings), byTla, byTeam, byNum };
    return this._teamCache;
  }
  _drv(tla, conId) {
    const t = this._teams();
    const d = t.byTla[tla] || {};
    return { color: d.color || t.byTeam[conId] || '#8A8F9C', num: d.num || '', team: d.team || '' };
  }

  _parseSeasonRace(r) {
    if (!r || !r.date) return null;
    const iso = (obj) => (obj && obj.date ? `${obj.date}T${obj.time || '12:00:00Z'}` : null);
    const raceIso = `${r.date}T${r.time || '14:00:00Z'}`;
    const raceStart = Date.parse(raceIso);
    if (!isFinite(raceStart)) return null;
    const circ = r.Circuit || {}, loc = circ.Location || {};
    return {
      season: String(r.season || ''),
      round: String(r.round || ''),
      raceName: r.raceName || 'Grand Prix',
      raceIso,
      raceStart,
      sessions: {
        first_practice: iso(r.FirstPractice),
        second_practice: iso(r.SecondPractice),
        third_practice: iso(r.ThirdPractice),
        sprint_qualifying: iso(r.SprintQualifying),
        sprint: iso(r.Sprint),
        qualifying: iso(r.Qualifying),
        race: raceIso,
      },
      circuitName: circ.circuitName || '',
      locality: loc.locality || '',
      country: loc.country || '',
      countryCode: r.country_code && r.country_code !== 'None' ? r.country_code : '',
      flagUrl: r.country_flag_url || '',
      outlineUrl: r.circuit_outline_url || '',
      scheduledLaps: r.scheduled_laps || '',
    };
  }
  _lastRaceMeta() {
    const lr = this._c.last_race;
    const raceName = this._a(lr, 'race_name');
    if (!raceName) return null;
    const raceIso = this._a(lr, 'race_start_utc') || this._a(lr, 'race_start') || '';
    const raceStart = raceIso ? Date.parse(raceIso) : NaN;
    const round = String(this._a(lr, 'round') || '');
    const seasonRaces = this._a(this._c.season, 'races') || [];
    const match = seasonRaces.find((r) => String(r.round) === round && String(r.raceName || '').toLowerCase() === String(raceName).toLowerCase());
    if (match) return this._parseSeasonRace(match);
    return {
      season: String(this._a(this._c.season, 'season') || (isFinite(raceStart) ? new Date(raceStart).getUTCFullYear() : '')),
      round,
      raceName,
      raceIso,
      raceStart,
      sessions: isFinite(raceStart) ? { race: raceIso } : {},
      circuitName: this._a(lr, 'circuit_name') || '',
      locality: this._a(lr, 'circuit_locality') || '',
      country: this._a(lr, 'circuit_country') || '',
      countryCode: '',
      flagUrl: '',
      outlineUrl: '',
      scheduledLaps: '',
    };
  }
  _weekend(now, focus) {
    const nr = this._c.next_race;
    const out = [];
    const sessMap = focus && focus.race && focus.race.sessions;
    SESSIONS.forEach(([key, short, long, mins]) => {
      const iso = sessMap ? sessMap[key] : this._a(nr, `${key}_start_utc`);
      if (!iso) return;
      const t = new Date(iso);
      if (isNaN(t)) return;
      const end = new Date(t.getTime() + mins * 60000);
      out.push({ key, short, long, start: t, end, state: now >= end ? 'done' : now >= t ? 'live' : 'up' });
    });
    out.sort((a, b) => a.start - b.start);
    const nx = out.find((s) => s.state !== 'done');
    if (nx && nx.state === 'up') nx.state = 'next';
    return out;
  }

  _mode() {
    const st = this._v(this._c.session_status);
    const s = this._st(this._c.session_status);
    if (['live', 'suspended', 'break', 'pre'].includes(st)) return st;
    if (['finished', 'finalised', 'ended'].includes(st) && s && (Date.now() - new Date(s.last_changed).getTime()) < 3 * 3600e3) return 'finished';
    return 'idle';
  }

  _tyreColor(tla) {
    if (!tla) return '#E10600';
    const list = this._a(this._c.current_tyres, 'drivers') || [];
    const hit = list.find((d) => d && d.tla === tla);
    if (!hit) return '#E10600';
    const key = String(hit.compound || '').toUpperCase();
    return TYRE_COLORS[key] || hit.compound_color || '#E10600';
  }
  _latestLap(d) {
    if (!d) return '';
    if (d.in_pit) return 'PIT';
    if (d.retired || d.stopped) return 'OUT';
    const direct = d.last_lap_time || d.lap_time || d.best_lap_time || d.gap_to_leader || d.interval;
    if (direct && !BAD.includes(String(direct))) return String(direct);
    const lt = d.lap_times;
    if (Array.isArray(lt) && lt.length) {
      const last = lt[lt.length - 1];
      return typeof last === 'object' ? (last.time || last.lap_time || '') : String(last || '');
    }
    if (lt && typeof lt === 'object') {
      const ks = Object.keys(lt).sort((a, b) => Number(a) - Number(b));
      const v = ks.length ? lt[ks[ks.length - 1]] : '';
      if (v && !BAD.includes(String(v))) return String(v);
    }
    return '';
  }
  _positions() {
    const raw = this._a(this._c.driver_positions, 'drivers');
    if (!raw) return [];
    const list = Array.isArray(raw)
      ? raw
      : (typeof raw === 'object' ? Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? Object.assign({ _k: k }, v) : null)) : []);
    const teams = this._teams();
    const out = [];
    list.forEach((d) => {
      if (!d) return;
      const pos = Number(d.current_position ?? d.position ?? d.pos);
      if (!isFinite(pos) || pos <= 0) return;
      const numRaw = d.racing_number ?? d.driver_number ?? d.number ?? d._k;
      const byNum = numRaw != null ? teams.byNum[String(numRaw)] : null;
      const tla = d.tla || d.code || d.driver_code || (byNum && byNum.tla) || (numRaw != null ? `#${numRaw}` : '');
      if (!tla) return;
      const info = this._drv(tla);
      out.push({
        pos,
        tla,
        color: d.team_color || (byNum && byNum.color) || info.color,
        num: numRaw || info.num || '',
        lap: this._latestLap(d),
        team: d.team || d.team_name || (byNum && byNum.team) || info.team,
        tyre: this._tyreColor(tla),
      });
    });
    out.sort((a, b) => a.pos - b.pos);
    return out;
  }
  _top3() {
    const t3 = this._c.top_three.map((e, i) => {
      if (!this._ok(e)) return null;
      const a = this._st(e).attributes || {};
      const tla = a.tla || this._v(e);
      if (BAD.includes(tla)) return null;
      return { pos: i + 1, tla, color: a.team_color || this._drv(tla).color, num: a.racing_number || this._drv(tla).num, lap: a.lap_time, team: a.team, tyre: this._tyreColor(tla) };
    }).filter(Boolean);
    if (t3.length >= 3) return t3;
    const pos = this._positions();
    if (!pos.length) return t3;
    if (!t3.length) return pos.slice(0, 3);
    const merged = pos.slice(0, 3);
    t3.forEach((d) => { if (d.pos >= 1 && d.pos <= 3) merged[d.pos - 1] = Object.assign({}, merged[d.pos - 1] || {}, d); });
    return merged.filter(Boolean);
  }
  _field(top) {
    const pos = this._positions();
    if (!pos.length) return top;
    const merged = pos.slice();
    top.forEach((d, idx) => {
      if (!d) return;
      if (merged[idx] && merged[idx].tla === d.tla && d.lap) merged[idx] = Object.assign({}, merged[idx], { lap: d.lap });
    });
    return merged;
  }

  _loadRevealed() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_REVEAL_KEY);
      if (raw) { const obj = JSON.parse(raw); if (obj && typeof obj === 'object') return obj; }
    } catch (_) {}
    return {};
  }
  _saveRevealed() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_REVEAL_KEY, JSON.stringify(this._revealed || {})); } catch (_) {}
  }
  _loadShieldOn() {
    const defOn = this._c.spoiler_shield !== false && Number(this._c.spoiler_delay_hours) > 0;
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_SHIELD_KEY);
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch (_) {}
    return defOn;
  }
  _saveShieldOn() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_SHIELD_KEY, this._shieldOn ? '1' : '0'); } catch (_) {}
  }
  _loadShieldHours() {
    const defH = Math.max(1, Math.min(168, Number(this._c.spoiler_delay_hours) || 48));
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_DELAY_KEY);
      const n = Number(raw);
      if (raw != null && isFinite(n) && n >= 1 && n <= 168) return Math.round(n);
    } catch (_) {}
    return defH;
  }
  _saveShieldHours() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_DELAY_KEY, String(this._shieldHours)); } catch (_) {}
  }
  _loadShieldScope() {
    const base = Object.assign({}, DEFAULT_SHIELD_SCOPE, this._c.spoiler_scope || {});
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_SCOPE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          Object.keys(DEFAULT_SHIELD_SCOPE).forEach((k) => { if (typeof obj[k] === 'boolean') base[k] = obj[k]; });
        }
      }
    } catch (_) {}
    return base;
  }
  _saveShieldScope() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_SCOPE_KEY, JSON.stringify(this._shieldScope || DEFAULT_SHIELD_SCOPE)); } catch (_) {}
  }
  _normUnit(u) {
    const s = String(u || 'auto').trim().toLowerCase();
    if (s === 'c' || s === '°c' || s === 'celsius' || s === 'metric') return 'C';
    if (s === 'f' || s === '°f' || s === 'fahrenheit' || s === 'imperial') return 'F';
    return 'auto';
  }
  _loadTempUnit() {
    const rawCfg = this._rawConfig && (this._rawConfig.temperature_unit ?? this._rawConfig.units);
    const cfg = this._normUnit(rawCfg != null ? rawCfg : this._c.temperature_unit);
    try {
      const saved = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_UNIT_KEY);
      if (saved) return this._normUnit(saved);
    } catch (_) {}
    return cfg;
  }
  _saveTempUnit() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_UNIT_KEY, this._tempUnit || 'auto'); } catch (_) {}
  }
  _loadTowerFull() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(PWC_TOWER_KEY);
      if (raw === '1' || raw === 'true') return true;
      if (raw === '0' || raw === 'false') return false;
    } catch (_) {}
    return !!this._c.show_full_tower;
  }
  _saveTowerFull() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PWC_TOWER_KEY, this._towerFull ? '1' : '0'); } catch (_) {}
  }
  _useCelsius() {
    if (this._tempUnit === 'C') return true;
    if (this._tempUnit === 'F') return false;
    const haU = this._hass && this._hass.config && this._hass.config.unit_system && this._hass.config.unit_system.temperature;
    return String(haU || '').toUpperCase().includes('C');
  }
  _sessShielded(name, sc) {
    const s = String(name || '').trim();
    if (!s) return false;
    if (/^(practice\s*[123]|fp[123])$/i.test(s)) return !!sc.practice;
    if (/sprint\s*qualifying|^sq$/i.test(s)) return !!(sc.quali || sc.sprint);
    if (/qualifying|^quali$/i.test(s)) return !!sc.quali;
    if (/sprint/i.test(s)) return !!sc.sprint;
    if (/race/i.test(s)) return !!sc.race;
    return false;
  }
  _scopeSummary(sc) {
    const labels = [['practice', 'Practice'], ['quali', 'Quali'], ['sprint', 'Sprint'], ['race', 'Race'], ['standings', 'Standings']];
    const on = labels.filter(([k]) => sc[k]).map(([, l]) => l);
    return on.length ? on.join(', ') : 'nothing selected';
  }
  _delayLabel(h) { return h === 168 ? '7d' : `${h}h`; }
  _fmtShieldLeft(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(m / 60), rm = m % 60;
    if (h >= 72) return `${Math.floor(h / 24)}d ${h % 24}h`;
    return h >= 1 ? `${h}h ${String(rm).padStart(2, '0')}m` : `${rm}m`;
  }
  _mysteryCars() {
    return [
      { tla: '?', color: '#3A3E4C', num: '?', tyre: '#6B7082', tcam: '#6B7082', helmet: '#252832' },
      { tla: '?', color: '#2F3340', num: '?', tyre: '#6B7082', tcam: '#6B7082', helmet: '#252832' },
      { tla: '?', color: '#3A3E4C', num: '?', tyre: '#6B7082', tcam: '#6B7082', helmet: '#252832' },
    ];
  }
  _sessName() {
    const c = this._c;
    const v = this._v(c.current_session);
    if (!BAD.includes(v)) return String(v).trim();
    const a = this._a(c.current_session, 'name') || this._a(c.current_session, 'last_label');
    if (!BAD.includes(a)) return String(a).trim();
    return '';
  }
  // Q1/Q2/Q3 (or SQ1/SQ2/SQ3) during qualifying, '' otherwise. f1_sensor 6.3+
  // exposes the part on current_session / session_time_remaining (session_part)
  // and driver_positions (current_qualifying_part); it also works in replays.
  _qualiPart(sess) {
    const name = sess != null ? sess : this._sessName();
    if (!/qualifying|shootout/i.test(name || '')) return '';
    const c = this._c;
    const cand = [this._a(c.current_session, 'session_part'), this._a(c.time_remaining, 'session_part'),
      this._a(c.driver_positions, 'current_qualifying_part')];
    const n = cand.map(Number).find((v) => v >= 1 && v <= 3);
    if (!n) return '';
    return `${/sprint|shootout/i.test(name) ? 'SQ' : 'Q'}${n}`;
  }
  _sessLabel(sess) {
    const name = sess != null ? sess : this._sessName();
    const part = this._qualiPart(name);
    return part ? `${name} · ${part}` : name;
  }
  _isPractice(name) {
    return /^(practice\s*[123]|fp[123])$/i.test(String(name || '').trim());
  }
  _isCompetitive(name) {
    return /(qualifying|sprint|race)/i.test(String(name || '').trim());
  }
  _spoilerInfo(now, mode) {
    const c = this._c;
    const none = { inWindow: false, active: false, revealed: false, hideSession: false, hidePodium: false, hideStandings: false, hideSeasonRound: null };
    const delayH = Number(this._shieldHours) || 0;
    const sc = this._shieldScope || DEFAULT_SHIELD_SCOPE;
    const anyScope = !!(sc.practice || sc.quali || sc.sprint || sc.race || sc.standings);
    if (!this._shieldOn || !(delayH > 0) || !anyScope) return none;
    const durMs = (Number(c.race_duration_hours) || 2) * 3600e3;
    const delayMs = delayH * 3600e3;
    const nowMs = now.getTime();
    const season = String(this._a(c.season, 'season') || this._a(c.next_race, 'season') || now.getFullYear());
    const sessName = this._sessName();
    const isShieldedSess = mode !== 'idle' && this._sessShielded(sessName, sc);

    const lastIso = this._a(c.last_race, 'race_start_utc') || this._a(c.last_race, 'race_start');
    const lastStart = lastIso ? Date.parse(lastIso) : NaN;
    if (isFinite(lastStart)) {
      const revealAt = lastStart + durMs + delayMs;
      if (nowMs >= lastStart && nowMs < revealAt) {
        const round = String(this._a(c.last_race, 'round') || '');
        const raceName = this._a(c.last_race, 'race_name') || 'Latest race';
        const key = `${season}-R${round || lastStart}`;
        const revealed = !!(this._revealed && this._revealed[key]);
        const hideSession = !revealed && isShieldedSess;
        const hidePodium = !revealed && !!sc.race;
        const hideStandings = !revealed && !!sc.standings;
        const hideSeasonRound = !revealed && !!sc.race && round ? round : null;
        if (hideSession || hidePodium || hideStandings || hideSeasonRound || revealed) {
          return {
            inWindow: true, active: !revealed && (hideSession || hidePodium || hideStandings || !!hideSeasonRound),
            revealed, key, round, raceName, revealAt,
            remainingMs: revealAt - nowMs, source: 'last_race',
            focusRace: this._lastRaceMeta(),
            hideSession, hidePodium, hideStandings, hideSeasonRound,
          };
        }
      }
    }

    // Check full season schedule so the shield stays active in the gap after
    // next_race rolls forward (to the next round or next season) and before
    // last_race_results updates from upstream.
    const seasonRaces = this._a(c.season, 'races') || [];
    for (let idx = seasonRaces.length - 1; idx >= 0; idx--) {
      const meta = this._parseSeasonRace(seasonRaces[idx]);
      if (!meta) continue;
      const revealAt = meta.raceStart + durMs + delayMs;
      if (nowMs >= revealAt) continue;
      const watchedKeys = [];
      if (sc.practice) watchedKeys.push('first_practice', 'second_practice', 'third_practice');
      if (sc.quali) watchedKeys.push('sprint_qualifying', 'qualifying');
      if (sc.sprint) watchedKeys.push('sprint_qualifying', 'sprint');
      if (sc.race || sc.standings) watchedKeys.push('race');
      const compStarts = watchedKeys
        .map((k) => meta.sessions[k])
        .map((iso) => (iso ? Date.parse(iso) : NaN))
        .filter((t) => isFinite(t));
      const firstComp = compStarts.length ? Math.min(...compStarts) : meta.raceStart;
      const sprintStart = meta.sessions.sprint ? Date.parse(meta.sessions.sprint) : NaN;
      if (nowMs >= firstComp && nowMs < revealAt) {
        const round = meta.round;
        const raceName = meta.raceName;
        const key = `${meta.season || season}-R${round || meta.raceStart}`;
        const revealed = !!(this._revealed && this._revealed[key]);
        const afterRaceStart = nowMs >= meta.raceStart || (mode !== 'idle' && /^race$/i.test(sessName));
        const afterSprint = isFinite(sprintStart) && nowMs >= sprintStart;
        const lastRound = String(this._a(c.last_race, 'round') || '');
        const standRound = String(this._a(c.driver_standings, 'round') || '');
        const hideSession = !revealed && isShieldedSess;
        const hidePodium = !revealed && !!sc.race && (afterRaceStart || (round && lastRound === round));
        const hideStandings = !revealed && !!sc.standings && (afterRaceStart || (afterSprint && !!sc.sprint) || (round && standRound === round));
        const hideSeasonRound = !revealed && !!sc.race && (afterRaceStart || (round && lastRound === round)) && round ? round : null;
        if (hideSession || hidePodium || hideStandings || hideSeasonRound || revealed || afterRaceStart) {
          return {
            inWindow: true, active: !revealed && (hideSession || hidePodium || hideStandings || !!hideSeasonRound),
            revealed, key, round, raceName, revealAt,
            remainingMs: revealAt - nowMs, source: 'season_race',
            focusRace: meta,
            hideSession, hidePodium, hideStandings, hideSeasonRound,
          };
        }
      }
    }

    const nextIso = this._a(c.next_race, 'race_start_utc') || this._a(c.next_race, 'race_start');
    const nextStart = nextIso ? Date.parse(nextIso) : NaN;
    if (isFinite(nextStart)) {
      const endMs = nextStart + durMs;
      const revealAt = endMs + delayMs;
      const watchedKeys = [];
      if (sc.practice) watchedKeys.push('first_practice', 'second_practice', 'third_practice');
      if (sc.quali) watchedKeys.push('sprint_qualifying', 'qualifying');
      if (sc.sprint) watchedKeys.push('sprint_qualifying', 'sprint');
      if (sc.race || sc.standings) watchedKeys.push('race');
      const compStarts = watchedKeys
        .map((k) => this._a(c.next_race, `${k}_start_utc`))
        .map((iso) => (iso ? Date.parse(iso) : NaN))
        .filter((t) => isFinite(t));
      const firstComp = compStarts.length ? Math.min(...compStarts) : nextStart;
      const sprintIso = this._a(c.next_race, 'sprint_start_utc');
      const sprintStart = sprintIso ? Date.parse(sprintIso) : NaN;
      const inCompWindow = (isShieldedSess || nowMs >= firstComp) && nowMs < revealAt;
      if (inCompWindow) {
        const round = String(this._a(c.next_race, 'round') || '');
        const raceName = this._a(c.next_race, 'race_name') || 'Race weekend';
        const key = `${season}-R${round || nextStart}`;
        const revealed = !!(this._revealed && this._revealed[key]);
        const afterRaceStart = nowMs >= nextStart || (mode !== 'idle' && /^race$/i.test(sessName));
        const afterSprint = isFinite(sprintStart) && nowMs >= sprintStart;
        const lastRound = String(this._a(c.last_race, 'round') || '');
        const standRound = String(this._a(c.driver_standings, 'round') || '');
        const hideSession = !revealed && isShieldedSess;
        const hidePodium = !revealed && !!sc.race && (afterRaceStart || (round && lastRound === round));
        const hideStandings = !revealed && !!sc.standings && (afterRaceStart || (afterSprint && !!sc.sprint) || (round && standRound === round));
        const hideSeasonRound = !revealed && !!sc.race && (afterRaceStart || (round && lastRound === round)) && round ? round : null;
        return {
          inWindow: true, active: !revealed && (hideSession || hidePodium || hideStandings || !!hideSeasonRound),
          revealed, key, round, raceName, revealAt, remainingMs: revealAt - nowMs, source: 'race_week',
          hideSession, hidePodium, hideStandings, hideSeasonRound,
        };
      }
    }

    return none;
  }
  _focusRace(now, sp) {
    const c = this._c;
    const nowMs = now.getTime();
    const nextIso = this._a(c.next_race, 'race_start_utc') || this._a(c.next_race, 'race_start') || '';
    const nextStart = nextIso ? Date.parse(nextIso) : NaN;
    const nextRound = String(this._a(c.next_race, 'round') || '');
    const nextSeason = Number(this._a(c.next_race, 'season') || (isFinite(nextStart) ? new Date(nextStart).getUTCFullYear() : 0));
    const curSeason = Number(this._a(c.season, 'season') || 0);
    const nextName = this._a(c.next_race, 'race_name') || '';
    const switchDays = Math.max(0, Number(c.offseason_switch_days ?? 30));
    const msUntilNext = isFinite(nextStart) ? (nextStart - nowMs) : NaN;
    const daysUntilNext = isFinite(msUntilNext) ? Math.ceil(msUntilNext / 864e5) : null;

    // 1. If a recently completed race is actively shielded and next_race already
    //    rolled over to a different round or next season, stay focused on the shielded race.
    if (sp && sp.active && sp.focusRace && (sp.hidePodium || sp.hideStandings || sp.hideSeasonRound)) {
      const sameAsNext = nextRound === String(sp.focusRace.round) && (!sp.focusRace.season || !nextSeason || Number(sp.focusRace.season) === nextSeason);
      if (!sameAsNext) {
        return {
          mode: 'shielded',
          race: sp.focusRace,
          nextSeasonStart: isFinite(nextStart) ? new Date(nextStart) : null,
          nextSeasonName: nextName,
          nextSeasonYear: nextSeason || '',
          daysUntilNext,
        };
      }
    }

    // 2. Off-season finale hold: stay on the completed season's final race until
    //    `offseason_switch_days` (default 30) before Round 1 of the next season.
    const isNextSeason = (curSeason && nextSeason && nextSeason > curSeason)
      || (nextRound === '1' && isFinite(msUntilNext) && msUntilNext > switchDays * 864e5);
    if (switchDays > 0 && isNextSeason && isFinite(msUntilNext) && msUntilNext > switchDays * 864e5) {
      const seasonRaces = this._a(c.season, 'races') || [];
      const schedFinale = (curSeason && nextSeason && nextSeason > curSeason && seasonRaces.length)
        ? this._parseSeasonRace(seasonRaces[seasonRaces.length - 1])
        : null;
      const lastMeta = this._lastRaceMeta();
      const pendingFinale = (schedFinale && lastMeta && String(lastMeta.round) !== String(schedFinale.round)) ? schedFinale : null;
      const race = lastMeta || schedFinale;
      if (race && (!isFinite(race.raceStart) || nowMs >= race.raceStart)) {
        return {
          mode: 'offseason',
          race,
          pendingFinale,
          nextSeasonStart: new Date(nextStart),
          nextSeasonName: nextName,
          nextSeasonYear: nextSeason || '',
          daysUntilNext,
        };
      }
    }

    return null;
  }
  _shieldBox(sp, title, tall) {
    const left = this._fmtShieldLeft(sp.remainingMs);
    return `<div class="shieldbox${tall ? ' tall' : ''}">
      <div class="sh-ic">${ICON.shield}</div>
      <div class="sh-t">${esc(title)}</div>
      <div class="sh-s">${esc(shortGP(sp.raceName))} · reveals in <b>${esc(left)}</b></div>
      <button class="sh-btn" data-reveal="${esc(sp.key)}">${ICON.eye} Reveal now</button>
    </div>`;
  }

  /* ---------- render ---------- */
  _render(tickOnly) {
    if (!this._hass || !this._main) return;
    const now = new Date();
    const c = this._c;
    const mode = this._mode();
    const live = mode !== 'idle';
    const rp = this._replayCtx();
    let sp = this._spoilerInfo(now, mode);
    // A replay is something you chose to watch: never hide the session itself.
    if (rp && sp.hideSession) sp = Object.assign({}, sp, { hideSession: false, active: !!(sp.hidePodium || sp.hideStandings || sp.hideSeasonRound) });
    const focus = (live || rp) ? null : this._focusRace(now, sp);
    const hideSess = sp.hideSession;
    const wk = this._weekend(now, focus);
    const nextS = wk.find((s) => s.state === 'next' || s.state === 'live');
    if (tickOnly) {
      // only the countdown needs per-second updates; full redraw once a minute
      const cd = this.shadowRoot.getElementById('cd');
      if (cd && nextS && !live) cd.innerHTML = this._cdHTML(nextS, now);
      if (now.getSeconds() !== 0) return;
    }
    const raceName = rp ? rp.meeting : ((focus && focus.race.raceName) || this._a(c.next_race, 'race_name') || 'Next race');
    const round = rp ? rp.round : ((focus && focus.race.round) || this._a(c.next_race, 'round'));
    const rawTotal = (this._a(c.season, 'races') || []).length || this._v(c.season);
    const total = BAD.includes(rawTotal) ? '' : rawTotal;
    const raceWeek = !focus && !rp && this._v(c.race_week) === 'on';
    const daysToRace = Number(this._a(c.race_week, 'days_until_next_race'));
    const raceS = wk.find((s) => s.key === 'race');

    /* scene model */
    const tt = this._a(c.track_time, 'track_datetime_local');
    let hr = rp && rp.localMin != null ? Math.floor(rp.localMin / 60) : tt ? Number(String(tt).substr(11, 2)) : now.getHours();
    const phase = hr >= 7 && hr < 17 ? 'day' : (hr >= 17 && hr < 19) || (hr >= 5 && hr < 7) ? 'dusk' : 'night';
    const wa = (k) => this._a(c.weather, k);
    // in a replay the forecast sensor is for the next race, so use the session's own track weather
    const cloud = rp ? 0 : Number(live ? wa('current_cloud_cover') : wa('race_cloud_cover')) || 0;
    const rain = rp ? Number(this._a(c.track_weather, 'rainfall')) > 0 : live ? (Number(wa('current_precipitation')) > 0) : (Number(wa('race_precipitation_probability')) >= 50);
    const track = this._v(c.track_status);
    const top = this._top3();
    let cars = '', lights = 0, lightsFlash = false, lightsGreen = false, flag = null, confetti = false, board, ticker, tickerColor = '#FFB000';
    const shortName = shortGP(raceName).toUpperCase();

    const gridCars = (list) => {
      const slots = [[742, 468, 1.2], [636, 400, 1.04], [500, 468, 1.2]];
      // draw back lane first
      const order = [1, 0, 2];
      return '<g class="grid">' + order.filter((i) => list[i]).map((i) => {
        const [x, y, k] = slots[i];
        const d = list[i];
        return `<g transform="translate(${x - 154 * k} ${y}) scale(${k})">${carArt(d.color, d.num, d)}${this._tag(d, 68, -60)}</g>`;
      }).join('') + '</g>';
    };

    if (live) {
      const sess = this._sessName();
      const lap = this._v(c.lap_count), tl = this._a(c.lap_count, 'total_laps');
      if (hideSess) {
        cars = gridCars(this._mysteryCars());
        flag = mode === 'finished' ? 'chequered' : null;
        confetti = false;
        lights = 0;
        board = [shortName.slice(0, 6), 'HIDDEN', `R${sp.round || round || '?'}`];
        ticker = `SPOILER SHIELD · ${(sess || 'SESSION').toUpperCase()} HIDDEN · ${shortGP(sp.raceName).toUpperCase()} REVEALS IN ${this._fmtShieldLeft(sp.remainingMs).toUpperCase()}`;
        tickerColor = '#FFD400';
      } else {
        if (mode === 'live' || mode === 'suspended') {
          const sc = track === 'SC' || this._v(c.safety_car) === 'on';
          const vsc = track === 'VSC';
          const red = track === 'RED' || mode === 'suspended';
          flag = red ? 'RED' : sc ? 'SC' : vsc ? 'VSC' : track === 'YELLOW' ? 'YELLOW' : 'CLEAR';
          if (red) {
            lights = 5; lightsFlash = true;
            cars = gridCars(top.length ? top : [this._drv('—')]);
          } else {
            lightsGreen = true;
            const T = sc ? 11 : vsc ? 9 : 4.6;
            const lane = [[468, 1.2], [400, 1.04], [468, 1.2]];
            const drawn = [1, 0, 2].filter((i) => top[i]).map((i) => {
              const d = top[i], [y, k] = lane[i];
              const delay = -(T * (0.5 - i * 0.12));
              return `<g class="racer" style="--t:${T}s;--d:${n1(delay)}s"><g transform="translate(0 ${y}) scale(${k})"><g class="lines"><path d="M-70 -30 h50 M-90 -18 h64 M-60 -6 h40" stroke="#fff" stroke-width="2.5" opacity=".6"/></g>${carArt(d.color, d.num, d)}${this._tag(d, 68, -60)}</g></g>`;
            });
            cars = drawn.join('');
            if (sc) cars += `<g class="racer" style="--t:${T}s;--d:${n1(-(T * 0.62))}s"><g transform="translate(0 468) scale(1.15)">${safetyCarArt()}</g></g>`;
          }
        } else {
          // pre / break: cars waiting on the grid
          cars = gridCars(top.length ? top : (sp.hideStandings ? this._mysteryCars() : this._champTop()));
          flag = mode === 'break' ? 'CLEAR' : null;
          lights = 0;
        }
        if (mode === 'finished') {
          flag = 'chequered'; confetti = true; cars = gridCars(top.length ? top : (sp.hidePodium ? this._mysteryCars() : this._lastPodium()));
        }
        const qp = this._qualiPart(sess);
        board = [ qp || (sess ? (sess === 'Race' ? 'RACE' : sess === 'Qualifying' ? 'QUALI' : sess.replace('Practice ', 'FP').replace('Sprint Qualifying', 'SQ').toUpperCase()) : 'LIVE'),
          lap && !BAD.includes(lap) ? `L${lap}${tl ? '/' + tl : ''}` : (this._ok(c.time_remaining) ? this._boardLeft(Number(this._a(c.time_remaining, 'value_seconds')) * 1000 || 0).replace('-', '') : '--'),
          top[0] ? `P1 ${top[0].tla}` : shortName.slice(0, 8)];
        const rc = this._v(c.race_control);
        ticker = (!BAD.includes(rc) ? `RACE CONTROL: ${rc}` : `${(this._sessLabel(sess) || 'SESSION').toUpperCase()} LIVE · ${shortName}`);
        if (mode === 'finished') {
          ticker = `CHEQUERED FLAG · ${shortName}${top[0] ? ' · WINNER ' + top[0].tla : ''}`;
        }
        tickerColor = flag === 'RED' ? '#FF4A3D' : (flag === 'YELLOW' || flag === 'SC' || flag === 'VSC') ? '#FFD400' : '#FFB000';
      }
    } else if (focus) {
      const pod = sp.hidePodium ? this._mysteryCars() : this._lastPodium();
      cars = gridCars(pod.length ? pod : (sp.hideStandings ? this._mysteryCars() : this._champTop()));
      lights = 0;
      const cc = String(focus.race.countryCode || 'F1').toUpperCase().slice(0, 3);
      board = [cc, focus.mode === 'shielded' ? 'SHIELD' : (focus.pendingFinale ? 'RESULT' : 'FINAL'), `R${round || '?'}`];
      const parts = [];
      if (focus.mode === 'shielded') {
        parts.push(`SPOILER SHIELD ACTIVE · ${shortGP(focus.race.raceName).toUpperCase()} RESULTS REVEAL IN ${this._fmtShieldLeft(sp.remainingMs).toUpperCase()}`);
        tickerColor = '#FFD400';
      } else {
        if (focus.pendingFinale) {
          parts.push(`LATEST RESULTS: ${focus.race.raceName.toUpperCase()}`);
          parts.push(`AWAITING OFFICIAL ${shortGP(focus.pendingFinale.raceName).toUpperCase()} RESULTS`);
        } else {
          parts.push(`${focus.race.season ? focus.race.season + ' ' : ''}SEASON FINALE: ${focus.race.raceName.toUpperCase()}`);
        }
        const lastWin = (this._a(c.last_race, 'results') || [])[0];
        if (!sp.hidePodium && lastWin) parts.push(`LAST TIME OUT: ${(this._a(c.last_race, 'race_name') || '').toUpperCase()} WON BY ${(lastWin.driver || lastWin.Driver || {}).familyName || ''}`.toUpperCase());
        if (!sp.hideStandings) {
          const champ = (this._a(c.driver_standings, 'driver_standings') || [])[0];
          if (champ && champ.Driver && champ.Driver.familyName) parts.push(`CHAMPIONSHIP LEADER ${String(champ.Driver.familyName).toUpperCase()} ${champ.points} PTS`);
        }
        if (focus.nextSeasonName && focus.daysUntilNext) {
          parts.push(`${focus.nextSeasonYear || 'NEXT'} SEASON OPENER: ${shortGP(focus.nextSeasonName).toUpperCase()} IN ${focus.daysUntilNext} DAYS`);
        }
      }
      ticker = parts.join('  ·  ');
    } else {
      cars = gridCars(sp.hideStandings ? this._mysteryCars() : this._champTop());
      if (raceWeek && raceS) {
        const days = isNaN(daysToRace) ? Math.ceil((raceS.start - now) / 864e5) : daysToRace;
        lights = Math.max(0, Math.min(5, 5 - days));
      }
      const nx = nextS;
      board = [String(this._a(c.next_race, 'country_code') || 'F1').toUpperCase().slice(0, 3),
        nx ? this._boardLeft(nx.start - now) : '--', `R${round || '?'}`];
      const lastWin = (this._a(c.last_race, 'results') || [])[0];
      const parts = [`NEXT: ${raceName.toUpperCase()}`];
      if (raceS) parts.push(`LIGHTS OUT ${this._when(raceS.start).toUpperCase()}`);
      if (nx && nx.key !== 'race') parts.push(`${nx.long.toUpperCase()} ${this._when(nx.start).toUpperCase()}`);
      if (!sp.hidePodium && lastWin) parts.push(`LAST TIME OUT: ${(this._a(c.last_race, 'race_name') || '').toUpperCase()} WON BY ${(lastWin.driver || lastWin.Driver || {}).familyName || ''}`.toUpperCase());
      if (!sp.hideStandings) {
        const champ = (this._a(c.driver_standings, 'driver_standings') || [])[0];
        if (champ && champ.Driver && champ.Driver.familyName) parts.push(`CHAMPIONSHIP LEADER ${String(champ.Driver.familyName).toUpperCase()} ${champ.points} PTS`);
      }
      if (sp.hidePodium || sp.hideStandings) {
        parts.push(`SPOILER SHIELD ACTIVE · ${shortGP(sp.raceName).toUpperCase()} RESULTS REVEAL IN ${this._fmtShieldLeft(sp.remainingMs).toUpperCase()}`);
      }
      ticker = parts.join('  ·  ');
    }

    const screen = this._screenArt(live, mode, top, round, total, sp, focus);
    const m = { phase, cloud, rain, cars, lights, lightsFlash, lightsGreen, flag, confetti, board, ticker, tickerColor, live: live && mode !== 'finished' && !hideSess, screen };

    /* ---------- panels ---------- */
    const shieldPill = sp.active
      ? `<button class="pill warn" data-act="sheet">${ICON.shield} Shield · ${esc(this._fmtShieldLeft(sp.remainingMs))}</button>`
      : (sp.inWindow && sp.revealed ? `<button class="pill" data-rehide="${esc(sp.key)}">${ICON.shield} Re-hide R${esc(sp.round)}</button>`
        : (sp.inWindow ? `<button class="pill warn" data-act="sheet">${ICON.shield} R${esc(sp.round)} shield armed</button>` : ''));
    const subTag = rp
      ? ` · <b style="color:#FF8A80">Replay${rp.year ? ' ' + esc(rp.year) : ''} ${esc(shortGP(rp.meeting))}</b>`
      : (focus && focus.mode === 'offseason'
        ? ` · <b style="color:#C9CCD8">${focus.pendingFinale ? 'Latest results' : 'Season finale'}</b>`
        : (raceWeek && !live ? ' · <b style="color:#FFD866">Race week</b>' : ''));
    const hdr = `<div class="title" title="Pit Wall Card v${PWC_VERSION}">PIT <i>WALL</i></div>
      <div class="sub muted">${round ? `Round ${esc(round)}${total ? ' of ' + esc(total) : ''}` : ''}${subTag}</div>
      <div class="sp"></div>${shieldPill}${this._replayActive() ? `<button class="pill red" data-act="sheet">${ICON.play} Replay ${esc(this._v(c.replay.status))}</button>` : ''}
      ${this._ledsPill()}
      <button class="pill" data-act="sheet">${ICON.tune} Replay &amp; delay</button>`;

    const statusP = live ? this._liveStatus(mode, top, sp, rp) : this._nextStatus(now, raceName, nextS, raceS, focus, sp);
    const wkLoc = (focus && focus.race.locality) || this._a(c.next_race, 'circuit_locality') || '';
    const wkP = wk.length && !rp ? `<div class="panel" data-act="more" data-e="${esc(focus ? c.season : c.next_race)}"><h3>Race weekend<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">${esc(wkLoc)}</span></h3>
      <div class="wk" style="--n:${wk.length}">${wk.map((s) => `<div class="s ${s.state} ${s.key === 'race' ? 'race' : ''}"><span class="muted" style="${s.state === 'live' ? 'color:#fff' : ''}">${this._fmt(s.start, { weekday: 'short' })}</span><b>${esc(s.short)}</b>${s.state === 'live' ? 'LIVE' : this._sessTime(s.start)}</div>`).join('')}</div></div>` : '';
    const standP = this._standings(sp);
    const podP = this._podium(sp);
    const factsP = rp ? this._replayFacts(rp) : this._facts(focus);
    const seasonP = this._seasonStrip(now, sp);

    if (!this._slots) {
      this._main.innerHTML = `<div id="s-hdr" class="hdr"></div>
        <div class="left"><div class="scenewrap" id="s-scene"></div><div class="duo" id="s-duo"></div></div>
        <div class="right"><div class="col" id="s-right"></div><div id="s-season"></div></div>`;
      this._slots = {};
      ['hdr', 'scene', 'duo', 'right', 'season'].forEach((k) => { this._slots[k] = { el: this.shadowRoot.getElementById('s-' + k), html: null }; });
    }
    const patch = (k, html) => { const sl = this._slots[k]; if (sl.html !== html) { sl.html = html; sl.el.innerHTML = html; } };
    patch('hdr', hdr);
    patch('scene', sceneSVG(m).replace('class="scene"', `class="scene ${m.live ? 'live' : ''}"`));
    patch('duo', podP + factsP);
    patch('right', statusP + wkP + standP);
    patch('season', seasonP);
    if (this._sheetOpen) this._renderSheet();
  }

  _tag(d, x, y) {
    const w = 46;
    return `<g transform="translate(${x - w / 2} ${y - 24})"><rect width="${w}" height="20" rx="6" fill="${d.color}" stroke="rgba(0,0,0,.35)"/><text x="${w / 2}" y="14.5" font-size="13" font-weight="800" text-anchor="middle" fill="${ink(d.color)}">${esc(d.tla || '')}</text><path d="M${w / 2 - 5} 20 l5 6 l5 -6z" fill="${d.color}"/></g>`;
  }
  _champTop() {
    return (this._a(this._c.driver_standings, 'driver_standings') || []).slice(0, 3).map((r) => {
      const drv = (r && r.Driver) || {};
      const tla = drv.code || '', d = this._drv(tla, r && r.Constructors && r.Constructors[0] && r.Constructors[0].constructorId);
      return { tla, color: d.color, num: d.num || drv.permanentNumber || '' };
    }).filter((x) => x.tla);
  }
  _lastPodium() {
    return (this._a(this._c.last_race, 'results') || []).slice(0, 3).map((r) => {
      const drv = (r && (r.driver || r.Driver)) || {}, con = (r && (r.constructor || r.Constructor)) || {};
      const tla = drv.code || '';
      const d = this._drv(tla, con.constructorId);
      return { tla, color: d.color, num: (r && r.number) || d.num || drv.permanentNumber || '' };
    }).filter((x) => x.tla);
  }
  _boardLeft(ms) {
    if (ms <= 0) return 'NOW';
    const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return d >= 1 ? `-${d}D${h % 24 ? h % 24 + 'H' : ''}` : h >= 1 ? `-${h}H${String(m % 60).padStart(2, '0')}` : `-${m}MIN`;
  }
  _screenArt(live, mode, top, round, total, sp, focus) {
    const c = this._c;
    const img = (focus && focus.race.outlineUrl) || this._a(c.next_race, 'circuit_outline_url');
    const name = shortGP((focus && focus.race.raceName) || this._a(c.next_race, 'race_name') || '').toUpperCase();
    let s = `<rect x="398" y="62" width="204" height="92" fill="#0D0F14"/>`;
    if (sp && sp.hideSession) {
      const sess = (this._sessName() || 'SESSION').toUpperCase();
      s += `<text x="410" y="86" font-size="11" font-weight="800" fill="#FFD400" letter-spacing="1">SPOILER SHIELD</text>` +
        `<text x="410" y="110" font-size="14" font-weight="900" fill="#F4F4F4" font-style="italic">${esc(sess.slice(0, 14))} HIDDEN</text>` +
        `<text x="410" y="132" font-size="12" font-weight="700" fill="#A8ADBC">${esc(this._fmtShieldLeft(sp.remainingMs))} LEFT</text>`;
    } else if (live && top.length) {
      s += `<text x="410" y="82" font-size="12" font-weight="800" fill="#E10600" letter-spacing="1">${mode === 'finished' ? 'RESULT' : this._replayCtx() ? 'REPLAY' : 'LIVE'}</text>`;
      top.forEach((d, i) => {
        s += `<rect x="410" y="${90 + i * 20}" width="4" height="15" fill="${d.color}"/><text x="420" y="${102 + i * 20}" font-size="13" font-weight="800" fill="#F4F4F4">${i + 1}  ${esc(d.tla)}</text>` +
          (d.lap ? `<text x="592" y="${102 + i * 20}" font-size="11.5" fill="#A8ADBC" text-anchor="end" font-family="'Courier New',monospace">${esc(d.lap)}</text>` : '');
      });
    } else {
      if (img) s += `<image class="screen" href="${esc(img)}" x="470" y="66" width="128" height="84" preserveAspectRatio="xMidYMid meet" onerror="this.remove()"/>`;
      s += `<text x="408" y="84" font-size="11" font-weight="800" fill="#E10600" letter-spacing="1">ROUND ${esc(round || '')}</text>`;
      const words = name.split(' ');
      words.slice(0, 3).forEach((w, i) => { s += `<text x="408" y="${104 + i * 17}" font-size="15" font-weight="900" fill="#F4F4F4" font-style="italic">${esc(w)}</text>`; });
    }
    return s;
  }
  _cdHTML(s, now) {
    let ms = Math.max(0, s.start - now);
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60, se = Math.floor(ms / 1e3) % 60;
    const u = (v, l) => `<div class="u"><b>${String(v).padStart(2, '0')}</b><small>${l}</small></div>`;
    return (d ? u(d, 'days') : '') + u(h, 'hrs') + u(mi, 'min') + (d ? '' : u(se, 'sec')) +
      `<div class="lbl"><span class="muted">until</span><b>${esc(s.long)}</b><span class="muted">${esc(this._when(s.start))}</span></div>`;
  }
  _calendarFallback(now) {
    const cal = this._c.season_calendar;
    if (!cal || !this._st(cal) || BAD.includes(this._v(cal))) return null;
    const msg = this._a(cal, 'message');
    const stRaw = this._a(cal, 'start_time');
    if (!msg || !stRaw) return null;
    const start = new Date(String(stRaw).replace(' ', 'T'));
    if (isNaN(start) || start < new Date(now.getTime() - 3 * 3600e3)) return null;
    const parts = String(msg).split(' - ');
    return {
      raceName: parts[0] || msg,
      sessionName: parts[1] || 'Upcoming session',
      start,
      location: this._a(cal, 'location') || '',
    };
  }
  _nextStatus(now, raceName, nextS, raceS, focus, sp) {
    const c = this._c;
    if (focus) {
      const r = focus.race;
      const flagEl = r.flagUrl ? `<img src="${esc(r.flagUrl)}" alt="" onerror="this.outerHTML='<span class=cc>${esc(String(r.countryCode || 'F1').toUpperCase())}</span>'">` : `<span class="cc">${esc(String(r.countryCode || 'F1').toUpperCase())}</span>`;
      if (focus.mode === 'shielded' && sp && sp.active) {
        return `<div class="panel status"><div class="k">Latest race</div>
          <div class="gp">${flagEl}<b>${esc(r.raceName)}</b></div>
          <div style="margin-top:8px">${this._shieldBox(sp, 'Race results hidden', false)}</div></div>`;
      }
      const nextDateTxt = focus.nextSeasonStart ? this._fmt(focus.nextSeasonStart, { month: 'short', day: 'numeric' }) : '';
      const nextLine = focus.nextSeasonName && focus.daysUntilNext
        ? `<div class="line muted">${esc(focus.nextSeasonYear || 'Next')} season opens in <b style="color:#F2F3F7">${esc(focus.daysUntilNext)} days</b> · ${esc(shortGP(focus.nextSeasonName))}${nextDateTxt ? ` (${esc(nextDateTxt)})` : ''}</div>`
        : '';
      const kLabel = focus.pendingFinale ? 'Latest results' : (r.season ? `${r.season} Season Finale` : 'Season Finale');
      const statusMsg = focus.pendingFinale
        ? `Awaiting official ${esc(focus.pendingFinale.raceName)} results.`
        : 'Season complete. See you next year!';
      return `<div class="panel status" data-act="more" data-e="${esc(c.last_race)}"><div class="k">${esc(kLabel)}</div>
        <div class="gp">${flagEl}<b>${esc(r.raceName)}</b></div>
        <div class="line muted">${statusMsg}</div>
        ${nextLine}</div>`;
    }
    const nrState = this._v(c.next_race);
    const nrUnavailable = BAD.includes(nrState) && !this._a(c.next_race, 'race_name');
    const calFb = !nextS && nrUnavailable ? this._calendarFallback(now) : null;
    const cc = this._a(c.next_race, 'country_code');
    const flagUrl = this._a(c.next_race, 'country_flag_url');
    const flagEl = flagUrl ? `<img src="${esc(flagUrl)}" alt="" onerror="this.outerHTML='<span class=cc>${esc(String(cc || '').toUpperCase())}</span>'">` : `<span class="cc">${esc(String(cc || 'F1').toUpperCase())}</span>`;
    let warn = '';
    const tok = this._v(c.token_expires);
    const tokD = tok ? new Date(tok) : null;
    const lastS = raceS ? raceS.end : null;
    if (tokD && !isNaN(tokD) && lastS && tokD < lastS && tokD - now < 10 * 864e5) {
      warn += `<div class="warnrow" data-act="more" data-e="${esc(c.token_expires)}">${ICON.warn}<span>F1 TV sign-in expires ${esc(this._when(tokD))}, before the race. Refresh it before the weekend.</span></div>`;
    }
    if (this._v(c.no_spoiler) === 'on' && this._v(c.race_week) === 'on') {
      warn += `<div class="warnrow" data-act="sheet">${ICON.warn}<span>No-spoiler mode is on. It blocks the live timing feed during sessions.</span></div>`;
    }
    const titleTxt = calFb ? calFb.raceName : (nrUnavailable ? 'Schedule unavailable' : raceName);
    let bodyHTML;
    if (nextS) {
      bodyHTML = `<div class="cd" id="cd">${this._cdHTML(nextS, now)}</div>`;
    } else if (calFb) {
      const fbSess = { long: calFb.sessionName, start: calFb.start };
      bodyHTML = `<div class="cd">${this._cdHTML(fbSess, now)}</div><div class="line muted">Schedule feed temporarily unavailable · showing calendar fallback</div>`;
    } else if (nrUnavailable) {
      bodyHTML = '<div class="line muted">Schedule data temporarily unavailable. Waiting for f1_sensor…</div>';
    } else {
      bodyHTML = '<div class="line muted">Season complete. See you next year!</div>';
    }
    const raceLine = raceS && nextS && nextS.key !== 'race' ? `<div class="line muted">Lights out <b style="color:#F2F3F7">${esc(this._when(raceS.start))}</b>${this._a(c.next_race, 'scheduled_laps') ? ` · ${esc(this._a(c.next_race, 'scheduled_laps'))} laps` : ''}</div>` : '';
    return `<div class="panel status" data-act="more" data-e="${esc(calFb ? c.season_calendar : c.next_race)}"><div class="k">Next up</div>
      <div class="gp">${flagEl}<b>${esc(titleTxt)}</b></div>
      ${bodyHTML}
      ${raceLine}${warn}</div>`;
  }
  _liveStatus(mode, top, sp, rp) {
    const c = this._c;
    const sess = this._sessName() || 'Session';
    if (sp && sp.hideSession) {
      const badge = mode === 'finished'
        ? `<span class="flagchip" style="background:#F4F4F4;color:#14161C">🏁 Chequered</span>`
        : `<span class="dot"></span><b style="color:#FFD866">${mode === 'live' ? 'LIVE' : mode === 'suspended' ? 'SUSPENDED' : mode === 'break' ? 'BREAK' : 'STARTING SOON'}</b>`;
      return `<div class="panel status"><div class="livehead">${badge}<b style="font-size:17px">${esc(sess)}</b></div><div style="margin-top:8px">${this._shieldBox(sp, `${sess} results hidden`, false)}</div></div>`;
    }
    const track = this._v(c.track_status);
    const lap = this._v(c.lap_count), tl = this._a(c.lap_count, 'total_laps');
    const rem = this._ok(c.time_remaining) ? this._v(c.time_remaining) : null;
    const tot = Number(this._a(c.time_remaining, 'clock_total_s')), left = Number(this._a(c.time_remaining, 'value_seconds'));
    const pct = lap && tl && !BAD.includes(lap) ? Math.min(100, (Number(lap) / Number(tl)) * 100) : (tot && !isNaN(left) ? (1 - left / tot) * 100 : 0);
    const flagTxt = { CLEAR: 'Green', YELLOW: 'Yellow flag', SC: 'Safety car', VSC: 'Virtual SC', RED: 'Red flag' }[track];
    const rc = this._v(c.race_control);
    const head = mode === 'finished' ? `<span class="flagchip" style="background:#F4F4F4;color:#14161C">🏁 Chequered</span>` :
      `<span class="dot"></span><b style="color:#FF5A4F">${rp ? (rp.status === 'paused' ? 'REPLAY · PAUSED' : 'REPLAY') : mode === 'live' ? 'LIVE' : mode === 'suspended' ? 'SUSPENDED' : mode === 'break' ? 'BREAK' : 'STARTING SOON'}</b>`;
    const field = this._field(top);
    const hasMore = field.length > 3;
    const shown = this._towerFull ? field : field.slice(0, 3);
    const towerHTML = shown.length
      ? `${hasMore ? `<div class="tower-bar"><span class="muted" style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${this._towerFull ? `Timing tower (${field.length})` : 'Top 3'}</span><button class="tower-tog" data-tower-toggle="1">${this._towerFull ? 'Show Top 3' : `Full field (${field.length})`}</button></div>` : ''}<div class="tower${this._towerFull && hasMore ? ' full' : ''}">${shown.map((d, i) => `<div class="r"><span>${d.pos || (i + 1)}</span><i style="background:${d.color}"></i><span>${esc(d.tla)} <small>${esc(d.team || '')}</small></span><small>${esc(d.lap || '')}</small></div>`).join('')}</div>`
      : '<div class="line muted">Waiting for timing data…</div>';
    return `<div class="panel status"><div class="livehead">${head}<b style="font-size:17px">${rp ? esc(shortGP(rp.meeting)) + ' ' : ''}${esc(this._sessLabel(sess))}</b><span class="sp" style="flex:1"></span>${flagTxt && mode !== 'finished' ? `<span class="flagchip ${esc(track)}">${esc(flagTxt)}</span>` : ''}</div>
      <div class="line">${lap && !BAD.includes(lap) ? `<b>Lap ${esc(lap)}${tl ? ' / ' + esc(tl) : ''}</b>` : ''}${rem ? `<span class="muted">${esc(rem)} left</span>` : ''}</div>
      ${pct ? `<div class="bar"><i style="width:${n1(pct)}%"></i></div>` : ''}
      ${towerHTML}
      ${!BAD.includes(rc) && mode !== 'finished' ? `<div class="rc">📻 ${esc(rc)}</div>` : ''}</div>`;
  }
  _standings(sp) {
    const c = this._c;
    if (sp && sp.hideStandings) {
      return `<div class="panel"><h3>Championship<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:600;color:#FFD866">${esc(this._delayLabel(this._shieldHours))} shield</span></h3>${this._shieldBox(sp, 'Standings hidden', true)}</div>`;
    }
    const n = 5;
    let rows = '';
    if (this._tab === 'drivers') {
      const ds = this._a(c.driver_standings, 'driver_standings') || [];
      const lead = Number(ds[0] && ds[0].points) || 1;
      rows = ds.filter(Boolean).slice(0, n).map((r) => {
        const con = r.Constructors && r.Constructors[0];
        const drv = r.Driver || {};
        const d = this._drv(drv.code, con && con.constructorId);
        const p = Number(r.points);
        return `<div class="r" data-act="more" data-e="${esc(c.driver_standings)}"><span class="p">${esc(r.position)}</span><i class="sw" style="background:${d.color}"></i>
          <span class="nm"><b>${esc(String(drv.givenName || '').split(' ')[0])} ${esc(drv.familyName || drv.code || '')}</b><span class="tr"><i style="width:${n1((p / lead) * 100)}%;background:${d.color}"></i></span></span>
          <span class="pt">${esc(r.points)}<small>${r.position === '1' ? `${esc(r.wins)} wins` : '−' + (lead - p)}</small></span></div>`;
      }).join('');
    } else {
      const cs = this._a(c.constructor_standings, 'constructor_standings') || [];
      const lead = Number(cs[0] && cs[0].points) || 1;
      const t = this._teams();
      rows = cs.filter(Boolean).slice(0, n).map((r) => {
        const con = r.Constructor || {};
        const col = t.byTeam[con.constructorId] || '#888';
        const p = Number(r.points);
        return `<div class="r" data-act="more" data-e="${esc(c.constructor_standings)}"><span class="p">${esc(r.position)}</span><i class="sw" style="background:${col}"></i>
          <span class="nm"><b>${esc(String(con.name || con.constructorId || '').replace(/ F1 Team$/, ''))}</b><span class="tr"><i style="width:${n1((p / lead) * 100)}%;background:${col}"></i></span></span>
          <span class="pt">${esc(r.points)}<small>${r.position === '1' ? `${esc(r.wins)} wins` : '−' + (lead - p)}</small></span></div>`;
      }).join('');
    }
    return `<div class="panel"><h3>Championship<span class="sp"></span><span class="tabs"><button data-tab="drivers" class="${this._tab === 'drivers' ? 'sel' : ''}">Drivers</button><button data-tab="teams" class="${this._tab === 'teams' ? 'sel' : ''}">Teams</button></span></h3><div class="st">${rows || '<span class="muted">No standings yet</span>'}</div></div>`;
  }
  _podium(sp) {
    const c = this._c;
    if (sp && sp.hidePodium) {
      return `<div class="panel"><h3>Last time out<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">${esc(shortGP(sp.raceName))}</span></h3>${this._shieldBox(sp, 'Race results hidden', false)}</div>`;
    }
    const res = this._a(c.last_race, 'results') || [];
    if (!res.length) return '<div class="panel"><h3>Last time out</h3><span class="muted">No results yet</span></div>';
    const P = (i) => {
      const r = res[i]; if (!r) return '<div class="c"></div>';
      const drv = r.driver || r.Driver || {}, con = r.constructor || r.Constructor || {};
      const d = this._drv(drv.code, con.constructorId);
      return `<div class="c"><span class="t" style="background:${d.color};color:${ink(d.color)}">${esc(drv.code)}</span><span class="tm">${esc(r.time || r.status || '')}</span><div class="b p${i + 1}">${i + 1}</div></div>`;
    };
    return `<div class="panel" data-act="more" data-e="${esc(c.last_race)}"><h3>Last time out<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">${esc(shortGP(this._a(c.last_race, 'race_name')))}</span></h3><div class="pod">${P(1)}${P(0)}${P(2)}</div></div>`;
  }
  _facts(focus) {
    const c = this._c, nr = c.next_race, w = c.weather;
    const rows = [];
    if (focus && focus.race) {
      const r = focus.race;
      if (r.circuitName) rows.push(['Circuit', r.circuitName]);
      if (r.locality || r.country) rows.push(['Location', [r.locality, r.country].filter(Boolean).join(', ')]);
      if (r.scheduledLaps) rows.push(['Race distance', `${r.scheduledLaps} laps`]);
      if (isFinite(r.raceStart)) rows.push(['Race date', this._fmt(new Date(r.raceStart), { weekday: 'short', month: 'short', day: 'numeric' })]);
      if (focus.mode === 'offseason' && focus.nextSeasonName && focus.daysUntilNext) {
        const dt = focus.nextSeasonStart ? this._fmt(focus.nextSeasonStart, { month: 'short', day: 'numeric' }) : '';
        rows.push(['Next season', `${shortGP(focus.nextSeasonName)}${dt ? ' · ' + dt : ''} (${focus.daysUntilNext}d)`]);
      }
      return `<div class="panel" data-act="more" data-e="${esc(c.season)}"><h3>Circuit</h3><dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
    }
    const circ = this._a(nr, 'circuit_name');
    if (circ) rows.push(['Circuit', circ]);
    const tt = this._v(c.track_time);
    if (!BAD.includes(tt)) rows.push(['Track time', `${tt}${this._a(c.track_time, 'offset_from_home') ? ' (' + this._a(c.track_time, 'offset_from_home').replace('.0h', ' h') + ')' : ''}`]);
    const rawTemp = this._a(w, 'race_temperature');
    const cVal = rawTemp != null && !isNaN(Number(rawTemp)) ? Number(rawTemp) : null;
    if (cVal != null) {
      const useC = this._useCelsius();
      const tempTxt = useC ? `${Math.round(cVal)}°C` : `${cToF(cVal)}°F`;
      const rawWind = this._a(w, 'race_wind_speed');
      const windVal = rawWind != null && !isNaN(Number(rawWind)) ? (useC ? `${kmh(Number(rawWind))} km/h` : `${mph(Number(rawWind))} mph`) : '?';
      rows.push(['Race forecast', `${tempTxt} · ${this._a(w, 'race_precipitation_probability') ?? 0}% rain · ${windVal}`]);
    }
    const top = (this._a(nr, 'top_5_driver_wins_here') || [])[0];
    const held = this._a(nr, 'races_held_here');
    if (top) rows.push(['Most wins', `${top.driver_name} · ${top.wins}${held ? ' of ' + held : ''}`]);
    const dnf = this._a(nr, 'dnf_rate_last_5');
    if (dnf != null) rows.push(['DNF rate', `${Math.round(dnf)}% recently`]);
    return `<div class="panel" data-act="more" data-e="${esc(c.weather)}"><h3>Circuit</h3><dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
  }
  _replayFacts(rp) {
    const c = this._c, tw = c.track_weather;
    const rows = [['Replaying', `${rp.year ? rp.year + ' ' : ''}${rp.meeting}${rp.round ? ' · R' + rp.round : ''}`]];
    if (rp.circuit) rows.push(['Circuit', rp.circuit]);
    if (rp.localMin != null) {
      const h = Math.floor(rp.localMin / 60), mi = rp.localMin % 60;
      const tStr = this._use24h()
        ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`
        : `${(h % 12) || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
      rows.push(['Track time', `${tStr} local`]);
    }
    const air = Number(this._a(tw, 'air_temperature')), trk = Number(this._a(tw, 'track_temperature'));
    if (!isNaN(air) && this._ok(tw)) {
      const useC = this._useCelsius();
      const t = (v) => (useC ? `${Math.round(v)}°C` : `${cToF(v)}°F`);
      rows.push(['Conditions', `Air ${t(air)}${!isNaN(trk) ? ' · track ' + t(trk) : ''}${Number(this._a(tw, 'rainfall')) > 0 ? ' · rain' : ''}`]);
      const ws = Number(this._a(tw, 'wind_speed'));
      if (!isNaN(ws)) rows.push(['Wind', useC ? `${kmh(ws)} km/h` : `${mph(ws)} mph`]);
    }
    return `<div class="panel" data-act="more" data-e="${esc(tw)}"><h3>Circuit<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500;color:#FF8A80">Replay</span></h3><dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
  }
  _seasonStrip(now, sp) {
    const c = this._c;
    const races = this._a(c.season, 'races') || [];
    if (!races.length) return '';
    const res = {};
    (this._a(c.season_results, 'races') || []).forEach((r) => {
      const w = r.results && r.results[0];
      if (!w) return;
      const drv = w.driver || w.Driver || {}, con = w.constructor || w.Constructor || {};
      res[String(r.round)] = { tla: drv.code, con: con.constructorId };
    });
    const shieldRound = sp && sp.hideSeasonRound ? String(sp.hideSeasonRound) : null;
    const curSeason = String(this._a(c.season, 'season') || '');
    const nextSeason = String(this._a(c.next_race, 'season') || '');
    const sameSeason = !curSeason || !nextSeason || curSeason === nextSeason;
    const nextRound = sameSeason ? String(this._a(c.next_race, 'round') || '') : '';
    const doneCount = Object.keys(res).filter((rd) => rd !== shieldRound).length;
    return `<div class="panel season"><h3>Season<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">${doneCount} of ${races.length} ${shieldRound ? 'shown · <span style="color:#FFD866">R' + esc(shieldRound) + ' hidden</span>' : 'done'} · <span style="color:#FFD400">●</span> sprint</span></h3>
      <div class="sea" style="--n:${races.length}">${races.map((r) => {
        const rd = String(r.round);
        const hidden = shieldRound && rd === shieldRound;
        const w = hidden ? null : res[rd];
        const col = w ? this._drv(w.tla, w.con).color : '';
        const cls = hidden ? 'shielded' : w ? 'done' : rd === nextRound ? 'next' : '';
        return `<div class="rd ${cls} ${r.Sprint ? 'sprint' : ''}" title="${esc(r.raceName)}${hidden ? ' · Results hidden (48h shield)' : w ? ' · ' + esc(w.tla) : ''}" style="${w ? `--c:${col};--i:${ink(col)}` : ''}"><span class="o">${esc(r.round)}</span><span class="${hidden || w ? 'w' : 'cc'}">${esc(hidden ? '?' : w ? w.tla : String(r.country_code && r.country_code !== 'None' ? r.country_code : '').toUpperCase() || '·')}</span></div>`;
      }).join('')}</div></div>`;
  }
  // Live replay position. The status sensor's playback_position_s only changes
  // when the replay state changes (seek, pause), so during normal playback it
  // goes stale. The replay media_player reports media_position with a
  // timestamp; extrapolate from it while playing so the bar keeps moving.
  _replayPos() {
    const r = this._c.replay;
    const sTot = Number(this._a(r.status, 'playback_total_s')) || 0;
    const sPos = Number(this._a(r.status, 'playback_position_s')) || 0;
    const pl = this._st(r.player);
    if (pl && pl.attributes && pl.attributes.media_position != null) {
      const a = pl.attributes;
      const ts = Number(a.media_duration) || sTot;
      let ps = Number(a.media_position) || 0;
      const at = Date.parse(a.media_position_updated_at || '');
      if (pl.state === 'playing' && !isNaN(at)) ps += Math.max(0, (Date.now() - at) / 1000);
      return { ps: ts ? Math.min(ps, ts) : ps, ts };
    }
    return { ps: sPos, ts: sTot };
  }
  // While a replay is running, f1_sensor feeds the archived session into the
  // live sensors, but next_race / track_time / weather still describe the
  // upcoming race. Work out which race is actually on screen and its local time.
  _replayCtx() {
    const c = this._c;
    const rs = this._v(c.replay.status);
    if (!['playing', 'paused', 'seeking', 'buffering'].includes(rs)) return null;
    const pick = (k) => this._a(c.session_status, k) || this._a(c.current_session, k);
    let meeting = pick('meeting_name');
    if (!meeting) meeting = String(this._a(c.replay.status, 'selected_session') || '').split(' - ')[0];
    if (!meeting) return null;
    const races = this._a(c.season, 'races') || [];
    const loc = String(pick('meeting_location') || '').toLowerCase();
    const race = races.find((r) => r.raceName === meeting) ||
      (loc ? races.find((r) => r.Circuit && r.Circuit.Location && String(r.Circuit.Location.locality || '').toLowerCase() === loc) : null) || null;
    const year = Number(this._a(c.replay.status, 'selected_session_year')) || null;
    const curSeason = Number(this._a(c.season, 'season')) || null;
    const sameSeason = !year || !curSeason || year === curSeason;
    // local wall-clock time at the track: scheduled session start (local) + time elapsed
    let localMin = null;
    const st = String(pick('start') || '');
    const m = st.match(/T(\d{2}):(\d{2})/);
    if (m) {
      localMin = Number(m[1]) * 60 + Number(m[2]);
      const el = String(this._v(c.time_elapsed) || '').match(/^(\d+):(\d{2}):(\d{2})$/);
      if (el) localMin += Number(el[1]) * 60 + Number(el[2]);
      localMin = ((localMin % 1440) + 1440) % 1440;
    }
    return {
      meeting, year, race: sameSeason ? race : null,
      round: sameSeason && race ? race.round : null,
      circuit: (race && race.Circuit && race.Circuit.circuitName) || pick('circuit_short_name') || '',
      country: (race && race.country_code) || '',
      outline: sameSeason && race ? race.circuit_outline_url : null,
      localMin, status: rs,
    };
  }
  _replayActive() { const s = this._v(this._c.replay.status); return s && !['idle', 'unavailable', 'unknown'].includes(s); }
  _ledsPill() {
    const l = this._c.lights || {};
    if (!l.entity) return '';
    const actEnt = l.active || l.toggle;
    if (actEnt && this._v(actEnt) !== 'on') return '';
    if (!actEnt && this._v(l.entity) !== 'on') return '';
    const rgb = this._a(l.entity, 'rgb_color');
    const col = rgb ? `rgb(${rgb.join(',')})` : '#E10600';
    return `<button class="pill" data-act="more" data-e="${esc(l.entity)}"><span style="width:12px;height:12px;border-radius:50%;background:${col};box-shadow:0 0 8px ${col}"></span>${esc(l.label || 'Race Lights')}</button>`;
  }

  /* ---------- sheet (replay & live delay) ---------- */
  _renderSheet() {
    const c = this._c, r = c.replay, d = c.delay;
    const rs = this._v(r.status) || 'unavailable';
    const { ps, ts } = this._replayPos();
    const pos = ts ? fmtHMS(ps) : '', tot = ts ? fmtHMS(ts) : '';
    // Transport buttons do nothing until the session is downloaded and ready.
    const busy = ['loading', 'selected', 'idle', 'unavailable', 'unknown'].includes(rs);
    const dl = this._a(r.status, 'download_progress');
    const sessOpts = this._a(r.session, 'options') || [];
    const yearOpts = this._a(r.year, 'options') || [];
    const refOpts = this._a(d.reference, 'options') || [];
    const delay = this._v(d.value);
    const cal = this._v(d.calibrate) === 'on';
    const ns = this._v(c.no_spoiler) === 'on';
    const sp = this._spoilerInfo(new Date(), this._mode());
    const delayH = Number(this._shieldHours) || 48;
    const delayLbl = this._delayLabel(delayH);
    const sel = (e, opts) => `<select data-sel="${esc(e)}">${opts.map((o) => `<option ${o === this._v(e) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    const btn = (e, icon, label, cls = '', off = false) => this._st(e) ? `<button class="b ${cls}" data-press="${esc(e)}"${off ? ' disabled' : ''}>${icon || ''}${esc(label)}</button>` : '';
    const html = `<div class="box">
      <div class="bh"><b>Replay &amp; live delay</b><span class="muted" style="font-size:11px;font-weight:600;margin-left:8px;opacity:.7">Pit Wall v${PWC_VERSION}</span><span style="flex:1"></span><button class="x" data-act="close">✕</button></div>
      <div class="sec"><h4>Replay<span class="sp"></span><span style="text-transform:none;letter-spacing:0">${esc(rs)}${dl && dl < 100 && rs !== 'idle' ? ` · ${Math.round(dl)}%` : ''}</span></h4>
        <div class="btns" style="margin-bottom:8px">${yearOpts.length ? sel(r.year, yearOpts) : ''}${btn(r.refresh, ICON.refresh, 'Refresh')}</div>
        <div class="btns" style="margin-bottom:8px">${sessOpts.length ? sel(r.session, sessOpts) : ''}${btn(r.load, ICON.load, 'Load', 'pri')}</div>
        ${ts ? `<div class="bar"><i style="width:${n1((ps / ts) * 100)}%"></i></div><p>${esc(pos || '')} / ${esc(tot || '')}</p>` : ''}
        <div class="btns" style="margin-top:8px">${btn(r.back, ICON.back, '30s', '', busy)}${btn(r.play, ICON.play, 'Play', 'pri', busy || rs === 'playing')}${btn(r.pause, ICON.pause, 'Pause', '', busy || rs !== 'playing')}${btn(r.stop, ICON.stop, 'Stop', '', busy)}${btn(r.forward, ICON.fwd, '30s', '', busy)}</div>
        ${rs === 'loading' ? `<p>Loading the session${dl ? ` (${Math.round(dl)}%)` : ''}. Play works once it says ready.</p>` : ''}
        ${this._st(r.skip_script) ? `<div class="btns" style="margin-top:8px">${[[1, 2], [5, 10], [10, 20], [20, 40]].map(([mn, pr]) => `<button class="b" data-skip="${pr}"${busy ? ' disabled' : ''}>${ICON.fwd}+${mn} min</button>`).join('')}</div>` : ''}
      </div>
      <div class="sec"><h4>Live delay</h4>
        <div class="num"><button class="b" data-delay="-5">−5</button><button class="b" data-delay="-1">−1</button><b>${BAD.includes(delay) ? '--' : esc(Math.round(Number(delay)))}s</b><button class="b" data-delay="1">+1</button><button class="b" data-delay="5">+5</button></div>
        <div class="btns" style="margin-top:10px">${refOpts.map((o) => `<button class="b ${o === this._v(d.reference) ? 'sel' : ''}" data-ref="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="btns" style="margin-top:8px"><button class="b ${cal ? 'on' : ''}" data-toggle="${esc(d.calibrate)}">${cal ? 'Calibration armed' : 'Arm calibration'}</button>${btn(d.match, ICON.tune, 'Match live delay', 'pri')}</div>
        <p>Arm calibration, then press Match the moment the session goes live on your TV.</p>
      </div>
      <div class="sec"><h4>Race-week spoiler shield (${esc(delayLbl)})<span class="sp"></span><button class="b ${this._shieldOn ? 'on' : ''}" data-shield-toggle="1">${this._shieldOn ? 'On' : 'Off'}</button></h4>
        ${this._shieldOn ? `<div class="btns" style="margin-bottom:8px"><button class="b" data-shield-step="-6">−6h</button>${[12, 24, 48, 72, 168].map((h) => `<button class="b ${delayH === h ? 'sel' : ''}" data-shield-hrs="${h}">${h === 168 ? '7d' : h + 'h'}</button>`).join('')}<button class="b" data-shield-step="6">+6h</button></div>
        <div class="btns" style="margin-bottom:8px">${[['practice', 'Practice'], ['quali', 'Quali'], ['sprint', 'Sprint'], ['race', 'Race'], ['standings', 'Standings']].map(([k, lbl]) => `<button class="b ${this._shieldScope[k] ? 'on' : ''}" data-shield-scope="${k}">${esc(lbl)}</button>`).join('')}</div>` : ''}
        ${this._shieldOn && sp.inWindow ? `<div class="btns" style="margin-bottom:6px">${!sp.revealed ? `<button class="b pri" data-reveal="${esc(sp.key)}">${ICON.eye} Reveal ${esc(shortGP(sp.raceName))}</button>` : `<button class="b" data-rehide="${esc(sp.key)}">${ICON.shield} Re-hide ${esc(shortGP(sp.raceName))}</button>`}</div>` : ''}
        <p>${!this._shieldOn ? `Shield mode is off — all sessions, results, and standings show normally.` : (sp.inWindow && !sp.revealed ? `Shielding ${esc(this._scopeSummary(this._shieldScope))} for ${esc(shortGP(sp.raceName))} — reveals automatically in ${esc(this._fmtShieldLeft(sp.remainingMs))}.` : (sp.inWindow && sp.revealed ? `${esc(shortGP(sp.raceName))} manually revealed (${esc(this._fmtShieldLeft(sp.remainingMs))} left in window). Next race week will auto-shield again.` : `Armed for ${esc(this._scopeSummary(this._shieldScope))} — stays hidden until ${esc(delayLbl)} after the race ends.`))}</p>
      </div>
      ${this._st(c.lights && c.lights.toggle) ? `<div class="sec"><h4>${esc((c.lights && c.lights.label) || 'Race Lights')}<span class="sp"></span><button class="b ${this._v(c.lights.toggle) === 'on' ? 'on' : ''}" data-toggle="${esc(c.lights.toggle)}">${this._v(c.lights.toggle) === 'on' ? 'On' : 'Off'}</button></h4><p>Sync your TV backlight or RGB lights with live track flags and race moments.</p></div>` : ''}
      <div class="sec"><h4>Forecast Units<span class="sp"></span><span style="text-transform:none;letter-spacing:0">${this._useCelsius() ? '°C / km/h' : '°F / mph'}</span></h4>
        <div class="btns">${[['auto', 'Auto (HA)'], ['F', '°F / mph'], ['C', '°C / km/h']].map(([u, lbl]) => `<button class="b ${this._tempUnit === u ? 'sel' : ''}" data-unit="${u}">${esc(lbl)}</button>`).join('')}</div>
      </div>
      <div class="sec"><h4>Time Format<span class="sp"></span><span style="text-transform:none;letter-spacing:0">${this._use24h() ? '24h' : '12h (AM/PM)'}</span></h4>
        <div class="btns">${[['auto', 'Auto (HA)'], ['12h', '12h (AM/PM)'], ['24h', '24h']].map(([f, lbl]) => `<button class="b ${this._timeFmt === f ? 'sel' : ''}" data-timefmt="${f}">${esc(lbl)}</button>`).join('')}</div>
      </div>
      ${this._st(c.no_spoiler) ? `<div class="sec"><h4>Live no-spoiler mode<span class="sp"></span><button class="b ${ns ? 'on' : ''}" data-toggle="${esc(c.no_spoiler)}">${ns ? 'On' : 'Off'}</button></h4><p>While on, live timing stays off during sessions, so the lights and this card won't follow the session.</p></div>` : ''}
    </div>`;
    if (html !== this._sheetHtml) {
      const prevBox = this._sheet.querySelector('.box');
      const prevTop = prevBox ? prevBox.scrollTop : 0;
      this._sheetHtml = html;
      this._sheet.innerHTML = html;
      const nextBox = this._sheet.querySelector('.box');
      if (nextBox && prevTop) nextBox.scrollTop = prevTop;
    }
    this._sheet.classList.add('show');
  }
  _say(t) { this._toast.textContent = t; this._toast.classList.add('show'); clearTimeout(this._tt); this._tt = setTimeout(() => this._toast.classList.remove('show'), 1800); }
  _more(e) { const ev = new Event('hass-more-info', { bubbles: true, composed: true }); ev.detail = { entityId: e }; this.dispatchEvent(ev); }
  _call(dom, svc, data) { return this._hass.callService(dom, svc, data).catch((err) => this._say('Failed: ' + (err && err.message ? err.message : 'error'))); }

  _onClick(e) {
    const t = (sel) => e.target.closest(sel);
    let el;
    if ((el = t('[data-tab]'))) { e.stopPropagation(); this._tab = el.dataset.tab; this._render(); return; }
    if ((el = t('[data-reveal]'))) {
      e.stopPropagation();
      const k = el.dataset.reveal;
      if (k) { this._revealed = Object.assign({}, this._revealed, { [k]: true }); this._saveRevealed(); this._render(); this._say('Results revealed'); }
      return;
    }
    if ((el = t('[data-rehide]'))) {
      e.stopPropagation();
      const k = el.dataset.rehide;
      if (k && this._revealed) { delete this._revealed[k]; this._saveRevealed(); this._render(); this._say('Results shielded'); }
      return;
    }
    if ((el = t('[data-shield-toggle]'))) {
      e.stopPropagation();
      this._shieldOn = !this._shieldOn;
      this._saveShieldOn();
      this._render();
      this._say(this._shieldOn ? 'Spoiler shield on' : 'Spoiler shield off');
      return;
    }
    if ((el = t('[data-shield-hrs]'))) {
      e.stopPropagation();
      const h = Math.max(1, Math.min(168, Number(el.dataset.shieldHrs) || 48));
      this._shieldHours = h;
      this._saveShieldHours();
      this._render();
      this._say(`Shield delay: ${this._delayLabel(h)}`);
      return;
    }
    if ((el = t('[data-shield-step]'))) {
      e.stopPropagation();
      const cur = Number(this._shieldHours) || 48;
      const h = Math.max(6, Math.min(168, cur + Number(el.dataset.shieldStep)));
      this._shieldHours = h;
      this._saveShieldHours();
      this._render();
      this._say(`Shield delay: ${this._delayLabel(h)}`);
      return;
    }
    if ((el = t('[data-shield-scope]'))) {
      e.stopPropagation();
      const k = el.dataset.shieldScope;
      if (k && Object.prototype.hasOwnProperty.call(DEFAULT_SHIELD_SCOPE, k)) {
        this._shieldScope = Object.assign({}, this._shieldScope, { [k]: !this._shieldScope[k] });
        this._saveShieldScope();
        this._render();
        this._say(`${k.charAt(0).toUpperCase() + k.slice(1)} shield ${this._shieldScope[k] ? 'on' : 'off'}`);
      }
      return;
    }
    if ((el = t('[data-unit]'))) {
      e.stopPropagation();
      this._tempUnit = this._normUnit(el.dataset.unit);
      this._saveTempUnit();
      this._render();
      this._say(`Units: ${this._tempUnit === 'auto' ? 'Auto (' + (this._useCelsius() ? '°C' : '°F') + ')' : (this._tempUnit === 'C' ? '°C / km/h' : '°F / mph')}`);
      return;
    }
    if ((el = t('[data-timefmt]'))) {
      e.stopPropagation();
      this._timeFmt = this._normTimeFmt(el.dataset.timefmt);
      this._saveTimeFmt();
      this._render();
      this._say(`Time format: ${this._timeFmt === 'auto' ? 'Auto (' + (this._use24h() ? '24h' : '12h') + ')' : this._timeFmt}`);
      return;
    }
    if ((el = t('[data-tower-toggle]'))) {
      e.stopPropagation();
      this._towerFull = !this._towerFull;
      this._saveTowerFull();
      this._render();
      return;
    }
    if ((el = t('[data-press]'))) { this._call('button', 'press', { entity_id: el.dataset.press }); this._say('Sent'); return; }
    if ((el = t('[data-skip]'))) { this._call('script', 'turn_on', { entity_id: this._c.replay.skip_script, variables: { presses: Number(el.dataset.skip) } }); this._say('Skipping ahead'); return; }
    if ((el = t('[data-delay]'))) {
      const e2 = this._c.delay.value, cur = Number(this._v(e2)) || 0;
      const mn = Number(this._a(e2, 'min') ?? 0), mx = Number(this._a(e2, 'max') ?? 300);
      const v = Math.max(mn, Math.min(mx, cur + Number(el.dataset.delay)));
      this._call('number', 'set_value', { entity_id: e2, value: v }); return;
    }
    if ((el = t('[data-ref]'))) { this._call('select', 'select_option', { entity_id: this._c.delay.reference, option: el.dataset.ref }); return; }
    if ((el = t('[data-toggle]'))) { const eid = el.dataset.toggle; this._call(eid.split('.')[0] || 'switch', 'toggle', { entity_id: eid }); return; }
    if ((el = t('[data-act]'))) {
      const a = el.dataset.act;
      if (a === 'sheet') { this._sheetOpen = true; this._renderSheet(); }
      else if (a === 'close') { this._sheetOpen = false; this._sheet.classList.remove('show'); }
      else if (a === 'more' && el.dataset.e) this._more(el.dataset.e);
      return;
    }
    if (e.target === this._sheet) { this._sheetOpen = false; this._sheet.classList.remove('show'); }
  }
  _onChange(e) {
    const el = e.target.closest('[data-sel]');
    if (el) this._call('select', 'select_option', { entity_id: el.dataset.sel, option: el.value });
  }
}

if (!customElements.get('pit-wall-card')) customElements.define('pit-wall-card', PitWallCard);
window.customCards = window.customCards || [];
if (!window.customCards.find((c) => c.type === 'pit-wall-card')) window.customCards.push({ type: 'pit-wall-card', name: 'Pit Wall (F1)', description: 'Illustrated F1 race weekend card', preview: false });
console.info(`%c PIT-WALL-CARD %c v${PWC_VERSION} `, 'background:#E10600;color:#fff;font-weight:700', 'background:#15161D;color:#fff');
