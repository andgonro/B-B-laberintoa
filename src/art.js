const ink = '#2a1d17';

// Original cast: upright cartoon dogs with their own colours, clothes and markings.
const looks = {
  ibai: {
    fur: '#7FB2E6', light: '#F2E3A5', ear: '#3F6FB6', ears: 'floppy', size: 0.82, spots: '#2B4A81',
    top: '#3f9b5a', topDark: '#2c7442', bottom: '#3b5b8c', shoes: '#e0533f', outfit: 'tee',
  },
  irati: {
    fur: '#F09A56', light: '#F7E0B6', ear: '#C9662D', ears: 'round', size: 0.72, spots: '#9C4A1E',
    top: '#ffcf3f', topDark: '#d9a520', bottom: '#ffcf3f', shoes: '#4fb06b', outfit: 'raincoat',
  },
  lur: {
    fur: '#E3A463', light: '#F5E4C5', ear: '#B9743B', ears: 'long', size: 0.98, spots: '#8E5425',
    top: '#9b6ad3', topDark: '#7547a8', bottom: '#2f3f57', shoes: '#f2efe6', outfit: 'sweater',
  },
  aitor: {
    fur: '#5D86C3', light: '#F2E3A5', ear: '#3F6FB6', ears: 'tipped', size: 1, brows: true, spots: '#22385E',
    top: '#c2a66a', topDark: '#94794a', bottom: '#5b4a35', shoes: '#4a3525', outfit: 'explorer',
  },
};

function ears(look, side) {
  const { ear } = look;
  if (side) {
    return {
      long: `<ellipse cx="30" cy="24" rx="4.2" ry="10.5" transform="rotate(10 30 24)" fill="${ear}"/>`,
      round: `<ellipse cx="30.5" cy="17" rx="4.8" ry="6" transform="rotate(-10 30.5 17)" fill="${ear}"/>`,
      tipped: `<path d="M29 15 L29 2 Q35 5 36 11 Z" fill="${ear}"/>`,
      floppy: `<ellipse cx="30.5" cy="20" rx="4.3" ry="8.2" transform="rotate(10 30.5 20)" fill="${ear}"/>`,
    }[look.ears];
  }
  switch (look.ears) {
    case 'long':
      return `<ellipse cx="20" cy="22" rx="4.6" ry="11" transform="rotate(14 20 22)" fill="${ear}"/>
        <ellipse cx="44" cy="22" rx="4.6" ry="11" transform="rotate(-14 44 22)" fill="${ear}"/>`;
    case 'round':
      return `<ellipse cx="21" cy="15" rx="5" ry="6.5" transform="rotate(25 21 15)" fill="${ear}"/>
        <ellipse cx="43" cy="15" rx="5" ry="6.5" transform="rotate(-25 43 15)" fill="${ear}"/>`;
    case 'tipped':
      return `<path d="M21 13 L18 0 Q24 1 27 7 Z" fill="${ear}"/><path d="M43 13 L46 0 Q40 1 37 7 Z" fill="${ear}"/>`;
    default:
      return `<ellipse cx="20.5" cy="18" rx="4.5" ry="8.5" transform="rotate(20 20.5 18)" fill="${ear}"/>
        <ellipse cx="43.5" cy="18" rx="4.5" ry="8.5" transform="rotate(-20 43.5 18)" fill="${ear}"/>`;
  }
}

function hat(cx, cy) {
  return `<ellipse cx="${cx}" cy="${cy + 2}" rx="14" ry="3.2" fill="#7a6440"/>
    <path d="M${cx - 8.5} ${cy + 2} Q${cx - 8.5} ${cy - 8} ${cx} ${cy - 8} Q${cx + 8.5} ${cy - 8} ${cx + 8.5} ${cy + 2} Z" fill="#8a7248"/>
    <rect x="${cx - 8.5}" y="${cy - 1.2}" width="17" height="2.4" fill="#4e3d24"/>`;
}

const leg = (look, x, cls, back = false) => `<g class="${cls}">
    <rect x="${x}" y="45" width="6" height="11" rx="3" fill="${back ? look.ear : look.bottom}"/>
    <rect x="${x}" y="51" width="6" height="6" rx="2" fill="${look.fur}"/>
    <ellipse cx="${x + 3.5}" cy="58" rx="4.2" ry="2.4" fill="${look.shoes}"/>
    <rect x="${x - .5}" y="58" width="8" height="1.3" rx=".6" fill="#fff" opacity=".55"/>
  </g>`;

const arm = (look, x, cls) => `<g class="${cls}">
    <rect x="${x}" y="33" width="5" height="12" rx="2.5" fill="${look.top}"/>
    <circle cx="${x + 2.5}" cy="45.5" r="2.8" fill="${look.fur}"/>
  </g>`;

function torso(look, cx) {
  const shape = `<path d="M${cx - 9} 36 Q${cx - 9} 31 ${cx} 31 Q${cx + 9} 31 ${cx + 9} 36 L${cx + 10} 48 Q${cx} 51 ${cx - 10} 48 Z" fill="${look.top}"/>`;
  const extras = {
    tee: `<path d="M${cx - 4} 31.5 Q${cx} 35 ${cx + 4} 31.5" stroke="${look.topDark}" stroke-width="1.4" fill="none"/>
      <path d="M${cx - 2} 40 l2 -2.5 l2 2.5 l-2 2.5 Z" fill="#ffe17a"/>`,
    raincoat: `<path d="M${cx - 10} 48 L${cx - 11.5} 52 Q${cx} 55 ${cx + 11.5} 52 L${cx + 10} 48 Z" fill="${look.top}"/>
      <path d="M${cx} 32 V52" stroke="${look.topDark}" stroke-width="1"/>
      <circle cx="${cx + 2}" cy="38" r="1" fill="${look.topDark}"/><circle cx="${cx + 2}" cy="44" r="1" fill="${look.topDark}"/>`,
    sweater: `<path d="M${cx - 9} 45 Q${cx} 47.5 ${cx + 9} 45" stroke="${look.topDark}" stroke-width="2.2" fill="none"/>
      <path d="M${cx - 5} 32 Q${cx} 34.5 ${cx + 5} 32" stroke="${look.topDark}" stroke-width="2" fill="none"/>`,
    explorer: `<path d="M${cx - 4} 31.5 L${cx} 36 L${cx + 4} 31.5" stroke="${look.topDark}" stroke-width="1.4" fill="none"/>
      <rect x="${cx - 7.5}" y="37" width="5" height="4" rx="1" fill="${look.topDark}"/><rect x="${cx + 2.5}" y="37" width="5" height="4" rx="1" fill="${look.topDark}"/>
      <rect x="${cx - 10}" y="45" width="20" height="2.2" fill="#4e3d24"/>`,
  }[look.outfit];
  return shape + extras;
}

function face(look) {
  return `<ellipse cx="32" cy="22.5" rx="7" ry="5.3" fill="${look.light}"/>
    <ellipse cx="32" cy="19.6" rx="2.8" ry="2" fill="${ink}"/>
    <path d="M29 23.5 Q32 26.8 35 23.5" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" fill="none"/>
    <path d="M31 25 Q32 28 33.5 25.3" fill="#e86f7a"/>
    <circle cx="26.8" cy="14.5" r="2.2" fill="${ink}"/><circle cx="37.2" cy="14.5" r="2.2" fill="${ink}"/>
    <circle cx="27.5" cy="13.8" r=".75" fill="#fff"/><circle cx="37.9" cy="13.8" r=".75" fill="#fff"/>
    ${look.size < 0.9 ? '<circle cx="23" cy="20" r="2.2" fill="#ff8f8f" opacity=".45"/><circle cx="41" cy="20" r="2.2" fill="#ff8f8f" opacity=".45"/>' : ''}
    ${look.brows ? `<path d="M23.5 11 Q27 9 30 10.5" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      <path d="M34 10.5 Q37 9 40.5 11" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" fill="none"/>` : ''}`;
}

function front(look, isBack) {
  const head = `${ears(look)}<ellipse cx="32" cy="17" rx="12.5" ry="11.5" fill="${look.fur}"/>
    ${look.spots ? `<circle cx="${isBack ? 27 : 38.5}" cy="10.5" r="3.8" fill="${look.spots}"/>` : ''}
    ${isBack ? '' : face(look)}
    ${look.outfit === 'explorer' ? hat(32, 6) : ''}`;
  const tail = `<path d="M38 46 Q47 44 46 35" stroke="${look.fur}" stroke-width="3.6" stroke-linecap="round" fill="none"/>`;
  return `${isBack ? '' : tail}
    ${leg(look, 25, 'leg-a')}${leg(look, 33, 'leg-b')}
    ${arm(look, 19, 'arm-a')}${arm(look, 40, 'arm-b')}
    ${torso(look, 32)}
    ${isBack ? `<path d="M32 46 Q30 40 35 35" stroke="${look.fur}" stroke-width="3.8" stroke-linecap="round" fill="none"/>` : ''}
    ${head}`;
}

function side(look) {
  const { fur, light } = look;
  return `
    <path d="M25 44 Q16 42 18 32" stroke="${fur}" stroke-width="3.6" stroke-linecap="round" fill="none"/>
    ${arm(look, 28.5, 'arm-b')}
    ${leg(look, 28, 'leg-b', true)}
    ${leg(look, 29, 'leg-a')}
    ${torso(look, 31)}
    ${arm(look, 29.5, 'arm-a')}
    <ellipse cx="34" cy="18" rx="11" ry="10" fill="${fur}"/>
    ${look.spots ? `<circle cx="29" cy="12" r="3.8" fill="${look.spots}"/>` : ''}
    <ellipse cx="42.5" cy="22" rx="7.5" ry="5.2" fill="${light}"/>
    <ellipse cx="49" cy="19.8" rx="2.6" ry="2" fill="${ink}"/>
    <path d="M42 25 Q45 26.5 48 24.5" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" fill="none"/>
    <circle cx="38" cy="14.5" r="2.1" fill="${ink}"/><circle cx="38.6" cy="13.9" r=".7" fill="#fff"/>
    ${look.brows ? `<path d="M35 10.5 Q38 8.8 41 10.5" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" fill="none"/>` : ''}
    ${look.size < 0.9 ? '<circle cx="37" cy="20" r="2" fill="#ff8f8f" opacity=".45"/>' : ''}
    ${ears(look, true)}
    ${look.outfit === 'explorer' ? hat(35, 6) : ''}`;
}

export function characterSvg(member, facing = 'down') {
  const look = looks[member];
  if (!look) throw new Error(`Unknown family member: ${member}`);
  const drawing = facing === 'down' || facing === 'up' ? front(look, facing === 'up') : side(look);
  const mirrored = facing === 'left' ? `<g transform="translate(64 0) scale(-1 1)">${drawing}</g>` : drawing;
  return `<svg class="dog ${facing === 'left' || facing === 'right' ? 'side' : 'front'}" viewBox="0 -2 64 64" aria-hidden="true" focusable="false">
    <ellipse cx="32" cy="59.5" rx="${15 * look.size}" ry="2.6" fill="#0b1712" opacity=".3"/>
    <g transform="translate(32 60) scale(${look.size}) translate(-32 -60)">${mirrored}</g>
  </svg>`;
}

const tiles = {
  path: () => `<circle cx="7" cy="24" r="1.6" fill="#fff" opacity=".18"/><circle cx="9.5" cy="26" r="1" fill="#000" opacity=".12"/>
    <circle cx="23" cy="8" r="1.3" fill="#fff" opacity=".15"/><circle cx="20" cy="20" r=".9" fill="#000" opacity=".1"/>
    <path d="M25 29 l1 -3.5 l1 3.5 M27 29 l1.8 -3" stroke="var(--hedge-light)" stroke-width="1" stroke-linecap="round" fill="none"/>`,
  wall: () => `<rect x="-1" y="22" width="34" height="11" fill="#000" opacity=".22"/>
    <circle cx="6" cy="22" r="8" style="fill:var(--hedge)"/><circle cx="26" cy="22" r="8" style="fill:var(--hedge)"/>
    <circle cx="16" cy="13" r="11" style="fill:var(--hedge)"/>
    <circle cx="9" cy="10" r="6.5" style="fill:var(--hedge-light)" opacity=".9"/>
    <circle cx="22" cy="9" r="6" style="fill:var(--hedge-light)" opacity=".75"/>
    <circle cx="5" cy="20" r="4.5" style="fill:var(--hedge-light)" opacity=".6"/>
    <circle cx="27" cy="19" r="4.5" style="fill:var(--hedge-light)" opacity=".55"/>
    <circle cx="7" cy="7" r="2" fill="#fff" opacity=".2"/>
    <circle cx="12" cy="15" r="1.3" style="fill:var(--flower)"/><circle cx="23" cy="16" r="1.1" style="fill:var(--flower)"/>
    <circle cx="18" cy="5" r="1" fill="#fff6d8"/>`,
  star: () => `<path d="M16 5 L19 12.5 L27 13 L21 18 L23 26 L16 21.5 L9 26 L11 18 L5 13 L13 12.5 Z"
    fill="#ffdc81" stroke="#b8862f" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M14 11 L16 7.5" stroke="#fff6d0" stroke-width="1.3" stroke-linecap="round"/>`,
  plate: () => `<rect x="5" y="5" width="22" height="22" rx="3" fill="#6d5a35" stroke="#ffdd8f" stroke-width="1.4" stroke-dasharray="3 2"/>
    <path d="M8 24 L24 8 M8 18 L18 8 M14 24 L24 14" stroke="#9c8250" stroke-width="2.2"/>
    <circle cx="16" cy="16" r="3" fill="#ffdd8f" opacity=".75"/>`,
  closedGate: () => `<rect x="3" y="4" width="4" height="26" rx="1.5" fill="#6b4a2a"/><rect x="25" y="4" width="4" height="26" rx="1.5" fill="#6b4a2a"/>
    <rect x="7" y="8" width="18" height="3" fill="#8d6234"/><rect x="7" y="22" width="18" height="3" fill="#8d6234"/>
    <path d="M10 8 V25 M14 8 V25 M18 8 V25 M22 8 V25" stroke="#c98a45" stroke-width="2.4"/>
    <circle cx="16" cy="16.5" r="2.4" fill="#ffd080"/>`,
  openGate: () => `<rect x="3" y="4" width="4" height="26" rx="1.5" fill="#6b4a2a"/><rect x="25" y="4" width="4" height="26" rx="1.5" fill="#6b4a2a"/>
    <path d="M7 9 L11 7 V24 L7 26 Z M25 9 L21 7 V24 L25 26 Z" fill="#c98a45"/>
    <path d="M12 27 Q16 24 20 27" stroke="#a7f1c3" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  mark: () => `<ellipse cx="16" cy="22" rx="11" ry="6.5" fill="#7c8a8a"/><ellipse cx="16" cy="20" rx="10" ry="5.5" fill="#9aa7a5"/>
    <path d="M16 10 L21 17 L16 24 L11 17 Z" fill="#9bf0e6" stroke="#2f8d86" stroke-width="1.2"/>
    <path d="M16 13 L18.5 17 L16 21" stroke="#e9fffb" stroke-width="1" fill="none"/>`,
  lantern: (lit) => `${lit ? '<circle cx="16" cy="15" r="13" fill="url(#glow)"/>' : ''}
    <rect x="15" y="3" width="2" height="5" fill="#4b3a26"/>
    <path d="M12 8 H20 L22 11 H10 Z" fill="#b67a33"/>
    <rect x="10.5" y="11" width="11" height="12" rx="2" fill="${lit ? '#ffe28a' : '#3d4a4c'}" stroke="#b67a33" stroke-width="1.6"/>
    <path d="M16 13 Q19 17 16 21 Q13 17 16 13 Z" fill="${lit ? '#ff9e3d' : '#5d6a6b'}"/>
    <path d="M9 23 H23 L21 26 H11 Z" fill="#b67a33"/>
    <defs><radialGradient id="glow"><stop offset="0" stop-color="#ffe9a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>`,
  exit: () => `<rect x="8" y="4" width="2.4" height="25" rx="1" fill="#e9dcc2"/>
    <path d="M10.4 5 Q16 3 20 6 T27 6 V16 Q23 18 19 15.5 T10.4 16 Z" fill="#ff8a6b"/>
    <path d="M14 8 L16 10.5 L19 7.5" stroke="#fff3dc" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <ellipse cx="9.2" cy="29" rx="4" ry="1.5" fill="#0b1712" opacity=".35"/>`,
  crossing: (safe) => `<rect width="32" height="32" fill="${safe ? '#2c6b5a' : '#245b77'}"/>
    <path d="M2 8 q3 -2 6 0 t6 0 M18 26 q3 -2 6 0 t6 0 M3 27 q2 -1.5 4 0" stroke="#cdeefa" stroke-width="1.1" fill="none" opacity=".7"/>
    <ellipse cx="11" cy="15" rx="6" ry="4" fill="#8c958f"/><ellipse cx="11" cy="14" rx="5" ry="3" fill="#b2b9b3"/>
    <ellipse cx="22" cy="20" rx="6" ry="4" fill="#8c958f"/><ellipse cx="22" cy="19" rx="5" ry="3" fill="#b2b9b3"/>`,
  crate: () => `<rect x="3" y="3" width="26" height="26" rx="2.5" fill="#a16639" stroke="#e3a464" stroke-width="1.6"/>
    <path d="M3 11 H29 M3 21 H29" stroke="#6f482b" stroke-width="1.4"/>
    <path d="M5 27 L27 5" stroke="#d58f53" stroke-width="3"/>
    <circle cx="6" cy="6" r=".9" fill="#3a2414"/><circle cx="26" cy="6" r=".9" fill="#3a2414"/>
    <circle cx="6" cy="26" r=".9" fill="#3a2414"/><circle cx="26" cy="26" r=".9" fill="#3a2414"/>`,
  soil: () => `<path d="M2 26 Q4 12 16 9 Q28 12 30 26 Z" fill="#7a5132"/>
    <path d="M6 24 Q9 15 16 13 Q24 15 26 24 Z" fill="#94653f"/>
    <circle cx="11" cy="20" r="1.2" fill="#5a3a22"/><circle cx="19" cy="17" r="1" fill="#5a3a22"/><circle cx="22" cy="22" r="1.3" fill="#5a3a22"/>
    <path d="M15 10 q1 -4 3 -5" stroke="#8fc36a" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  dugSoil: () => `<ellipse cx="16" cy="18" rx="12" ry="8" fill="#4a2f1c"/><ellipse cx="16" cy="19" rx="9" ry="5.5" fill="#33200f"/>
    <path d="M3 27 q3 -4 6 0 Z M23 27 q3 -4 6 0 Z" fill="#94653f"/>`,
  fence: () => `<rect x="2" y="13" width="28" height="3" rx="1" fill="#d9c7a3"/><rect x="2" y="21" width="28" height="3" rx="1" fill="#d9c7a3"/>
    <path d="M5 26 V12 L7 9 L9 12 V26 Z M13 26 V12 L15 9 L17 12 V26 Z M21 26 V12 L23 9 L25 12 V26 Z" fill="#efe2c4" stroke="#a8936b" stroke-width=".8"/>`,
};

export function tileSvg(name, { lit = false, safe = false } = {}) {
  const draw = tiles[name === 'gate' ? 'closedGate' : name];
  if (!draw) throw new Error(`Unknown tile art: ${name}`);
  return `<svg class="tile-art" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${draw(name === 'crossing' ? safe : lit)}</svg>`;
}
