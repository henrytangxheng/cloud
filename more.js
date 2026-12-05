function tileName(id) {
  const suit = ["万", "筒", "条"][Math.floor(id / 9)];
  return (id % 9 + 1) + suit;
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
function startTable() {
  const root = document.querySelector("#app");
  const wall = [];
  for (let i = 0; i < 27; i++) for (let k = 0; k < 4; k++) wall.push(i);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  let hand = wall.splice(0, 13).sort((a, b) => a - b);
  function draw() {
    root.innerHTML = `<div class="top"><button class="ghost" id="back">返回</button><h2>牌桌</h2><span>牌墙 ${wall.length}</span></div>
      <div class="panel">点一张打出。摸到第 14 张且能胡时，点「胡」。没有对手，不限时间。</div>
      <div class="cards" id="cards"></div>
      <div class="row"><button id="hu" disabled>胡</button></div>`;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
    const box = document.getElementById("cards");
    hand.forEach((t, i) => {
      const el = document.createElement("div");
      el.className = "card";
      el.innerHTML = `<div class="mark">${tileName(t)}</div>`;
      el.onclick = () => {
        if (window.snd) window.snd.tap();
        hand.splice(i, 1);
        if (!wall.length) { endTable(false); return; }
        hand.push(wall.pop());
        hand.sort((a, b) => a - b);
        draw();
      };
      box.appendChild(el);
    });
    const hu = document.getElementById("hu");
    if (canHu(hand)) { hu.disabled = false; hu.onclick = () => { if (window.snd) window.snd.ok(); endTable(true); }; }
  }
  function endTable(win) {
    root.innerHTML = `<div class="top"><h2>${win ? "胡了" : "牌墙空了"}</h2></div><div class="panel">${win ? "四组一对已经凑齐。" : "这局没胡成，可以再开一桌。"}</div><div class="row"><button id="again">再来一局</button><button class="ghost" id="back">返回</button></div>`;
    document.getElementById("again").onclick = startTable;
    document.getElementById("back").onclick = () => { location.href = location.pathname; };
  }
  if (wall.length) hand.push(wall.pop());
  hand.sort((a, b) => a - b);
  draw();
}
function startGear() {
  const levels = [];
  for (let n = 0; n < 8; n++) {
    const size = n < 4 ? 3 : n < 6 ? 4 : 5;
    const cells = size * size;
    const turns = Array(cells).fill(0);
    const spins = 2 + n;
    for (let s = 0; s < spins; s++) spin(turns, size, (n * 3 + s * 2) % cells);
    levels.push({ size, turns });
  }
  let level = 0;
  play(level);
  function play(n) {
    const spec = levels[n];
    const size = spec.size;
    const turns = spec.turns.slice();
    const root = document.querySelector("#app");
    function render() {
      root.innerHTML = `<div class="top"><button class="ghost" id="back">返回</button><h2>转齿 ${n + 1}/8</h2></div>
        <div class="panel">点一颗，它和上下左右转一格。金色朝上的齿是目标。格子 ${size}×${size}，步数不限。</div>
        <div class="grid" id="grid"></div>`;
      document.getElementById("back").onclick = () => { location.href = location.pathname; };
      const g = document.getElementById("grid");
      g.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
      turns.forEach((t, i) => {
        const b = document.createElement("button");
        b.className = "lamp" + (t === 0 ? " on" : "");
        b.textContent = "齿";
        b.style.transform = `rotate(${t * 90}deg)`;
        b.onclick = () => {
          if (window.snd) window.snd.tap();
          spin(turns, size, i);
          if (turns.every(v => v === 0)) {
            if (window.snd) window.snd.ok();
            if (n === 7) {
              root.innerHTML = `<div class="top"><h2>八关都过了</h2></div><div class="row"><button id="again">从头再来</button><button class="ghost" id="back">返回</button></div>`;
              document.getElementById("again").onclick = startGear;
              document.getElementById("back").onclick = () => { location.href = location.pathname; };
            } else play(n + 1);
            return;
          }
          render();
        };
        g.appendChild(b);
      });
    }
    render();
  }
}
function spin(turns, size, i) {
  const mates = [i];
  if (i >= size) mates.push(i - size);
  if (i < turns.length - size) mates.push(i + size);
  if (i % size) mates.push(i - 1);
  if (i % size !== size - 1) mates.push(i + 1);
  mates.forEach(k => { turns[k] = (turns[k] + 1) % 4; });
}
