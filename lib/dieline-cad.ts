// Parametric Packaging CAD Engine — Single Source of Truth for SVG (1:1 mm), DXF R12 (ArtiosCAD ACI), and CFF2 (.cf2)
// Pure client-side geometry — zero external dependencies, 100% browser RAM.

export type BoxStyle = "rte" | "ste" | "autolock" | "mailer" | "sleeve" | "rsc" | "pouch";
export type LineKind = "cut" | "crease" | "bleed" | "safe";

export interface CadSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: LineKind;
}

export interface PanelLabel {
  x: number;
  y: number;
  text: string;
}

export interface PreflightWarning {
  level: "warn" | "info";
  title: string;
  detail: string;
}

export interface DielineStyleMeta {
  id: BoxStyle;
  label: string;
  shortLabel: string;
  code: string;
  summary: string;
}

export const DIELINE_STYLES: DielineStyleMeta[] = [
  { id: "rte", label: "Reverse Tuck End (RTE)", shortLabel: "RTE Box", code: "ECMA A20.20.03.01", summary: "Opposing top/bottom tuck flaps for tight sheet nesting." },
  { id: "ste", label: "Straight Tuck End (STE)", shortLabel: "STE Box", code: "ECMA A20.20.01.01", summary: "Same-side tuck flaps with clean uninterrupted front display." },
  { id: "autolock", label: "Auto-Lock Crash Bottom", shortLabel: "Auto-Lock", code: "ECMA A60", summary: "Pre-glued interlocking base rated for heavy bottles & jars." },
  { id: "mailer", label: "Roll-End Front-Tuck Mailer", shortLabel: "FEFCO 0427", code: "FEFCO 0427", summary: "Self-locking corrugated e-commerce mailer, no tape required." },
  { id: "sleeve", label: "Tuck-Top Carton Sleeve", shortLabel: "Sleeve", code: "ECMA A01.55.00.01", summary: "Open-ended belly band / slipcase for trays & rigid boxes." },
  { id: "rsc", label: "Regular Slotted Shipping Box", shortLabel: "FEFCO 0201", code: "FEFCO 0201", summary: "Standard corrugated master shipping carton with meeting flaps." },
  { id: "pouch", label: "Stand-Up Gusset Pouch", shortLabel: "Doypack", code: "Flexible Pouch", summary: "Heat-sealed flexible barrier pouch with bottom gusset & zipper." },
];

export interface DielineInput {
  style: BoxStyle;
  L: number;
  W: number;
  H: number;
  caliper: number;
  bleed: number;
  showBleed: boolean;
  showSafeZone: boolean;
  showDimensions: boolean;
  showLabels: boolean;
  showGrain: boolean;
  bgColor: string;
  cutColor: string;
  creaseColor: string;
  bleedColor: string;
  safeColor: string;
  textColor: string;
}

export interface DielineOutput {
  svg: string;
  segments: CadSegment[];
  blankWidthMm: number;
  blankHeightMm: number;
  canvasWidthMm: number;
  canvasHeightMm: number;
  outerL: number;
  outerW: number;
  outerH: number;
  creasingChannelMm: number;
  creasingDepthMm: number;
  blankAreaM2: number;
  b1Ups: number;
  sra3Ups: number;
  warnings: PreflightWarning[];
}

export const safeHex = (v: string, fb: string): string =>
  /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : fb;

export const escapeXml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fmt = (n: number): string => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
};

function addPoly(
  segs: CadSegment[],
  pts: Array<[number, number]>,
  kind: LineKind,
  closed = false
) {
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({ x1: pts[i][0], y1: pts[i][1], x2: pts[i + 1][0], y2: pts[i + 1][1], kind });
  }
  if (closed && pts.length > 2) {
    const last = pts[pts.length - 1];
    const first = pts[0];
    segs.push({ x1: last[0], y1: last[1], x2: first[0], y2: first[1], kind });
  }
}

function addRect(
  segs: CadSegment[],
  x: number,
  y: number,
  w: number,
  h: number,
  kind: LineKind
) {
  if (w <= 0 || h <= 0) return;
  addPoly(
    segs,
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    kind,
    true
  );
}

function addRoundedTuck(
  segs: CadSegment[],
  x: number,
  yBase: number,
  w: number,
  depth: number,
  lip: number,
  dir: -1 | 1
) {
  const inset = 1.5;
  const r = Math.min(6, lip * 0.4, (w - inset * 2) * 0.25);
  const yMid = yBase + dir * depth;
  const yTip = yBase + dir * (depth + lip);
  const yCorner = yTip - dir * r;

  // Approximate rounded corners with 4-segment chamfered arcs so SVG, DXF R12, and CF2 stay 100% identical
  const pts: Array<[number, number]> = [
    [x, yBase],
    [x, yMid],
    [x + inset, yMid],
    [x + inset, yCorner],
    [x + inset + r * 0.29, yCorner + dir * r * 0.71],
    [x + inset + r, yTip],
    [x + w - inset - r, yTip],
    [x + w - inset - r * 0.29, yCorner + dir * r * 0.71],
    [x + w - inset, yCorner],
    [x + w - inset, yMid],
    [x + w, yMid],
    [x + w, yBase],
  ];
  addPoly(segs, pts, "cut", false);
  segs.push({ x1: x, y1: yBase, x2: x + w, y2: yBase, kind: "crease" });
  segs.push({ x1: x + inset, y1: yMid, x2: x + w - inset, y2: yMid, kind: "crease" });
}

function calcSheetUps(blankW: number, blankH: number, sheetW: number, sheetH: number): number {
  const usableW = Math.max(0, sheetW - 24); // 12 mm gripper + side margins
  const usableH = Math.max(0, sheetH - 24);
  const gap = 6; // 6 mm stripping/knife clearance
  const normal =
    Math.floor((usableW + gap) / (blankW + gap)) *
    Math.floor((usableH + gap) / (blankH + gap));
  const rotated =
    Math.floor((usableW + gap) / (blankH + gap)) *
    Math.floor((usableH + gap) / (blankW + gap));
  return Math.max(0, normal, rotated);
}

export function buildDieline(input: DielineInput): DielineOutput {
  const L = Math.max(20, Math.min(600, Number.isFinite(input.L) ? input.L : 60));
  const W = Math.max(15, Math.min(400, Number.isFinite(input.W) ? input.W : 45));
  const H = Math.max(20, Math.min(600, Number.isFinite(input.H) ? input.H : 125));
  const cal = Math.max(0.1, Math.min(6, Number.isFinite(input.caliper) ? input.caliper : 0.4));
  const bleed = Math.max(0, Math.min(15, Number.isFinite(input.bleed) ? input.bleed : 3));

  const bg = safeHex(input.bgColor, "#FFFFFF");
  const cutCol = safeHex(input.cutColor, "#E11D48");
  const creaseCol = safeHex(input.creaseColor, "#0284C7");
  const bleedCol = safeHex(input.bleedColor, "#7C3AED");
  const safeCol = safeHex(input.safeColor, "#10B981");
  const txtCol = safeHex(input.textColor, "#1E293B");

  const segs: CadSegment[] = [];
  const labels: PanelLabel[] = [];
  const warnings: PreflightWarning[] = [];

  let blankW = 0;
  let blankH = 0;

  // Caliper-compensated allowances (Bobst / TT Packing / ECMA rules)
  const glueW = Math.max(15, Math.min(28, Math.round((cal >= 1.2 ? 22 : 15) + cal * 1.8)));
  const tuckLip = Math.max(12, Math.min(25, Math.round(W * 0.28 + cal * 2)));
  const dustH = Math.max(12, Math.round(W * 0.52));
  const safeInset = 3;

  if (input.style === "rte" || input.style === "ste" || input.style === "autolock") {
    const x0 = glueW;
    const x1 = x0 + L;
    const x2 = x1 + W;
    const x3 = x2 + L;
    const x4 = x3 + W;
    blankW = x4;

    const topFlapH = W + tuckLip;
    const botFlapH = input.style === "autolock" ? Math.round(W * 0.75) : W + tuckLip;
    const yTop = topFlapH;
    const yBot = yTop + H;
    blankH = yBot + botFlapH;

    // Beveled glue tab
    const bevel = Math.min(8, H * 0.1);
    addPoly(segs, [[x0, yTop], [0, yTop + bevel], [0, yBot - bevel], [x0, yBot]], "cut");
    segs.push({ x1: x0, y1: yTop, x2: x0, y2: yBot, kind: "crease" });

    // Vertical body creases & right outer cut
    segs.push({ x1: x1, y1: yTop, x2: x1, y2: yBot, kind: "crease" });
    segs.push({ x1: x2, y1: yTop, x2: x2, y2: yBot, kind: "crease" });
    segs.push({ x1: x3, y1: yTop, x2: x3, y2: yBot, kind: "crease" });
    segs.push({ x1: x4, y1: yTop, x2: x4, y2: yBot, kind: "cut" });

    // Top tuck flap
    const topTuckX = input.style === "rte" ? x0 : x2;
    const topOtherX = input.style === "rte" ? x2 : x0;
    addRoundedTuck(segs, topTuckX, yTop, L, W, tuckLip, -1);
    segs.push({ x1: topOtherX, y1: yTop, x2: topOtherX + L, y2: yTop, kind: "cut" });

    // Top dust flaps
    for (const dx of [x1, x3]) {
      const shoulder = Math.min(4, W * 0.12);
      addPoly(
        segs,
        [
          [dx, yTop],
          [dx + shoulder, yTop - dustH],
          [dx + W - shoulder, yTop - dustH],
          [dx + W, yTop],
        ],
        "cut"
      );
      segs.push({ x1: dx, y1: yTop, x2: dx + W, y2: yTop, kind: "crease" });
    }

    // Bottom closures
    if (input.style === "autolock") {
      // ECMA A60 crash-lock bottom: interlocking main + diagonal crease glue flaps
      const lockH = botFlapH;
      const hookW = Math.round(L * 0.36);
      // Front main crash flap
      addPoly(
        segs,
        [
          [x0, yBot],
          [x0, yBot + lockH],
          [x0 + L - hookW, yBot + lockH],
          [x0 + L, yBot + lockH * 0.55],
          [x0 + L, yBot],
        ],
        "cut"
      );
      segs.push({ x1: x0, y1: yBot, x2: x1, y2: yBot, kind: "crease" });
      // Right diagonal fold lock flap
      addPoly(
        segs,
        [
          [x1, yBot],
          [x1, yBot + lockH * 0.85],
          [x1 + W * 0.65, yBot + lockH * 0.85],
          [x2, yBot + lockH * 0.35],
          [x2, yBot],
        ],
        "cut"
      );
      segs.push({ x1: x1, y1: yBot, x2: x2, y2: yBot, kind: "crease" });
      segs.push({ x1: x1, y1: yBot, x2: x1 + W * 0.65, y2: yBot + lockH * 0.85, kind: "crease" });
      // Back main crash flap
      addPoly(
        segs,
        [
          [x2, yBot],
          [x2, yBot + lockH],
          [x2 + L - hookW, yBot + lockH],
          [x3, yBot + lockH * 0.55],
          [x3, yBot],
        ],
        "cut"
      );
      segs.push({ x1: x2, y1: yBot, x2: x3, y2: yBot, kind: "crease" });
      // Left diagonal fold lock flap
      addPoly(
        segs,
        [
          [x3, yBot],
          [x3, yBot + lockH * 0.85],
          [x3 + W * 0.65, yBot + lockH * 0.85],
          [x4, yBot + lockH * 0.35],
          [x4, yBot],
        ],
        "cut"
      );
      segs.push({ x1: x3, y1: yBot, x2: x4, y2: yBot, kind: "crease" });
      segs.push({ x1: x3, y1: yBot, x2: x3 + W * 0.65, y2: yBot + lockH * 0.85, kind: "crease" });
    } else {
      const botTuckX = x2;
      const botOtherX = x0;
      addRoundedTuck(segs, botTuckX, yBot, L, W, tuckLip, 1);
      segs.push({ x1: botOtherX, y1: yBot, x2: botOtherX + L, y2: yBot, kind: "cut" });
      for (const dx of [x1, x3]) {
        const shoulder = Math.min(4, W * 0.12);
        addPoly(
          segs,
          [
            [dx, yBot],
            [dx + shoulder, yBot + dustH],
            [dx + W - shoulder, yBot + dustH],
            [dx + W, yBot],
          ],
          "cut"
        );
        segs.push({ x1: dx, y1: yBot, x2: dx + W, y2: yBot, kind: "crease" });
      }
    }

    // Safe text zones on main printable panels
    addRect(segs, x0 + safeInset, yTop + safeInset, L - safeInset * 2, H - safeInset * 2, "safe");
    addRect(segs, x1 + safeInset, yTop + safeInset, W - safeInset * 2, H - safeInset * 2, "safe");
    addRect(segs, x2 + safeInset, yTop + safeInset, L - safeInset * 2, H - safeInset * 2, "safe");
    addRect(segs, x3 + safeInset, yTop + safeInset, W - safeInset * 2, H - safeInset * 2, "safe");

    labels.push(
      { x: x0 / 2, y: yTop + H / 2, text: "GLUE" },
      { x: x0 + L / 2, y: yTop + H / 2, text: "FRONT" },
      { x: x1 + W / 2, y: yTop + H / 2, text: "RIGHT" },
      { x: x2 + L / 2, y: yTop + H / 2, text: "BACK" },
      { x: x3 + W / 2, y: yTop + H / 2, text: "LEFT" },
      { x: topTuckX + L / 2, y: yTop - W / 2, text: "TOP TUCK" }
    );
  } else if (input.style === "sleeve") {
    // ECMA A01.55.00.01 — Open-ended Carton Sleeve (Glue + Front + Right + Back + Left)
    const x0 = glueW;
    const x1 = x0 + L;
    const x2 = x1 + W;
    const x3 = x2 + L;
    const x4 = x3 + W;
    blankW = x4;
    blankH = H;

    const bevel = Math.min(6, H * 0.1);
    addPoly(segs, [[x0, 0], [0, bevel], [0, H - bevel], [x0, H]], "cut");
    segs.push({ x1: x0, y1: 0, x2: x4, y2: 0, kind: "cut" });
    segs.push({ x1: x4, y1: 0, x2: x4, y2: H, kind: "cut" });
    segs.push({ x1: x4, y1: H, x2: x0, y2: H, kind: "cut" });

    for (const cx of [x0, x1, x2, x3]) {
      segs.push({ x1: cx, y1: 0, x2: cx, y2: H, kind: "crease" });
    }
    addRect(segs, x0 + safeInset, safeInset, L - safeInset * 2, H - safeInset * 2, "safe");
    addRect(segs, x2 + safeInset, safeInset, L - safeInset * 2, H - safeInset * 2, "safe");

    labels.push(
      { x: x0 / 2, y: H / 2, text: "GLUE" },
      { x: x0 + L / 2, y: H / 2, text: "TOP / FRONT" },
      { x: x1 + W / 2, y: H / 2, text: "SIDE" },
      { x: x2 + L / 2, y: H / 2, text: "BOTTOM" },
      { x: x3 + W / 2, y: H / 2, text: "SIDE" }
    );
  } else if (input.style === "rsc") {
    // FEFCO 0201 — Regular Slotted Container (Shipping Carton)
    const flapH = Math.round(W / 2 + cal);
    const slotGap = Math.max(4, Math.round(cal * 2));
    const x0 = glueW + 8;
    const x1 = x0 + L;
    const x2 = x1 + W;
    const x3 = x2 + L;
    const x4 = x3 + W;
    const yTop = flapH;
    const yBot = yTop + H;
    blankW = x4;
    blankH = yBot + flapH;

    // Glue tab
    const bevel = Math.min(10, H * 0.1);
    addPoly(segs, [[x0, yTop], [0, yTop + bevel], [0, yBot - bevel], [x0, yBot]], "cut");
    segs.push({ x1: x0, y1: yTop, x2: x0, y2: yBot, kind: "crease" });
    segs.push({ x1: x1, y1: yTop, x2: x1, y2: yBot, kind: "crease" });
    segs.push({ x1: x2, y1: yTop, x2: x2, y2: yBot, kind: "crease" });
    segs.push({ x1: x3, y1: yTop, x2: x3, y2: yBot, kind: "crease" });
    segs.push({ x1: x4, y1: yTop, x2: x4, y2: yBot, kind: "cut" });

    // Top & bottom slotted flaps (4 panels)
    const panels: Array<[number, number]> = [
      [x0, x1],
      [x1, x2],
      [x2, x3],
      [x3, x4],
    ];
    for (let i = 0; i < panels.length; i++) {
      const [px0, px1] = panels[i];
      const gL = i === 0 ? 0 : slotGap / 2;
      const gR = i === 3 ? 0 : slotGap / 2;
      // Top flap
      addPoly(
        segs,
        [
          [px0 + gL, yTop],
          [px0 + gL, 0],
          [px1 - gR, 0],
          [px1 - gR, yTop],
        ],
        "cut"
      );
      segs.push({ x1: px0, y1: yTop, x2: px1, y2: yTop, kind: "crease" });
      // Bottom flap
      addPoly(
        segs,
        [
          [px0 + gL, yBot],
          [px0 + gL, blankH],
          [px1 - gR, blankH],
          [px1 - gR, yBot],
        ],
        "cut"
      );
      segs.push({ x1: px0, y1: yBot, x2: px1, y2: yBot, kind: "crease" });
    }

    addRect(segs, x0 + safeInset * 2, yTop + safeInset * 2, L - safeInset * 4, H - safeInset * 4, "safe");
    addRect(segs, x2 + safeInset * 2, yTop + safeInset * 2, L - safeInset * 4, H - safeInset * 4, "safe");

    labels.push(
      { x: x0 / 2, y: yTop + H / 2, text: "TAB" },
      { x: x0 + L / 2, y: yTop + H / 2, text: "LENGTH (L)" },
      { x: x1 + W / 2, y: yTop + H / 2, text: "WIDTH (W)" },
      { x: x2 + L / 2, y: yTop + H / 2, text: "LENGTH (L)" },
      { x: x3 + W / 2, y: yTop + H / 2, text: "WIDTH (W)" }
    );
  } else if (input.style === "mailer") {
    // FEFCO 0427 — Roll-End Front-Tuck Corrugated Mailer
    const sideWall = H;
    const rollWall = H + cal * 2;
    const dustEar = Math.min(H * 0.72, W * 0.42);
    const frontTuck = Math.max(16, Math.min(30, H * 0.48));
    const sideTotal = sideWall + rollWall;

    const xBase = sideTotal;
    const xBaseR = xBase + L;
    blankW = xBaseR + sideTotal;

    const y0 = 0;
    const y1 = frontTuck;
    const y2 = y1 + W; // Lid
    const y3 = y2 + H; // Back wall
    const y4 = y3 + W; // Base
    const y5 = y4 + H; // Front outer wall
    const y6 = y5 + H; // Front inner roll-over wall
    blankH = y6;

    // Lid + front tuck tab
    const tabInset = Math.min(12, L * 0.08);
    addPoly(
      segs,
      [
        [xBase, y2],
        [xBase, y1],
        [xBase + tabInset, y1],
        [xBase + tabInset, y0],
        [xBaseR - tabInset, y0],
        [xBaseR - tabInset, y1],
        [xBaseR, y1],
        [xBaseR, y2],
      ],
      "cut"
    );
    segs.push({ x1: xBase + tabInset, y1: y1, x2: xBaseR - tabInset, y2: y1, kind: "crease" });
    segs.push({ x1: xBase, y1: y2, x2: xBaseR, y2: y2, kind: "crease" });

    // Lid side dust wings
    addPoly(segs, [[xBase, y1 + 4], [xBase - dustEar, y1 + 10], [xBase - dustEar, y2 - 4], [xBase, y2]], "cut");
    segs.push({ x1: xBase, y1: y1 + 4, x2: xBase, y2: y2, kind: "crease" });
    addPoly(segs, [[xBaseR, y1 + 4], [xBaseR + dustEar, y1 + 10], [xBaseR + dustEar, y2 - 4], [xBaseR, y2]], "cut");
    segs.push({ x1: xBaseR, y1: y1 + 4, x2: xBaseR, y2: y2, kind: "crease" });

    // Back wall
    segs.push({ x1: xBase, y1: y2, x2: xBase, y2: y3, kind: "cut" });
    segs.push({ x1: xBaseR, y1: y2, x2: xBaseR, y2: y3, kind: "cut" });
    segs.push({ x1: xBase, y1: y3, x2: xBaseR, y2: y3, kind: "crease" });

    // Left & Right double roll-over side walls
    addPoly(segs, [[xBase, y3], [0, y3], [0, y4], [xBase, y4]], "cut");
    segs.push({ x1: xBase, y1: y3, x2: xBase, y2: y4, kind: "crease" });
    segs.push({ x1: rollWall, y1: y3, x2: rollWall, y2: y4, kind: "crease" });

    addPoly(segs, [[xBaseR, y3], [blankW, y3], [blankW, y4], [xBaseR, y4]], "cut");
    segs.push({ x1: xBaseR, y1: y3, x2: xBaseR, y2: y4, kind: "crease" });
    segs.push({ x1: xBaseR + sideWall, y1: y3, x2: xBaseR + sideWall, y2: y4, kind: "crease" });

    // Front double roll-over wall + lock slots
    addPoly(segs, [[xBase, y4], [xBase, y6], [xBaseR, y6], [xBaseR, y4]], "cut");
    segs.push({ x1: xBase, y1: y4, x2: xBaseR, y2: y4, kind: "crease" });
    segs.push({ x1: xBase, y1: y5, x2: xBaseR, y2: y5, kind: "crease" });
    // Die-cut locking slots on base/front crease
    segs.push({ x1: xBase + L * 0.22, y1: y4 + 1, x2: xBase + L * 0.34, y2: y4 + 1, kind: "cut" });
    segs.push({ x1: xBase + L * 0.66, y1: y4 + 1, x2: xBase + L * 0.78, y2: y4 + 1, kind: "cut" });

    addRect(segs, xBase + safeInset * 2, y1 + safeInset * 2, L - safeInset * 4, W - safeInset * 4, "safe");
    addRect(segs, xBase + safeInset * 2, y3 + safeInset * 2, L - safeInset * 4, W - safeInset * 4, "safe");

    labels.push(
      { x: xBase + L / 2, y: y1 + W / 2, text: "TOP LID" },
      { x: xBase + L / 2, y: y2 + H / 2, text: "BACK" },
      { x: xBase + L / 2, y: y3 + W / 2, text: "BASE" },
      { x: rollWall / 2, y: y3 + W / 2, text: "ROLL" },
      { x: xBaseR + sideWall + rollWall / 2, y: y3 + W / 2, text: "ROLL" },
      { x: xBase + L / 2, y: y4 + H / 2, text: "FRONT" }
    );
  } else {
    // Stand-Up Gusset Pouch (Doypack)
    const seal = 8;
    const zipperY = 30;
    const gussetHalf = Math.round(W / 2);
    blankW = L * 2 + gussetHalf * 2;
    blankH = H;

    const xFrontEnd = L;
    const xGussetMid = L + gussetHalf;
    const xBackStart = L + gussetHalf * 2;

    addRect(segs, 0, 0, blankW, blankH, "cut");
    segs.push({ x1: xFrontEnd, y1: 0, x2: xFrontEnd, y2: H, kind: "crease" });
    segs.push({ x1: xGussetMid, y1: 0, x2: xGussetMid, y2: H, kind: "crease" });
    segs.push({ x1: xBackStart, y1: 0, x2: xBackStart, y2: H, kind: "crease" });
    // Zipper & tear-notch crease
    segs.push({ x1: 0, y1: zipperY, x2: blankW, y2: zipperY, kind: "crease" });
    // Inner heat-seal safe zone
    addRect(segs, seal, zipperY + 6, L - seal * 2, H - zipperY - seal - 6, "safe");
    addRect(segs, xBackStart + seal, zipperY + 6, L - seal * 2, H - zipperY - seal - 6, "safe");

    labels.push(
      { x: L / 2, y: H / 2, text: "FRONT FACE" },
      { x: xGussetMid, y: H / 2, text: "GUSSET" },
      { x: xBackStart + L / 2, y: H / 2, text: "BACK FACE" }
    );
  }

  // Outer Bleed bounding box
  if (bleed > 0) {
    addRect(segs, -bleed, -bleed, blankW + bleed * 2, blankH + bleed * 2, "bleed");
  }

  // Structural Preflight Validation (reverse-engineered from open-dieline-language & Rhino PKG_Verifica_Forma)
  if (bleed === 0) {
    warnings.push({
      level: "warn",
      title: "Zero Bleed Warning",
      detail: "Bobst flatbed die-cutters hold ±0.15 mm registration tolerance. Set bleed to at least 3 mm to avoid white edge flash.",
    });
  }
  if ((input.style === "rte" || input.style === "ste") && H < dustH * 1.8) {
    warnings.push({
      level: "warn",
      title: "Shallow Depth Flap Collision Risk",
      detail: `Depth H (${H} mm) is tight relative to top + bottom dust flaps (${dustH} mm each). Increase Depth H or shorten dust flaps before tooling.`,
    });
  }
  if ((input.style === "rte" || input.style === "ste" || input.style === "autolock") && cal >= 1.5 && L < 80) {
    warnings.push({
      level: "warn",
      title: "Flute Cracking Risk on Small Carton",
      detail: `Corrugated board (${cal} mm) on a ${L} mm panel can crack along tight tuck creases. Use 300–400 gsm SBS/Kraft folding board or switch to FEFCO 0427.`,
    });
  }
  if (input.style === "mailer" && cal < 1.2) {
    warnings.push({
      level: "info",
      title: "Thin Board Selected for FEFCO 0427",
      detail: "FEFCO 0427 mailers perform best on E-Flute (1.5 mm) or B-Flute (3.0 mm) corrugated board for rigid roll-end locking.",
    });
  }

  // Build 1:1 physical-mm SVG with Illustrator / Esko ArtPro+ named layer groups
  const margin = Math.max(16, bleed + 12);
  const canvasWidthMm = Math.round((blankW + margin * 2) * 10) / 10;
  const canvasHeightMm = Math.round((blankH + margin * 2 + 12) * 10) / 10;
  const strokeW = Math.max(0.35, Math.min(1.1, Math.max(blankW, blankH) / 480));
  const styleMeta = DIELINE_STYLES.find((s) => s.id === input.style) ?? DIELINE_STYLES[0];

  const linesToPath = (kind: LineKind) =>
    segs
      .filter((s) => s.kind === kind)
      .map((s) => `M ${fmt(s.x1)},${fmt(s.y1)} L ${fmt(s.x2)},${fmt(s.y2)}`)
      .join(" ");

  const cutD = linesToPath("cut");
  const creaseD = linesToPath("crease");
  const bleedD = linesToPath("bleed");
  const safeD = linesToPath("safe");

  const labelSvg = input.showLabels
    ? labels
        .map((lb) => {
          const isGlue = lb.text === "GLUE";
          const maxBoxW = isGlue ? Math.max(12, H * 0.55) : Math.max(24, Math.min(L, W > 0 ? Math.max(L, W) : L) * 0.78);
          const fitSize = maxBoxW / Math.max(lb.text.length * 0.62, 1);
          const fs = Math.max(3.2, Math.min(isGlue ? 5.5 : 9.5, Math.min(L, H) * 0.13, fitSize));
          const rot = isGlue ? ` transform="rotate(-90 ${fmt(lb.x)} ${fmt(lb.y)})"` : "";
          return `<text x="${fmt(lb.x)}" y="${fmt(lb.y)}"${rot} text-anchor="middle" dominant-baseline="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fmt(fs)}" font-weight="700" fill="${txtCol}" opacity="0.62">${escapeXml(lb.text)}</text>`;
        })
        .join("")
    : "";

  const grainSvg =
    input.showGrain && input.style !== "pouch"
      ? `<g id="GRAIN_DIRECTION" opacity="0.72">
        <line x1="${fmt(blankW + margin * 0.45)}" y1="${fmt(blankH * 0.25)}" x2="${fmt(blankW + margin * 0.45)}" y2="${fmt(blankH * 0.75)}" stroke="${txtCol}" stroke-width="${fmt(strokeW * 0.9)}" />
        <path d="M ${fmt(blankW + margin * 0.45 - 2.5)},${fmt(blankH * 0.25 + 4)} L ${fmt(blankW + margin * 0.45)},${fmt(blankH * 0.25)} L ${fmt(blankW + margin * 0.45 + 2.5)},${fmt(blankH * 0.25 + 4)}" fill="none" stroke="${txtCol}" stroke-width="${fmt(strokeW * 0.9)}" />
        <text x="${fmt(blankW + margin * 0.45)}" y="${fmt(blankH * 0.75 + 6)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fmt(Math.max(3.5, strokeW * 5))}" font-weight="700" fill="${txtCol}">MD</text>
      </g>`
      : "";

  const footerText = `${styleMeta.code} · ${styleMeta.shortLabel} · ${fmt(L)}×${fmt(W)}×${fmt(H)} mm · Cal ${fmt(cal)} mm · Bleed ${fmt(bleed)} mm · Blank ${fmt(blankW)}×${fmt(blankH)} mm`;
  const footerMaxFs = (canvasWidthMm * 0.9) / Math.max(footerText.length * 0.56, 1);
  const footerFs = Math.max(2.6, Math.min(Math.max(4.2, strokeW * 5.6), footerMaxFs));

  const dimSvg = input.showDimensions
    ? `<g id="DIMENSIONS">
        <text x="${fmt(blankW / 2)}" y="${fmt(blankH + margin * 0.75)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fmt(footerFs)}" font-weight="600" fill="${txtCol}" opacity="0.88">${escapeXml(footerText)}</text>
      </g>`
    : "";

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(canvasWidthMm)}mm" height="${fmt(canvasHeightMm)}mm" viewBox="${fmt(-margin)} ${fmt(-margin)} ${fmt(canvasWidthMm)} ${fmt(canvasHeightMm)}">`,
    `<title>${escapeXml(styleMeta.label)} Dieline (${fmt(L)}x${fmt(W)}x${fmt(H)} mm)</title>`,
    `<rect x="${fmt(-margin)}" y="${fmt(-margin)}" width="${fmt(canvasWidthMm)}" height="${fmt(canvasHeightMm)}" fill="${bg}" />`,
    input.showBleed && bleedD
      ? `<g id="BLEED" fill="none" stroke="${bleedCol}" stroke-width="${fmt(strokeW * 0.85)}" stroke-dasharray="${fmt(strokeW * 3)} ${fmt(strokeW * 2)}"><path d="${bleedD}" /></g>`
      : "",
    input.showSafeZone && safeD
      ? `<g id="SAFE_ZONE" fill="none" stroke="${safeCol}" stroke-width="${fmt(strokeW * 0.7)}" stroke-dasharray="${fmt(strokeW * 2)} ${fmt(strokeW * 2)}"><path d="${safeD}" /></g>`
      : "",
    creaseD
      ? `<g id="CREASE" fill="none" stroke="${creaseCol}" stroke-width="${fmt(strokeW)}" stroke-dasharray="${fmt(strokeW * 4.5)} ${fmt(strokeW * 2.5)}"><path d="${creaseD}" /></g>`
      : "",
    `<g id="CUT" fill="none" stroke="${cutCol}" stroke-width="${fmt(strokeW * 1.25)}" stroke-linecap="round" stroke-linejoin="round"><path d="${cutD}" /></g>`,
    labelSvg ? `<g id="PANEL_LABELS">${labelSvg}</g>` : "",
    grainSvg,
    dimSvg,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("");

  // Bobst creasing matrix formula: Channel Width = (1.5 * Caliper) + 0.71 mm (2pt rule)
  const creasingChannelMm = Math.round((1.5 * cal + 0.71) * 100) / 100;
  const creasingDepthMm = Math.round(cal * 100) / 100;
  const blankAreaM2 = Math.round(((blankW * blankH) / 1_000_000) * 10000) / 10000;

  return {
    svg,
    segments: segs,
    blankWidthMm: Math.round(blankW * 10) / 10,
    blankHeightMm: Math.round(blankH * 10) / 10,
    canvasWidthMm,
    canvasHeightMm,
    outerL: Math.round((L + cal * 2) * 10) / 10,
    outerW: Math.round((W + cal * 2) * 10) / 10,
    outerH: Math.round((H + cal * 2) * 10) / 10,
    creasingChannelMm,
    creasingDepthMm,
    blankAreaM2,
    b1Ups: calcSheetUps(blankW, blankH, 707, 1000),
    sra3Ups: calcSheetUps(blankW, blankH, 320, 450),
    warnings,
  };
}

// CAD DXF R12 Exporter (1:1 mm, Y-up CAD coordinates, Esko ArtiosCAD Metric ACI color-to-line-type mapping)
// ACI 1 = Cut, ACI 2 = Crease, ACI 3 = Safe Zone, ACI 6 = Bleed
export function exportDxfR12(output: DielineOutput, includeBleed: boolean, includeSafe: boolean): string {
  const layerMap: Record<LineKind, { name: string; aci: number }> = {
    cut: { name: "CUT", aci: 1 },
    crease: { name: "CREASE", aci: 2 },
    safe: { name: "SAFE_ZONE", aci: 3 },
    bleed: { name: "BLEED", aci: 6 },
  };
  const h = output.blankHeightMm;
  const lines: string[] = [
    "0", "SECTION", "2", "HEADER",
    "9", "$ACADVER", "1", "AC1009",
    "9", "$INSUNITS", "70", "4", // 4 = Millimeters
    "0", "ENDSEC",
    "0", "SECTION", "2", "ENTITIES",
  ];

  for (const s of output.segments) {
    if (s.kind === "bleed" && !includeBleed) continue;
    if (s.kind === "safe" && !includeSafe) continue;
    const meta = layerMap[s.kind];
    lines.push(
      "0", "LINE",
      "8", meta.name,
      "62", String(meta.aci),
      "10", fmt(s.x1),
      "20", fmt(h - s.y1), // Flip Y to CAD Y-up
      "30", "0",
      "11", fmt(s.x2),
      "21", fmt(h - s.y2),
      "31", "0"
    );
  }
  lines.push("0", "ENDSEC", "0", "EOF");
  return lines.join("\r\n") + "\r\n";
}

// Common File Format 2 (CFF2 / .cf2) Die-Maker Exporter (Laser-Die & Flatbed Cutter Standard)
// Line Types: 1 = Cut, 2 = Crease (only structural die-cutting lines are emitted in CF2)
export function exportCf2(output: DielineOutput): string {
  const h = output.blankHeightMm;
  const lines: string[] = [
    "$BOF",
    "V2",
    "ORDER",
    "%1 : PursTech Parametric CAD Engine",
    "END",
    "MAIN,PursTech",
    "UM", // Metric millimeters
    "LL,0,0",
    `UR,${fmt(output.blankWidthMm)},${fmt(output.blankHeightMm)}`,
    "SCALE,1,1",
    "C,MODEL1,0,0,0,1,1",
    "END",
    "SUB,MODEL1",
  ];
  for (const s of output.segments) {
    if (s.kind !== "cut" && s.kind !== "crease") continue;
    const lt = s.kind === "cut" ? 1 : 2;
    lines.push(`L,1,${lt},0,${fmt(s.x1)},${fmt(h - s.y1)},${fmt(s.x2)},${fmt(h - s.y2)}`);
  }
  lines.push("END", "$EOF");
  return lines.join("\r\n") + "\r\n";
}
