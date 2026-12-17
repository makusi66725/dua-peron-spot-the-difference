// Dua Peron scene painter. One function draws both panels; the `side` argument
// (0 = Peron A, 1 = Peron B) flips only the active differences, so the twins
// can never drift apart anywhere else. Logical scene space is 560 x 420.

export const SCENE_W = 560;
export const SCENE_H = 420;

// Every difference that can ever appear, easy first. Levels take a prefix:
// dawn 7, dusk 9, night 11. x/y/r are the click target in scene space.
export const DIFFERENCES = [
  { key: "clock",    x: 280, y: 104, r: 36, label: "the tower clock tells a different time" },
  { key: "lamp",     x: 486, y: 152, r: 32, label: "one platform lamp is dark" },
  { key: "cat",      x: 104, y: 322, r: 32, label: "the station cat changed colour" },
  { key: "birds",    x: 132, y: 54,  r: 46, label: "extra birds on the wire" },
  { key: "signal",   x: 516, y: 202, r: 32, label: "the semaphore arm moved" },
  { key: "luggage",  x: 202, y: 334, r: 36, label: "a suitcase vanished from the trolley" },
  { key: "peak",     x: 438, y: 128, r: 42, label: "an extra mountain peak" },
  { key: "window",   x: 392, y: 246, r: 30, label: "one train window is open" },
  { key: "hat",      x: 164, y: 268, r: 30, label: "the waiting passenger lost a hat" },
  { key: "finial",   x: 280, y: 40,  r: 28, label: "the tower finial is missing" },
  { key: "puddle",   x: 356, y: 364, r: 40, label: "the puddle lost its lamp reflection" },
];

export const LEVELS = [
  { id: "dawn",  name: "Peron Pagi",   sub: "Dawn departure", diffs: 7,
    sky: ["#2b1a5e", "#b84a6e", "#f4845f"], glow: "#ffd580", hill: "#4a2060",
    wall: "#e8d5b0", roof: "#8c3b2e", train: "#2e4a7c", trim: "#f0c040",
    ground: "#9a7f63", night: 0 },
  { id: "dusk",  name: "Kereta Senja", sub: "Dusk express",   diffs: 9,
    sky: ["#1a0520", "#7c2440", "#e07030"], glow: "#ff9a3c", hill: "#2d1040",
    wall: "#d9a877", roof: "#5c2418", train: "#7c2e2e", trim: "#ffcf5e",
    ground: "#7d5f49", night: 0.45 },
  { id: "night", name: "Stasiun Malam", sub: "Midnight local", diffs: 11,
    sky: ["#05030f", "#0d1b4b", "#274b7a"], glow: "#cfe4ff", hill: "#0a1230",
    wall: "#8d84a8", roof: "#241a3e", train: "#27355e", trim: "#ffe066",
    ground: "#4c4460", night: 1 },
];

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function circ(c, x, y, r, fill) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function line(c, x1, y1, x2, y2, stroke, w) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = "round"; c.stroke();
}
// Deterministic pseudo-random from a seed, so both panels share every star.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function paintSky(c, lv, side, active) {
  const g = c.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, lv.sky[0]); g.addColorStop(0.62, lv.sky[1]); g.addColorStop(1, lv.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, SCENE_W, SCENE_H);
  const rand = rng(1234);
  if (lv.night > 0) { // stars fade in with the dark
    for (let i = 0; i < 90; i++) {
      const x = rand() * SCENE_W, y = rand() * 190, r = rand() * 1.7 + 0.5;
      c.globalAlpha = lv.night * (0.35 + rand() * 0.65);
      circ(c, x, y, r, "#ffffff");
    }
    c.globalAlpha = 1;
  }
  // Sun low at dawn/dusk, moon at night, always top right.
  const halo = c.createRadialGradient(472, 66, 6, 472, 66, 86);
  halo.addColorStop(0, lv.glow); halo.addColorStop(1, "rgba(255,255,255,0)");
  c.globalAlpha = 0.55; c.fillStyle = halo; c.fillRect(380, 0, 180, 160); c.globalAlpha = 1;
  circ(c, 472, 66, lv.night === 1 ? 24 : 30, lv.night === 1 ? "#f4f0dc" : "#ffe9a8");
  if (lv.night === 1) { circ(c, 462, 58, 5, "#d8d2ba"); circ(c, 482, 76, 4, "#d8d2ba"); circ(c, 478, 54, 3, "#d8d2ba"); }
  // Clouds: three soft banks, same on both panels.
  c.fillStyle = lv.night === 1 ? "rgba(70,84,140,.55)" : "rgba(255,214,190,.75)";
  for (const [x, y, s] of [[86, 84, 1], [330, 52, 0.8], [470, 118, 0.65]]) {
    for (const [dx, dy, r] of [[0, 0, 26], [30, 6, 20], [-30, 7, 19], [8, -11, 18]])
      circ(c, x + dx * s, y + dy * s, r * s);
    c.fill();
  }
  // Mountains. The extra peak (difference 7) rises behind the train on side B.
  c.fillStyle = lv.hill;
  c.beginPath();
  c.moveTo(0, 252); c.lineTo(70, 168); c.lineTo(128, 224); c.lineTo(196, 150);
  c.lineTo(258, 226); c.lineTo(330, 172); c.lineTo(392, 232);
  if (side === 1 && active.has("peak")) { c.lineTo(438, 128); c.lineTo(478, 208); }
  else { c.lineTo(446, 196); }
  c.lineTo(512, 238); c.lineTo(560, 206); c.lineTo(560, 300); c.lineTo(0, 300);
  c.closePath(); c.fill();
  c.fillStyle = "rgba(255,255,255,.85)"; // snow caps
  for (const [x, y] of [[70, 168], [196, 150]]) {
    c.beginPath(); c.moveTo(x - 13, y + 17); c.lineTo(x, y); c.lineTo(x + 13, y + 17);
    c.lineTo(x + 5, y + 11); c.lineTo(x, y + 17); c.lineTo(x - 6, y + 11); c.closePath(); c.fill();
  }
  if (side === 1 && active.has("peak")) {
    c.beginPath(); c.moveTo(425, 146); c.lineTo(438, 128); c.lineTo(451, 146);
    c.lineTo(443, 140); c.lineTo(438, 147); c.lineTo(432, 140); c.closePath(); c.fill();
  }
  // Telegraph wire with birds (difference 4: three birds, or five).
  line(c, 0, 34, 250, 58, "rgba(20,12,40,.8)", 2);
  line(c, 0, 46, 250, 70, "rgba(20,12,40,.55)", 1.6);
  const birds = side === 1 && active.has("birds") ? [86, 116, 146, 176, 204] : [96, 140, 186];
  for (const bx of birds) {
    const by = 34 + (bx / 250) * 24;
    circ(c, bx, by - 7, 8, "#1c1430"); circ(c, bx + 2, by - 4, 4.6, "#e8d5b0");                       // body
    circ(c, bx + 8, by - 13, 5, "#1c1430");                  // head
    c.beginPath(); c.moveTo(bx - 3, by - 8); c.lineTo(bx - 14, by - 1); c.lineTo(bx - 2, by - 2);
    c.closePath(); c.fillStyle = "#1c1430"; c.fill();        // tail
    line(c, bx + 12, by - 13, bx + 19, by - 11, "#f0a03c", 2.4); // beak
  }
}

function paintStation(c, lv, side, active) {
  // Main hall wall with brick courses.
  c.fillStyle = lv.wall; c.fillRect(34, 196, 300, 132);
  c.strokeStyle = "rgba(90,50,20,.18)"; c.lineWidth = 1;
  for (let y = 210; y < 328; y += 14) line(c, 34, y, 334, y, "rgba(90,50,20,.15)", 1);
  // Roof with tile rows and a scalloped canopy edge.
  c.fillStyle = lv.roof;
  c.beginPath(); c.moveTo(18, 200); c.lineTo(184, 138); c.lineTo(350, 200); c.closePath(); c.fill();
  c.strokeStyle = "rgba(0,0,0,.28)";
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    line(c, 18 + 166 * t, 200 - 62 * t, 350 - 166 * t, 200 - 62 * t, "rgba(0,0,0,.25)", 2);
  }
  c.fillStyle = lv.trim;
  for (let x = 30; x < 340; x += 22) { c.beginPath(); c.arc(x, 202, 11, 0, Math.PI); c.fill(); }
  // Clock tower rising through the roof.
  c.fillStyle = lv.wall; c.fillRect(246, 78, 68, 250);
  c.strokeStyle = "rgba(90,50,20,.35)"; c.lineWidth = 2; c.strokeRect(246, 78, 68, 250);
  c.fillStyle = lv.roof;
  c.beginPath(); c.moveTo(236, 82); c.lineTo(280, 34); c.lineTo(324, 82); c.closePath(); c.fill();
  if (!(side === 1 && active.has("finial"))) { // difference 10
    line(c, 280, 36, 280, 16, lv.trim, 3);
    circ(c, 280, 13, 6, lv.trim);
    c.beginPath(); c.moveTo(280, 8); c.lineTo(302, 14); c.lineTo(280, 21);
    c.closePath(); c.fillStyle = "#c0392b"; c.fill();
  }
  // Clock face; hands differ (difference 1).
  circ(c, 280, 104, 27, "#fff8e6");
  c.lineWidth = 4; c.strokeStyle = "#5c3d1e";
  c.beginPath(); c.arc(280, 104, 27, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(c, 280 + Math.sin(a) * 21, 104 - Math.cos(a) * 21,
         280 + Math.sin(a) * 25, 104 - Math.cos(a) * 25, "#5c3d1e", i % 3 ? 1.6 : 3);
  }
  const mins = side === 1 && active.has("clock") ? 35 : 5;
  const ha = ((6 + mins / 60) / 12) * Math.PI * 2, ma = (mins / 60) * Math.PI * 2;
  line(c, 280, 104, 280 + Math.sin(ha) * 14, 104 - Math.cos(ha) * 14, "#33210a", 4.5);
  line(c, 280, 104, 280 + Math.sin(ma) * 20, 104 - Math.cos(ma) * 20, "#c0392b", 3);
  circ(c, 280, 104, 3.4, "#33210a");
  c.fillStyle = lv.night > 0.4 ? "#ffd75e" : "#bfe0ea";
  rr(c, 266, 158, 28, 44, 13); c.fill();
  c.strokeStyle = "#5c3d1e"; c.lineWidth = 3; rr(c, 266, 158, 28, 44, 13); c.stroke();
  line(c, 280, 160, 280, 200, "#5c3d1e", 2);
  // Arched windows, lit warmer as night falls; flower boxes under two.
  for (const wx of [62, 118, 196]) {
    c.fillStyle = lv.night > 0.4 ? "#ffd75e" : "#bfe0ea";
    c.beginPath(); c.moveTo(wx, 292); c.lineTo(wx, 244);
    c.arc(wx + 17, 244, 17, Math.PI, 0); c.lineTo(wx + 34, 292); c.closePath(); c.fill();
    c.strokeStyle = "#5c3d1e"; c.lineWidth = 3; c.stroke();
    line(c, wx + 17, 228, wx + 17, 292, "#5c3d1e", 2);
    line(c, wx, 262, wx + 34, 262, "#5c3d1e", 2);
  }
  for (const wx of [62, 196]) {
    c.fillStyle = "#7c4a21"; c.fillRect(wx - 3, 292, 40, 10);
    for (let i = 0; i < 5; i++) circ(c, wx + 3 + i * 8, 290, 4.4, ["#e74c6e", "#f0c040", "#e74c6e", "#ff8c42", "#e74c6e"][i]);
  }
  // Door, poster board and the station sign.
  c.fillStyle = "#4a2c14"; rr(c, 262, 258, 36, 70, 16); c.fill();
  circ(c, 290, 296, 3, lv.trim);
  c.fillStyle = "#fdf3d8"; c.fillRect(150, 240, 34, 46);
  c.strokeStyle = "#7c2e2e"; c.lineWidth = 2.4; c.strokeRect(150, 240, 34, 46);
  c.fillStyle = "#c0392b"; c.font = "800 10px sans-serif"; c.textAlign = "center";
  c.fillText("KA", 167, 254); c.fillText("PAGI", 167, 266);
  c.fillStyle = "#2e4a7c"; c.fillRect(154, 272, 26, 9);
  c.fillStyle = "#33210a"; rr(c, 38, 206, 196, 26, 6); c.fill();
  c.fillStyle = "#ffd75e"; c.font = "800 15px sans-serif";
  c.fillText("STASIUN DUA PERON", 136, 224);
  // Bunting strung under the canopy, both panels alike.
  const flagCols = ["#e74c6e", "#f0c040", "#3fa7a0", "#ff8c42", "#7c5cbf"];
  for (let i = 0; i < 14; i++) {
    const x = 40 + i * 22, y = 214 + Math.sin(i / 13 * Math.PI) * 9;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y + 1); c.lineTo(x + 8, y + 15);
    c.closePath(); c.fillStyle = flagCols[i % 5]; c.fill();
  }
}

function paintTrain(c, lv, side, active) {
  // Carriage body on the right, nose toward the signal.
  const grad = c.createLinearGradient(0, 222, 0, 332);
  grad.addColorStop(0, lv.train); grad.addColorStop(1, "#141c33");
  c.fillStyle = grad; rr(c, 318, 214, 196, 104, 14); c.fill();
  c.fillStyle = lv.trim; c.fillRect(318, 288, 196, 9);
  c.fillStyle = "rgba(255,255,255,.92)"; c.font = "800 15px sans-serif"; c.textAlign = "left";
  c.fillText("KA SENJA 07", 330, 284);
  circ(c, 492, 280, 13, "#fdf3d8"); // headlamp
  c.lineWidth = 3; c.strokeStyle = "#33210a";
  c.beginPath(); c.arc(492, 280, 13, 0, Math.PI * 2); c.stroke();
  if (lv.night > 0) {
    const beam = c.createLinearGradient(505, 288, 560, 288);
    beam.addColorStop(0, "rgba(255,240,180,.65)"); beam.addColorStop(1, "rgba(255,240,180,0)");
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(504, 278); c.lineTo(560, 262); c.lineTo(560, 318); c.lineTo(504, 298);
    c.closePath(); c.fill();
  }
  // Windows with passengers; one is open on side B (difference 8).
  for (let i = 0; i < 4; i++) {
    const wx = 334 + i * 46;
    const open = side === 1 && active.has("window") && i === 1;
    c.fillStyle = open ? "#10182c" : (lv.night > 0.4 ? "#ffd75e" : "#cfeaf2");
    rr(c, wx, 228, 36, 38, 7); c.fill();
    c.strokeStyle = "#10182c"; c.lineWidth = 3; rr(c, wx, 228, 36, 38, 7); c.stroke();
    if (open) { c.fillStyle = "#8fb6c4"; rr(c, wx + 2, 228, 32, 12, 5); c.fill(); }
    else if (i !== 2) { // a traveller silhouette
      circ(c, wx + 18, 248, 8, "#5c4030");
      c.fillStyle = ["#c0392b", "#3fa7a0", "#7c5cbf"][i % 3];
      c.beginPath(); c.arc(wx + 18, 274, 11, Math.PI, 0); c.fill();
    } else { c.fillStyle = "#e74c6e"; c.fillRect(wx + 4, 228, 9, 38); c.fillRect(wx + 23, 228, 9, 38); }
  }
  // Wheels and rods.
  for (const wx of [352, 404, 468]) {
    circ(c, wx, 326, 16, "#1c1430"); circ(c, wx, 326, 7, "#8d94a8");
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 4;
      line(c, wx - Math.cos(a) * 14, 326 - Math.sin(a) * 14,
           wx + Math.cos(a) * 14, 326 + Math.sin(a) * 14, "#8d94a8", 2.4);
    }
  }
  line(c, 352, 326, 468, 326, "#c8cede", 4);
  // Semaphore signal (difference 5: arm up = go, arm down = stop).
  line(c, 538, 332, 538, 176, "#e8e2d2", 6);
  line(c, 538, 332, 538, 176, "#c0392b", 6);
  c.setLineDash([12, 12]); line(c, 538, 332, 538, 182, "#fdf3d8", 6); c.setLineDash([]);
  circ(c, 538, 196, 7, "#33210a");
  const up = !(side === 1 && active.has("signal"));
  c.save(); c.translate(538, 196); c.rotate(up ? 0.72 : -0.62);
  c.fillStyle = "#c0392b"; rr(c, -44, -8, 48, 16, 7); c.fill();
  c.fillStyle = "#fdf3d8"; c.fillRect(-34, -8, 9, 16);
  c.restore();
  circ(c, 538, 222, 6, up ? "#2ecc71" : "#e74c3c");
  c.lineWidth = 2; c.strokeStyle = "#33210a";
  c.beginPath(); c.arc(538, 222, 6, 0, Math.PI * 2); c.stroke();
}

function lamp(c, lv, x, lit) {
  line(c, x, 344, x, 176, "#241a3e", 6);
  line(c, x, 176, x + (x < 280 ? 22 : -22), 162, "#241a3e", 5);
  const hx = x + (x < 280 ? 26 : -26);
  if (lit) {
    const halo = c.createRadialGradient(hx, 160, 4, hx, 160, 58);
    halo.addColorStop(0, "rgba(255,224,130,.95)"); halo.addColorStop(1, "rgba(255,224,130,0)");
    c.fillStyle = halo; c.fillRect(hx - 58, 102, 116, 116);
  }
  circ(c, hx, 160, 11, lit ? "#ffe9a8" : "#5a5470");
  c.lineWidth = 3; c.strokeStyle = "#241a3e";
  c.beginPath(); c.arc(hx, 160, 11, 0, Math.PI * 2); c.stroke();
  c.fillStyle = "#241a3e";
  c.beginPath(); c.moveTo(hx - 14, 152); c.lineTo(hx, 140); c.lineTo(hx + 14, 152); c.closePath(); c.fill();
  return hx;
}

function paintPlatform(c, lv, side, active) {
  // Platform slab, painted edge, tile seams.
  c.fillStyle = lv.ground; c.fillRect(0, 328, SCENE_W, 52);
  c.fillStyle = lv.trim; c.fillRect(0, 328, SCENE_W, 6);
  c.strokeStyle = "rgba(0,0,0,.22)"; c.lineWidth = 1.6;
  for (let x = 26; x < SCENE_W; x += 44) line(c, x, 334, x - 8, 380, "rgba(0,0,0,.18)", 1.6);
  // Tracks in the foreground.
  c.fillStyle = "#241a30"; c.fillRect(0, 380, SCENE_W, 40);
  c.fillStyle = "#4a3520";
  for (let x = 6; x < SCENE_W; x += 34) c.fillRect(x, 388, 20, 26);
  line(c, 0, 390, SCENE_W, 390, "#c8cede", 4);
  line(c, 0, 410, SCENE_W, 410, "#9aa2b5", 4);
  // Puddle on the platform; its lamp reflection is difference 11.
  c.fillStyle = lv.night === 1 ? "#2c4a7a" : "#7fb2c9";
  c.beginPath(); c.ellipse(356, 364, 52, 10, 0, 0, Math.PI * 2); c.fill();
  if (!(side === 1 && active.has("puddle"))) {
    c.globalAlpha = 0.85; c.fillStyle = "#ffe9a8";
    c.beginPath(); c.ellipse(372, 363, 15, 4.4, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(340, 366, 9, 3, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
  }
  // Bench with the station cat asleep on it (difference 3: orange or grey).
  c.fillStyle = "#6e4520";
  c.fillRect(58, 330, 96, 8); c.fillRect(58, 306, 96, 7); c.fillRect(58, 318, 96, 6);
  c.fillRect(64, 338, 8, 20); c.fillRect(140, 338, 8, 20);
  const fur = side === 1 && active.has("cat") ? "#8d94a8" : "#e07b2a";
  const furDark = side === 1 && active.has("cat") ? "#5f6678" : "#b85a14";
  c.fillStyle = fur;
  c.beginPath(); c.ellipse(96, 322, 26, 13, 0, 0, Math.PI * 2); c.fill();   // curled body
  circ(c, 119, 313, 11, fur);                                                 // head
  for (const ex of [112, 125]) {                                              // ears
    c.beginPath(); c.moveTo(ex - 5, 307); c.lineTo(ex, 296); c.lineTo(ex + 6, 307);
    c.closePath(); c.fillStyle = fur; c.fill();
  }
  c.strokeStyle = furDark; c.lineWidth = 3;
  for (let i = 0; i < 3; i++) {                                               // stripes
    c.beginPath(); c.arc(84 + i * 11, 320, 8, -0.7, 0.9); c.stroke();
  }
  c.beginPath(); c.arc(73, 326, 12, 0.4, 2.4); c.lineWidth = 5; c.stroke();   // tail curl
  line(c, 115, 314, 121, 314, "#33210a", 2);                                   // closed eye
  c.fillStyle = "#33210a"; c.font = "700 11px sans-serif"; c.textAlign = "left";
  c.fillText("z z", 132, 300);
  // Waiting passenger with a book; the hat is difference 9.
  const px = 164;
  c.fillStyle = "#3fa7a0"; rr(c, px - 13, 282, 26, 44, 9); c.fill();          // coat
  circ(c, px, 268, 12, "#c98a5e");                                            // head
  c.fillStyle = "#2c1c10"; c.beginPath(); c.arc(px, 264, 12, Math.PI, 0); c.fill(); // hair
  if (!(side === 1 && active.has("hat"))) {
    c.fillStyle = "#f0c040";
    c.beginPath(); c.ellipse(px, 258, 21, 6, 0, 0, Math.PI * 2); c.fill();    // brim
    c.beginPath(); c.arc(px, 258, 12, Math.PI, 0); c.fill();                  // crown
    c.fillStyle = "#c0392b"; c.fillRect(px - 12, 254, 24, 5);
  }
  c.fillStyle = "#fdf3d8"; c.fillRect(px - 4, 296, 26, 18);                   // book
  c.strokeStyle = "#7c2e2e"; c.lineWidth = 2; c.strokeRect(px - 4, 296, 26, 18);
  line(c, px + 9, 296, px + 9, 314, "#7c2e2e", 1.6);
  c.fillStyle = "#33210a"; c.fillRect(px - 11, 326, 9, 24); c.fillRect(px + 3, 326, 9, 24);
  // Luggage trolley (difference 6: three suitcases, or two).
  line(c, 178, 356, 232, 356, "#5a5470", 5);
  circ(c, 188, 364, 8, "#241a3e"); circ(c, 224, 364, 8, "#241a3e");
  line(c, 232, 356, 246, 330, "#5a5470", 4);
  const bags = [
    [182, 322, 42, 32, "#7c2e2e"], [188, 296, 34, 26, "#2e4a7c"], [196, 274, 26, 22, "#3fa7a0"],
  ];
  const shown = side === 1 && active.has("luggage") ? bags.slice(0, 2) : bags;
  for (const [x, y, w, h, col] of shown) {
    c.fillStyle = col; rr(c, x, y, w, h, 5); c.fill();
    c.strokeStyle = "rgba(0,0,0,.4)"; c.lineWidth = 2; rr(c, x, y, w, h, 5); c.stroke();
    line(c, x + w / 3, y, x + w / 3, y + h, "rgba(255,255,255,.5)", 3);
    line(c, x + 2 * w / 3, y, x + 2 * w / 3, y + h, "rgba(255,255,255,.5)", 3);
  }
  // Potted plants flanking the door.
  for (const x of [252, 306]) {
    c.fillStyle = "#b85a14";
    c.beginPath(); c.moveTo(x - 10, 328); c.lineTo(x + 10, 328); c.lineTo(x + 7, 348); c.lineTo(x - 7, 348);
    c.closePath(); c.fill();
    c.fillStyle = "#2e7d4f";
    for (const [dx, dy, r] of [[0, -14, 11], [-10, -6, 8], [10, -6, 8]]) circ(c, x + dx, 328 + dy, r);
    c.fill();
  }
  // Trees at both ends.
  for (const x of [22, 540]) {
    c.fillStyle = "#4a3520"; c.fillRect(x - 4, 286, 8, 52);
    c.fillStyle = lv.night === 1 ? "#1d3a2e" : "#2e7d4f";
    for (const [dx, dy, r] of [[0, -34, 26], [-18, -16, 19], [18, -16, 19], [0, -8, 21]])
      circ(c, x + dx, 292 + dy, r);
    c.fill();
  }
  // Lamps last so their halos wash over the scene. Right lamp is difference 2.
  lamp(c, lv, 44, true);
  lamp(c, lv, 512, !(side === 1 && active.has("lamp")));
  // Gentle night vignette.
  if (lv.night > 0) {
    const v = c.createRadialGradient(280, 210, 190, 280, 210, 420);
    v.addColorStop(0, "rgba(0,0,20,0)"); v.addColorStop(1, `rgba(0,0,24,${0.42 * lv.night})`);
    c.fillStyle = v; c.fillRect(0, 0, SCENE_W, SCENE_H);
  }
}

// Draw one panel. `active` is the Set of difference keys in play this level.
export function drawScene(c, level, side, active) {
  paintSky(c, level, side, active);
  paintStation(c, level, side, active);
  paintTrain(c, level, side, active);
  paintPlatform(c, level, side, active);
}
