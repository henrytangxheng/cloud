function tileName(id) {
  const num = "一二三四五六七八九"[id % 9];
  const suit = ["万", "筒", "条"][Math.floor(id / 9)];
  return num + suit;
}
function counts(hand) {
  const c = Array(27).fill(0);
  hand.forEach(t => c[t]++);
  return c;
}
function canMelds(c, left) {
  if (left === 0) return true;
  let i = 0;
  while (i < 27 && c[i] === 0) i++;
  if (i === 27) return left === 0;
  if (c[i] >= 3) {
    c[i] -= 3;
    if (canMelds(c, left - 3)) { c[i] += 3; return true; }
    c[i] += 3;
  }
  if (i % 9 <= 6 && c[i] && c[i + 1] && c[i + 2]) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    if (canMelds(c, left - 3)) { c[i]++; c[i + 1]++; c[i + 2]++; return true; }
    c[i]++; c[i + 1]++; c[i + 2]++;
  }
  return false;
}
function canHu(hand) {
  if (hand.length !== 14) return false;
  const c = counts(hand);
  for (let i = 0; i < 27; i++) {
    if (c[i] < 2) continue;
    c[i] -= 2;
    if (canMelds(c, 12)) { c[i] += 2; return true; }
    c[i] += 2;
  }
  return false;
}
function onlyPungs(c, left) {
  if (left === 0) return true;
  let i = 0;
  while (i < 27 && c[i] === 0) i++;
  if (i === 27) return false;
  if (c[i] < 3) return false;
  c[i] -= 3;
  const ok = onlyPungs(c, left - 3);
  c[i] += 3;
  return ok;
}
function isAllPungs(hand) {
  const c = counts(hand);
  for (let i = 0; i < 27; i++) {
    if (c[i] < 2) continue;
    c[i] -= 2;
    if (onlyPungs(c, 12)) { c[i] += 2; return true; }
    c[i] += 2;
  }
  return false;
}
function isOneSuit(hand) {
  const suit = Math.floor(hand[0] / 9);
  return hand.every(t => Math.floor(t / 9) === suit);
}
function huAward(hand) {
  const parts = [];
  if (isAllPungs(hand)) parts.push({ name: "碰碰胡", pts: 2 });
  else parts.push({ name: "平胡", pts: 1 });
  if (isOneSuit(hand)) parts.push({ name: "清一色", pts: 4 });
  return { parts, pts: parts.reduce((sum, p) => sum + p.pts, 0), label: parts.map(p => p.name).join("、") };
}
const TILE_FONT = '"PingFang SC","Noto Sans SC","WenQuanYi Micro Hei","Droid Sans Fallback",sans-serif';
function tileSvg(id) {
  const suit = Math.floor(id / 9);
  const n = id % 9;
  const face = suit === 0 ? wanFace(n) : suit === 1 ? tongFace(n) : tiaoFace(n);
  return `<svg class="mj-face" viewBox="0 0 80 112" aria-hidden="true">
    <rect x="2" y="2" width="76" height="108" rx="7" fill="#f3ecdf" stroke="#3a2c22" stroke-width="2"/>
    <rect x="5" y="4" width="70" height="22" rx="4" fill="#fffaf2" opacity="0.8"/>
    <rect x="6" y="6" width="68" height="100" rx="4" fill="none" stroke="#c8b48a" stroke-width="1.2"/>
    ${face}
  </svg>`;
}
function wanFace(n) {
  const num = "一二三四五六七八九"[n];
  return `<text x="40" y="54" text-anchor="middle" font-size="32" font-weight="700" fill="#1a1612" font-family='${TILE_FONT}'>${num}</text>
    <text x="40" y="86" text-anchor="middle" font-size="26" font-weight="700" fill="#c5161d" font-family='${TILE_FONT}'>万</text>`;
}
function tongFace(n) {
  const spots = [
    [[40, 58]],
    [[40, 42], [40, 76]],
    [[40, 36], [40, 58], [40, 80]],
    [[27, 44], [53, 44], [27, 74], [53, 74]],
    [[27, 40], [53, 40], [40, 58], [27, 76], [53, 76]],
    [[27, 38], [53, 38], [27, 58], [53, 58], [27, 78], [53, 78]],
    [[40, 32], [27, 48], [53, 48], [27, 64], [53, 64], [27, 82], [53, 82]],
    [[27, 34], [53, 34], [27, 50], [53, 50], [27, 66], [53, 66], [27, 84], [53, 84]],
    [[24, 36], [40, 36], [56, 36], [24, 58], [40, 58], [56, 58], [24, 80], [40, 80], [56, 80]]
  ][n];
  const r = n === 0 ? 13 : n >= 7 ? 7 : 8.5;
  return spots.map((p, i) => {
    let fill = "#1d6aa3";
    if (n === 0 || (n === 4 && i === 2) || (n === 8 && i === 4)) fill = "#d23a32";
    else if (n % 2 === 1) fill = "#1f7a46";
    return `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${fill}" stroke="#142018" stroke-width="1"/>
      <circle cx="${p[0] - r * 0.28}" cy="${p[1] - r * 0.28}" r="${r * 0.28}" fill="#fff" opacity="0.55"/>`;
  }).join("");
}
function bamboo(x, y, h) {
  const w = 8;
  const top = y - h / 2;
  const left = x - w / 2;
  return `<g>
    <rect x="${left}" y="${top}" width="${w}" height="${h}" rx="3" fill="#1c8a48" stroke="#0d4124" stroke-width="1"/>
    <rect x="${left}" y="${top + 2}" width="${w}" height="3.2" fill="#d23a32"/>
    <rect x="${left}" y="${top + h - 5}" width="${w}" height="3.2" fill="#d23a32"/>
    <path d="M${x} ${top + 7} V${top + h - 7}" stroke="#e7ffef" stroke-width="1.2"/>
  </g>`;
}
function tiaoFace(n) {
  if (n === 0) return bamboo(40, 62, 52);
  const spots = [
    [],
    [[30, 62], [50, 62]],
    [[24, 62], [40, 62], [56, 62]],
    [[28, 46], [52, 46], [28, 78], [52, 78]],
    [[28, 42], [52, 42], [40, 64], [28, 84], [52, 84]],
    [[28, 40], [52, 40], [28, 62], [52, 62], [28, 84], [52, 84]],
    [[40, 34], [26, 50], [54, 50], [26, 68], [54, 68], [26, 86], [54, 86]],
    [[26, 36], [54, 36], [26, 52], [54, 52], [26, 70], [54, 70], [26, 86], [54, 86]],
    [[24, 38], [40, 38], [56, 38], [24, 60], [40, 60], [56, 60], [24, 82], [40, 82], [56, 82]]
  ][n];
  const h = n >= 7 ? 16 : n >= 3 ? 18 : 36;
  return spots.map(p => bamboo(p[0], p[1], h)).join("");
}
function makeTileButton(id, onClick, extra) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "tile" + (extra ? " " + extra : "");
  el.setAttribute("aria-label", tileName(id));
  el.innerHTML = tileSvg(id);
  el.onclick = onClick;
  return el;
}
function newWall() {
  const wall = [];
  for (let i = 0; i < 27; i++) for (let k = 0; k < 4; k++) wall.push(i);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  return wall;
}
function personMark(name, file, seat) {
  return `<div class="who who-${seat}"><img class="portrait" src="art/${file}" alt=""><b>${name}</b></div>`;
}
function nightStreet() {
  const roof = (x, y, w) => {
    const h = 28;
    const tiles = [];
    for (let i = 0; i < 6; i++) {
      const yy = y + 8 + i * 3.2;
      tiles.push(`<path d="M${x + 10} ${yy} Q${x + w / 2} ${yy + 4} ${x + w - 10} ${yy}" fill="none" stroke="#6a5344" stroke-width="1"/>`);
    }
    return `<g>
      <path d="M${x} ${y + h} L${x + 8} ${y + 6} Q${x + w / 2} ${y - 8} ${x + w - 8} ${y + 6} L${x + w} ${y + h} Z" fill="#2a211c" stroke="#8a7048" stroke-width="1.4"/>
      <path d="M${x - 6} ${y + h - 2} Q${x + 10} ${y + 2} ${x + 22} ${y + h}" fill="none" stroke="#c4a36a" stroke-width="2"/>
      <path d="M${x + w + 6} ${y + h - 2} Q${x + w - 10} ${y + 2} ${x + w - 22} ${y + h}" fill="none" stroke="#c4a36a" stroke-width="2"/>
      ${tiles.join("")}
    </g>`;
  };
  const lantern = (x, y) => `<g>
    <line x1="${x}" y1="${y - 28}" x2="${x}" y2="${y - 8}" stroke="#6a3a1c" stroke-width="2"/>
    <ellipse cx="${x}" cy="${y + 8}" rx="14" ry="20" fill="#d22616"/>
    <ellipse cx="${x}" cy="${y + 2}" rx="8" ry="6" fill="#ffc27a"/>
    <rect x="${x - 5}" y="${y + 26}" width="10" height="5" rx="1" fill="#f0d7a2"/>
    <circle cx="${x}" cy="${y + 8}" r="34" fill="url(#mj-glow)"/>
  </g>`;
  return `<svg class="night-svg" viewBox="0 0 900 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="mj-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1a2038"/>
        <stop offset="0.45" stop-color="#2a1c28"/>
        <stop offset="1" stop-color="#140e0c"/>
      </linearGradient>
      <radialGradient id="mj-glow" cx="50%" cy="40%" r="50%">
        <stop offset="0" stop-color="#ffe0b0" stop-opacity="0.9"/>
        <stop offset="0.45" stop-color="#e25818" stop-opacity="0.45"/>
        <stop offset="1" stop-color="#e25818" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="900" height="430" fill="url(#mj-sky)"/>
    <g fill="#1a1418">
      <rect x="0" y="150" width="168" height="280"/>
      <rect x="732" y="150" width="168" height="280"/>
    </g>
    ${roof(8, 118, 150)}${roof(20, 168, 130)}${roof(742, 122, 146)}${roof(760, 174, 120)}
    ${roof(250, 36, 120)}${roof(390, 28, 120)}${roof(530, 36, 120)}
    <g fill="#e7a45a">
      <rect x="36" y="196" width="16" height="22"/><rect x="70" y="188" width="28" height="40" rx="2"/>
      <rect x="112" y="200" width="16" height="20"/>
      <rect x="770" y="198" width="16" height="22"/><rect x="804" y="186" width="28" height="42" rx="2"/>
      <rect x="848" y="202" width="16" height="20"/>
    </g>
    <g stroke="#6a5030" stroke-width="3" fill="none">
      <path d="M28 230 V360 M140 230 V360 M760 230 V360 M872 230 V360"/>
    </g>
    ${lantern(78, 210)}${lantern(822, 214)}${lantern(300, 78)}${lantern(600, 82)}
  </svg>`;
}
function wallSlots(n) {
  const topCap = 16;
  const sideCap = 5;
  const show = Math.min(Math.max(n, 0), topCap + sideCap * 2);
  const top = Math.min(topCap, show);
  const rest = show - top;
  const left = Math.ceil(rest / 2);
  return { top, left, right: rest - left };
}
function tileBackSvg() {
  return `<svg class="back" viewBox="0 0 36 52" aria-hidden="true">
    <rect x="1" y="1" width="34" height="50" rx="3" fill="#f3ead8" stroke="#6a4a28" stroke-width="1.3"/>
    <rect x="3.2" y="3.2" width="29.6" height="45.6" rx="2" fill="#146b52"/>
    <rect x="6" y="6" width="24" height="40" rx="1" fill="none" stroke="#e6c56a" stroke-width="1"/>
    <path d="M18 12 L23 18 L18 24 L13 18 Z" fill="none" stroke="#e6c56a" stroke-width="1"/>
    <path d="M18 24 L23 31 L18 38 L13 31 Z" fill="#d4ae58"/>
  </svg>`;
}
function backs(n) {
  return `<div class="backs">${Array.from({ length: n }, () => tileBackSvg()).join("")}</div>`;
}
function miniTiles(ids, landLast) {
  return ids.map((id, idx) => `<div class="mini-tile${landLast && idx === ids.length - 1 ? " land" : ""}">${tileSvg(id)}</div>`).join("");
}
function startTable() {
  const root = document.querySelector("#app");
  root.classList.add("scene-ghost");
  root.classList.remove("scene-gear");
  let handNo = 1;
  let score = 0;
  let wall = [];
  let hand = [];
  let drawn = null;
  let river = [];
  let npc = { shang: [], dui: [], xia: [] };
  let busy = false;
  let fresh = false;
  let follow = false;
  deal();
  function deal() {
    wall = newWall();
    hand = wall.splice(0, 13).sort((a, b) => a - b);
    drawn = wall.pop();
    river = [];
    const n = handNo;
    npc = {
      shang: [n % 9, 9 + (n * 2) % 9, 18 + (n * 3) % 9],
      dui: [(n + 3) % 9, 9 + (n + 1) % 9, 18 + (n + 4) % 9],
      xia: [(n + 6) % 9, 9 + (n + 5) % 9, 18 + (n + 2) % 9]
    };
    busy = false;
    fresh = true;
    follow = false;
    render();
  }
  function render() {
    const full = drawn == null ? hand.slice() : hand.concat([drawn]);
    const huOk = drawn != null && canHu(full);
    const slots = wallSlots(wall.length);
    root.innerHTML = `<div class="mj-screen">
      <div class="turn-hint">请把手机横过来</div>
      <div class="night">
        ${nightStreet()}
        ${personMark("对家", "seat-dui.png", "dui")}
        ${personMark("上家", "seat-shang.png", "shang")}
        ${personMark("下家", "seat-xia.png", "xia")}
        ${personMark("自家", "seat-self.png", "self")}
        <div class="mj-wood"><div class="mj-felt">
          <div class="wall wall-top">${backs(slots.top)}</div>
          <div class="wall wall-left">${backs(slots.left)}</div>
          <div class="wall wall-right">${backs(slots.right)}</div>
          <div class="center-rivers">
            <div class="disc disc-top">${miniTiles(npc.dui)}</div>
            <div class="disc disc-left">${miniTiles(npc.shang)}</div>
            <div class="disc disc-right">${miniTiles(npc.xia)}</div>
            <div class="disc disc-self" id="river"></div>
          </div>
          <div class="seat-hand">
            <div class="hand-scroll" id="hand-scroll"><div class="hand-main" id="hand"></div><div class="hand-draw" id="draw"></div></div>
          </div>
        </div></div>
        <div class="plaque-row">
          <button class="plaque" id="back" type="button">返回</button>
          <span class="plaque">第 ${handNo}/4 副</span>
          <span class="plaque">累计 ${score} 分</span>
          <span class="plaque">牌墙 ${wall.length}</span>
          <button class="plaque" id="hu" type="button" ${huOk ? "" : "disabled"}>胡</button>
        </div>
      </div>
    </div>`;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
    const handBox = document.getElementById("hand");
    hand.forEach((t, i) => handBox.appendChild(makeTileButton(t, () => discard("hand", i))));
    if (drawn != null) {
      document.getElementById("draw").appendChild(makeTileButton(drawn, () => discard("draw"), fresh ? "fresh" : ""));
    }
    fresh = false;
    document.getElementById("river").innerHTML = miniTiles(river, true);
    const sc = document.getElementById("hand-scroll");
    if (follow && sc) sc.scrollLeft = sc.scrollWidth;
    const hu = document.getElementById("hu");
    if (huOk) hu.onclick = () => {
      if (busy) return;
      busy = true;
      finishHand(true);
    };
  }
  function discard(from, i) {
    if (busy || drawn == null) return;
    busy = true;
    if (window.snd) window.snd.tap();
    const node = from === "draw" ? document.querySelector("#draw .tile") : document.querySelectorAll("#hand .tile")[i];
    if (node) node.classList.add("toss");
    const hu = document.getElementById("hu");
    if (hu) hu.disabled = true;
    const tile = from === "draw" ? drawn : hand[i];
    setTimeout(() => {
      if (from === "draw") drawn = null;
      else {
        hand.splice(i, 1);
        hand.push(drawn);
        hand.sort((a, b) => a - b);
        drawn = null;
      }
      river.push(tile);
      if (!wall.length) { finishHand(false); return; }
      drawn = wall.pop();
      fresh = true;
      follow = true;
      busy = false;
      render();
    }, 200);
  }
  function finishHand(won) {
    const award = won ? huAward(hand.concat([drawn])) : null;
    if (award) score += award.pts;
    if (window.snd) (won ? window.snd.ok() : window.snd.bad && window.snd.bad());
    const done = handNo >= 4;
    const detail = award
      ? `${award.parts.map(p => p.name + " " + p.pts + " 分").join("，")}。本副 ${award.pts} 分。`
      : "这副没胡成，本副 0 分。";
    const tail = done ? `四副打完，这一坐累计 ${score} 分。` : `累计 ${score} 分。`;
    const tiles = won ? hand.concat([drawn]).slice().sort((a, b) => a - b) : [];
    root.innerHTML = `<div class="mj-screen">
      <div class="turn-hint">请把手机横过来</div>
      <div class="night">
        ${nightStreet()}
        ${personMark("对家", "seat-dui.png", "dui")}
        ${personMark("上家", "seat-shang.png", "shang")}
        ${personMark("下家", "seat-xia.png", "xia")}
        ${personMark("自家", "seat-self.png", "self")}
        <div class="mj-wood"><div class="mj-felt"><div class="mj-result">
          <h2>${won ? award.label : "没胡成"}</h2>
          <div>${detail}${tail}</div>
          ${tiles.length ? `<div class="hand-scroll">${tiles.map(t => `<div class="tile">${tileSvg(t)}</div>`).join("")}</div>` : ""}
        </div></div></div>
        <div class="plaque-row">
          <span class="plaque">第 ${handNo}/4 副</span>
          <span class="plaque">累计 ${score} 分</span>
          ${done ? `<button class="plaque" id="again" type="button">再坐一回</button>` : `<button class="plaque" id="next" type="button">下一副</button>`}
          <button class="plaque" id="back" type="button">返回</button>
        </div>
      </div>
    </div>`;
    const leave = () => { location.href = location.pathname; };
    document.getElementById("back").onclick = leave;
    if (done) document.getElementById("again").onclick = startTable;
    else document.getElementById("next").onclick = () => { handNo++; deal(); };
  }
}
function gearPoint(deg, rad) {
  const a = deg * Math.PI / 180;
  return `${(50 + Math.sin(a) * rad).toFixed(1)},${(50 - Math.cos(a) * rad).toFixed(1)}`;
}
function gearSvg(phase) {
  const shift = phase ? 22.5 : 0;
  const teeth = [];
  for (let i = 0; i < 8; i++) {
    const c = i * 45 + shift;
    teeth.push(`<polygon points="${gearPoint(c - 15, 56)} ${gearPoint(c + 15, 56)} ${gearPoint(c + 9, 30)} ${gearPoint(c - 9, 30)}" fill="currentColor" stroke="#3a2612" stroke-width="0.9"/>`);
    teeth.push(`<polygon points="${gearPoint(c - 15, 56)} ${gearPoint(c - 2, 54)} ${gearPoint(c - 9, 30)}" fill="#fff4d2" opacity="0.34"/>`);
  }
  const bolts = [];
  for (let i = 0; i < 8; i++) bolts.push(`<circle cx="${gearPoint(i * 45 + 22, 23).split(",")[0]}" cy="${gearPoint(i * 45 + 22, 23).split(",")[1]}" r="1.7" fill="#3a2612"/>`);
  return `<svg class="gear-svg" viewBox="-18 -18 136 136" aria-hidden="true">
    ${teeth.join("")}
    <circle cx="50" cy="50" r="29" fill="currentColor" stroke="#3a2612" stroke-width="1.5"/>
    <ellipse cx="40" cy="38" rx="13" ry="10" fill="#fff6d4" opacity="0.32"/>
    <circle cx="50" cy="50" r="21" fill="none" stroke="#5c3c18" stroke-width="3.2"/>
    ${bolts.join("")}
    <circle cx="50" cy="50" r="8" fill="#140e0a" stroke="#f3e2bc" stroke-width="1.6"/>
    <rect x="38" y="-8" width="24" height="30" rx="3.5" fill="#d0121c" stroke="#4a090c" stroke-width="1.2"/>
    <polygon points="50,-2 41,12 59,12" fill="#fff8ee"/>
    <rect x="46.5" y="11" width="7" height="8" rx="1" fill="#fff8ee"/>
  </svg>`;
}
function affected(len, size, i) {
  const mates = [i];
  if (i >= size) mates.push(i - size);
  if (i < len - size) mates.push(i + size);
  if (i % size) mates.push(i - 1);
  if (i % size !== size - 1) mates.push(i + 1);
  return mates;
}
function meshDirs(len, size, i) {
  return affected(len, size, i).map(k => [k, k === i ? 1 : -1]);
}
function spin(turns, size, i) {
  meshDirs(turns.length, size, i).forEach(([k, dir]) => { turns[k] = (turns[k] + dir + 4) % 4; });
}
function runCells(board, size) {
  const mark = new Set();
  const faceAt = (i) => (board[i] == null ? null : (typeof board[i] === "number" ? board[i] : board[i].face));
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      const v = faceAt(r * size + c);
      if (v == null) { c++; continue; }
      let k = c + 1;
      while (k < size && faceAt(r * size + k) === v) k++;
      if (k - c >= 3) for (let i = c; i < k; i++) mark.add(r * size + i);
      c = Math.max(k, c + 1);
    }
  }
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      const v = faceAt(r * size + c);
      if (v == null) { r++; continue; }
      let k = r + 1;
      while (k < size && faceAt(k * size + c) === v) k++;
      if (k - r >= 3) for (let i = r; i < k; i++) mark.add(i * size + c);
      r = Math.max(k, r + 1);
    }
  }
  return mark;
}
function fallGears(board, size) {
  for (let c = 0; c < size; c++) {
    const vals = [];
    for (let r = 0; r < size; r++) if (board[r * size + c] != null) vals.push(board[r * size + c]);
    const pad = size - vals.length;
    for (let r = 0; r < size; r++) board[r * size + c] = r < pad ? null : vals[r - pad];
  }
}
function biasedFace(board, size, index) {
  const below = index + size;
  if (below < board.length && board[below] && Math.random() < 0.55) return board[below].face;
  if (index % size > 0 && board[index - 1] && Math.random() < 0.35) return board[index - 1].face;
  return Math.floor(Math.random() * 4);
}
function fillGears(board, size, reserve) {
  let left = reserve;
  for (let i = board.length - 1; i >= 0; i--) {
    if (board[i] != null) continue;
    if (left <= 0) break;
    const face = biasedFace(board, size, i);
    board[i] = { face, ang: face };
    left--;
  }
  return left;
}
function settleBoard(board, size, reserve) {
  let gained = 0;
  let left = reserve;
  for (let pass = 0; pass < 2; pass++) {
    const cells = runCells(board, size);
    if (!cells.size) break;
    gained += cells.size;
    cells.forEach(i => { board[i] = null; });
    fallGears(board, size);
    if (board.every(v => v == null)) return { gained, empty: true, reserve: left };
  }
  if (gained) left = fillGears(board, size, left);
  return { gained, empty: board.every(v => v == null), reserve: left };
}
function cloneBoard(board) {
  return board.map(g => (g ? { face: g.face, ang: g.ang } : null));
}
function rotateGears(board, size, i) {
  meshDirs(board.length, size, i).forEach(([k, dir]) => {
    const g = board[k];
    if (!g) return;
    g.face = (g.face + dir + 4) % 4;
    g.ang += dir;
  });
}
function tapWouldClear(board, size, i) {
  const copy = cloneBoard(board);
  rotateGears(copy, size, i);
  return runCells(copy, size).size > 0;
}
function hasClearTap(board, size) {
  for (let i = 0; i < board.length; i++) if (board[i] && tapWouldClear(board, size, i)) return true;
  return false;
}
function makeClearBoard(size) {
  for (let n = 0; n < 40; n++) {
    const board = Array(size * size).fill(0).map(() => {
      const face = Math.floor(Math.random() * 4);
      return { face, ang: face };
    });
    settleBoard(board, size, 999);
    if (board.every(Boolean) && runCells(board, size).size === 0 && hasClearTap(board, size)) return board;
  }
  const board = Array(size * size).fill(0).map(() => ({ face: 0, ang: 0 }));
  board[0] = { face: 1, ang: 1 };
  board[1] = { face: 1, ang: 1 };
  board[2] = { face: 0, ang: 0 };
  return board;
}
function startClear() {
  const root = document.querySelector("#app");
  root.classList.add("scene-gear");
  root.classList.remove("scene-ghost");
  let wave = 1;
  let total = 0;
  beginWave();
  function beginWave() {
    const size = wave <= 3 ? 5 : 6;
    let board = makeClearBoard(size);
    let reserve = size * size * 3;
    let waveScore = 0;
    let lock = false;
    render();
    function render(drop) {
      root.innerHTML = `<div class="play-wide">
        <div class="turn-hint">请把手机横过来</div>
        <div class="slim-bar"><button class="ghost" id="back" type="button">返回</button><b>消齿</b><span>第 ${wave}/5 波</span><span>消去 ${waveScore}</span><span>累计 ${total + waveScore}</span><span>待补 ${reserve}</span></div>
        <div class="gear-stage"><div class="grid mesh" id="grid"></div></div></div>`;
      document.getElementById("back").onclick = () => { location.href = location.pathname; };
      const g = document.getElementById("grid");
    g.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
      board.forEach((cell, i) => {
        const b = document.createElement("button");
        b.type = "button";
        if (!cell) {
          b.className = "gear";
          b.disabled = true;
          b.setAttribute("aria-label", "空");
        } else {
          b.className = "gear" + (cell.face === 0 ? " solved" : "") + (drop ? " drop" : "");
          b.setAttribute("aria-label", cell.face === 0 ? "红齿朝上" : "红齿未朝上");
          b.innerHTML = `<span class="gear-spin">${gearSvg((Math.floor(i / size) + (i % size)) % 2)}</span>`;
          b.querySelector(".gear-spin").style.transform = `rotate(${cell.ang * 90}deg)`;
          b.onclick = () => onTap(i);
        }
        g.appendChild(b);
      });
    }
    function paint() {
      const buttons = document.querySelectorAll("#grid .gear");
      board.forEach((cell, i) => {
        const b = buttons[i];
        if (!b || !cell) return;
        b.classList.toggle("solved", cell.face === 0);
        const spin = b.querySelector(".gear-spin");
        if (spin) spin.style.transform = `rotate(${cell.ang * 90}deg)`;
        b.setAttribute("aria-label", cell.face === 0 ? "红齿朝上" : "红齿未朝上");
      });
    }
    function onTap(i) {
      if (lock || !board[i]) return;
      lock = true;
      if (window.snd) window.snd.tap();
      rotateGears(board, size, i);
      paint();
      setTimeout(() => {
        const first = runCells(board, size);
        const buttons = document.querySelectorAll("#grid .gear");
        first.forEach(k => { if (buttons[k]) buttons[k].classList.add("clearing"); });
        setTimeout(() => {
          const settled = settleBoard(board, size, reserve);
          reserve = settled.reserve;
          waveScore += settled.gained;
          if (settled.gained && window.snd) window.snd.ok();
          if (settled.empty || !hasClearTap(board, size)) endWave(settled.empty);
          else { lock = false; render(true); }
        }, first.size ? 180 : 40);
      }, 280);
    }
    function endWave(cleared) {
      total += waveScore;
      const last = wave >= 5;
      const why = cleared ? "这一波清盘了。" : "没有能连成三个的转法了。";
      root.innerHTML = `<div class="play-wide"><div class="slim-bar"><button class="ghost" id="back" type="button">返回</button><b>第 ${wave}/5 波</b></div>
        <div class="gear-stage"><div class="mj-result"><h2>${why}</h2><div>本波消去 ${waveScore}。累计 ${total}。</div>
        <div class="slim-bar">${last ? `<button id="again" type="button">再消五波</button>` : `<button id="next" type="button">下一波</button>`}<button class="ghost" id="leave" type="button">返回</button></div></div></div></div>`;
      const leave = () => { location.href = location.pathname; };
      document.getElementById("back").onclick = leave;
      document.getElementById("leave").onclick = leave;
      if (last) document.getElementById("again").onclick = startClear;
      else document.getElementById("next").onclick = () => { wave++; beginWave(); };
    }
  }
}
function startGear() {
  const root = document.querySelector("#app");
  root.classList.add("scene-gear");
  root.classList.remove("scene-ghost");
  const levels = [];
  for (let n = 0; n < 8; n++) {
    const size = n < 4 ? 3 : n < 6 ? 4 : 5;
    const cells = size * size;
    const turns = Array(cells).fill(0);
    const spins = 2 + n;
    for (let s = 0; s < spins; s++) spin(turns, size, (n * 3 + s * 2) % cells);
    levels.push({ size, turns });
  }
  play(0);
  function play(n) {
    const spec = levels[n];
    const size = spec.size;
    const turns = spec.turns.slice();
    const display = turns.slice();
    let lock = false;
    root.innerHTML = `<div class="play-wide">
      <div class="turn-hint">请把手机横过来</div>
      <div class="slim-bar"><button class="ghost" id="back" type="button">返回</button><b>转齿 ${n + 1}/8</b><span>红齿朝上</span><span class="spacer"></span><button class="ghost" id="to-clear" type="button">消齿</button></div>
      <div class="gear-stage"><div class="grid mesh" id="grid"></div></div></div>`;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
    document.getElementById("to-clear").onclick = () => startClear();
    const g = document.getElementById("grid");
    g.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    const buttons = [];
    turns.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gear" + (t === 0 ? " solved" : "");
      b.setAttribute("aria-label", t === 0 ? "红齿朝上" : "红齿未朝上");
      b.innerHTML = `<span class="gear-spin">${gearSvg((Math.floor(i / size) + (i % size)) % 2)}</span>`;
      b.querySelector(".gear-spin").style.transform = `rotate(${display[i] * 90}deg)`;
      b.onclick = () => onTurn(i);
      g.appendChild(b);
      buttons.push(b);
    });
    function paint() {
      buttons.forEach((b, i) => {
        b.classList.toggle("solved", turns[i] === 0);
        b.querySelector(".gear-spin").style.transform = `rotate(${display[i] * 90}deg)`;
        b.setAttribute("aria-label", turns[i] === 0 ? "红齿朝上" : "红齿未朝上");
      });
    }
    function onTurn(i) {
      if (lock) return;
      if (window.snd) window.snd.tap();
      meshDirs(turns.length, size, i).forEach(([k, dir]) => {
        turns[k] = (turns[k] + dir + 4) % 4;
        display[k] += dir;
      });
      paint();
      if (turns.every(v => v === 0)) {
        lock = true;
        if (window.snd) window.snd.ok();
        setTimeout(() => {
          if (n === 7) {
            root.innerHTML = `<div class="play-wide"><div class="slim-bar"><b>八关都过了</b><span>红齿朝上</span></div><div class="gear-stage"><div class="mj-result"><h2>进入消齿</h2></div></div></div>`;
            setTimeout(() => startClear(), 700);
          } else play(n + 1);
        }, 320);
      }
    }
  }
}
