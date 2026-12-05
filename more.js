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
const TILE_FONT = '"PingFang SC","Noto Sans SC","WenQuanYi Micro Hei","Droid Sans Fallback",sans-serif';
function tileSvg(id) {
  const suit = Math.floor(id / 9);
  const n = id % 9;
  const rim = ["#a33b32", "#1d5f99", "#1c7a45"][suit];
  const face = suit === 0 ? wanFace(n) : suit === 1 ? tongFace(n) : tiaoFace(n);
  return `<svg class="mj-face" viewBox="0 0 80 112" aria-hidden="true">
    <rect x="2" y="2" width="76" height="108" rx="8" fill="#f6f0e2" stroke="#241c16" stroke-width="3"/>
    <rect x="7" y="7" width="66" height="98" rx="5" fill="#fbf6ec" stroke="${rim}" stroke-width="2"/>
    <rect x="7" y="7" width="66" height="8" rx="2" fill="${rim}" opacity="0.9"/>
    ${face}
  </svg>`;
}
function wanFace(n) {
  const num = "一二三四五六七八九"[n];
  return `<text x="40" y="62" text-anchor="middle" font-size="34" font-weight="700" fill="#1c1915" font-family='${TILE_FONT}'>${num}</text>
    <text x="40" y="90" text-anchor="middle" font-size="22" font-weight="700" fill="#b42318" font-family='${TILE_FONT}'>万</text>`;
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
function startTable() {
  const root = document.querySelector("#app");
  root.classList.add("scene-ghost");
  root.classList.remove("scene-gear");
  const wall = [];
  for (let i = 0; i < 27; i++) for (let k = 0; k < 4; k++) wall.push(i);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  let hand = wall.splice(0, 13).sort((a, b) => a - b);
  let drawn = wall.pop();
  const river = [];
  let busy = false;
  let fresh = true;
  function render() {
    const huOk = drawn != null && canHu(hand.concat([drawn]));
    root.innerHTML = `<div class="top"><button class="ghost" id="back" type="button">返回</button><h2>牌桌</h2><span>牌墙 ${wall.length}</span></div>
      <div class="panel">夜市收摊后只剩这一桌。点一张打进河里，再摸一张。<br>${huOk ? "四组加一对已经凑齐，可以胡。" : "四组刻子或顺子，再加一对，就可以胡。没有对手，不限时间。"}</div>
      <div class="felt">
        <div class="hand"><div class="hand-main" id="hand"></div><div class="hand-draw" id="draw"></div></div>
        <div class="river-label">打出</div>
        <div class="river" id="river"></div>
      </div>
      <div class="row"><button id="hu" type="button" ${huOk ? "" : "disabled"}>胡</button></div>`;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
    const handBox = document.getElementById("hand");
    hand.forEach((t, i) => handBox.appendChild(makeTileButton(t, () => discard("hand", i))));
    if (drawn != null) {
      const el = makeTileButton(drawn, () => discard("draw"), fresh ? "fresh" : "");
      document.getElementById("draw").appendChild(el);
    }
    fresh = false;
    const riverBox = document.getElementById("river");
    river.forEach((t, idx) => {
      const el = document.createElement("div");
      el.className = "river-tile" + (idx === river.length - 1 ? " land" : "");
      el.setAttribute("aria-label", tileName(t));
      el.innerHTML = tileSvg(t);
      riverBox.appendChild(el);
    });
    const hu = document.getElementById("hu");
    if (huOk) hu.onclick = () => {
      if (busy) return;
      if (window.snd) window.snd.ok();
      endTable(true);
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
      if (!wall.length) { endTable(false); return; }
      drawn = wall.pop();
      fresh = true;
      busy = false;
      render();
    }, 200);
  }
  function endTable(win) {
    root.innerHTML = `<div class="top"><h2>${win ? "胡了" : "牌墙空了"}</h2></div>
      <div class="panel">${win ? "四组刻子或顺子，再加一对，这一桌收了。" : "这局没胡成。牌墙已经摸完，可以再开一桌。"}</div>
      <div class="row"><button id="again" type="button">再来一局</button><button class="ghost" id="back" type="button">返回</button></div>`;
    document.getElementById("again").onclick = startTable;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
  }
  render();
}
function gearSvg() {
  const teeth = [];
  for (let i = 0; i < 8; i++) {
    const fill = i === 0 ? "#ff4b3a" : "currentColor";
    teeth.push(`<rect x="40" y="2" width="20" height="30" rx="3" fill="${fill}" stroke="#24180f" stroke-width="1.6" transform="rotate(${i * 45} 50 50)"/>`);
  }
  return `<svg class="gear-svg" viewBox="-10 -10 120 120" aria-hidden="true">
    ${teeth.join("")}
    <circle cx="50" cy="50" r="28" fill="currentColor" stroke="#24180f" stroke-width="2"/>
    <circle cx="50" cy="50" r="16" fill="none" stroke="#24180f" stroke-width="2" opacity="0.4"/>
    <circle cx="50" cy="50" r="8" fill="#16110c"/>
    <polygon points="50,24 42,40 58,40" fill="#7a1020" stroke="#fff4e0" stroke-width="1"/>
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
function spin(turns, size, i) {
  affected(turns.length, size, i).forEach(k => { turns[k] = (turns[k] + 1) % 4; });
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
    root.innerHTML = `<div class="top"><button class="ghost" id="back" type="button">返回</button><h2>转齿 ${n + 1}/8</h2></div>
      <div class="panel">点一颗齿轮，它和上下左右各转四分之一圈。红齿朝上即过关，这时整颗变成金色。格子 ${size}×${size}，步数不限。</div>
      <div class="gear-plate"><div class="grid" id="grid"></div></div>`;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
    const g = document.getElementById("grid");
    g.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    const buttons = [];
    turns.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gear" + (t === 0 ? " solved" : "");
      b.setAttribute("aria-label", t === 0 ? "红齿朝上" : "红齿未朝上");
      b.innerHTML = `<span class="gear-spin">${gearSvg()}</span>`;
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
      affected(turns.length, size, i).forEach(k => {
        turns[k] = (turns[k] + 1) % 4;
        display[k] += 1;
      });
      paint();
      if (turns.every(v => v === 0)) {
        lock = true;
        if (window.snd) window.snd.ok();
        setTimeout(() => {
          if (n === 7) {
            root.innerHTML = `<div class="top"><h2>八关都过了</h2></div><div class="panel">每颗齿轮的红齿都转到了朝上。</div><div class="row"><button id="again" type="button">从头再来</button><button class="ghost" id="back" type="button">返回</button></div>`;
            document.getElementById("again").onclick = startGear;
            document.getElementById("back").onclick = () => { location.href = location.pathname; };
          } else play(n + 1);
        }, 320);
      }
    }
  }
}
