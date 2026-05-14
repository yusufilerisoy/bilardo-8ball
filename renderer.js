// renderer.js — draws the table, balls, cue, aim line on a 2D canvas
(function () {
  const { PLAY_W, PLAY_H, BALL_R, POCKETS } = window.PoolPhysics;
  const RAIL = 48;          // rail (cushion) thickness
  const WOOD = 36;          // outer wood frame thickness
  const W = PLAY_W + (RAIL + WOOD) * 2;
  const H = PLAY_H + (RAIL + WOOD) * 2;

  function drawTable(ctx, opts) {
    const feltColor = opts.feltColor || "#1d6b3a";
    const woodColor = opts.woodColor || "#3a2316";

    // outer wood frame
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, shade(woodColor, 1.18));
    grd.addColorStop(0.5, woodColor);
    grd.addColorStop(1, shade(woodColor, 0.7));
    ctx.fillStyle = grd;
    roundRect(ctx, 0, 0, W, H, 26);
    ctx.fill();

    // wood inner darker bevel
    ctx.fillStyle = shade(woodColor, 0.55);
    roundRect(ctx, WOOD - 6, WOOD - 6, W - (WOOD - 6)*2, H - (WOOD - 6)*2, 16);
    ctx.fill();

    // rail (cushion) — slightly raised
    const railOuterX = WOOD;
    const railOuterY = WOOD;
    const railOuterW = W - WOOD * 2;
    const railOuterH = H - WOOD * 2;

    // cushion base
    const railGrd = ctx.createLinearGradient(0, railOuterY, 0, railOuterY + railOuterH);
    railGrd.addColorStop(0, shade(feltColor, 1.25));
    railGrd.addColorStop(0.5, shade(feltColor, 1.05));
    railGrd.addColorStop(1, shade(feltColor, 0.75));
    ctx.fillStyle = railGrd;
    roundRect(ctx, railOuterX, railOuterY, railOuterW, railOuterH, 12);
    ctx.fill();

    // playing surface (felt)
    ctx.save();
    ctx.translate(WOOD + RAIL, WOOD + RAIL);
    // felt base
    ctx.fillStyle = feltColor;
    ctx.fillRect(0, 0, PLAY_W, PLAY_H);
    // felt subtle texture: vignette
    const vg = ctx.createRadialGradient(PLAY_W/2, PLAY_H/2, PLAY_H*0.2, PLAY_W/2, PLAY_H/2, PLAY_W*0.65);
    vg.addColorStop(0, "rgba(255,255,255,0.10)");
    vg.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, PLAY_W, PLAY_H);

    // head string line + spots
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PLAY_W * 0.25, 0);
    ctx.lineTo(PLAY_W * 0.25, PLAY_H);
    ctx.stroke();
    // head spot + foot spot
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    [PLAY_W * 0.25, PLAY_W * 0.75].forEach(x => {
      ctx.beginPath();
      ctx.arc(x, PLAY_H/2, 2.2, 0, Math.PI*2);
      ctx.fill();
    });

    ctx.restore();

    // diamond markers on the rail
    ctx.fillStyle = "rgba(245,235,210,0.85)";
    const dCx = WOOD + RAIL/2;
    const drawDiamond = (cx, cy) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx - 3, cy);
      ctx.closePath();
      ctx.fill();
    };
    // top + bottom rail diamonds (1/4, 1/2, 3/4, plus 1/8, 3/8, 5/8, 7/8)
    const fracs = [1/8, 2/8, 3/8, 5/8, 6/8, 7/8];
    fracs.forEach(f => {
      const xx = WOOD + RAIL + PLAY_W * f;
      drawDiamond(xx, WOOD + RAIL/2);
      drawDiamond(xx, H - WOOD - RAIL/2);
    });
    const fracsY = [1/4, 2/4, 3/4];
    fracsY.forEach(f => {
      const yy = WOOD + RAIL + PLAY_H * f;
      drawDiamond(WOOD + RAIL/2, yy);
      drawDiamond(W - WOOD - RAIL/2, yy);
    });

    // pockets (drawn in table-local coords)
    ctx.save();
    ctx.translate(WOOD + RAIL, WOOD + RAIL);
    for (const p of POCKETS) {
      // shadow ring
      const pg = ctx.createRadialGradient(p.x, p.y, p.r * 0.2, p.x, p.y, p.r * 1.4);
      pg.addColorStop(0, "#000");
      pg.addColorStop(0.55, "#000");
      pg.addColorStop(0.7, "rgba(0,0,0,0.5)");
      pg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.35, 0, Math.PI*2);
      ctx.fill();
      // inner black hole
      ctx.fillStyle = "#080808";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI*2);
      ctx.fill();
      // small highlight rim
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.88, -Math.PI*0.7, -Math.PI*0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBalls(ctx, balls, ballScale = 1) {
    ctx.save();
    ctx.translate(WOOD + RAIL, WOOD + RAIL);
    for (const b of balls) {
      if (b.pocketed) continue;
      drawBall(ctx, b, ballScale);
    }
    ctx.restore();
  }

  function drawBall(ctx, b, scale = 1) {
    const r = b.r * scale;
    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 3.5, r * 0.96, r * 0.55, 0, 0, Math.PI*2);
    ctx.fill();

    // base sphere with radial light from upper-left
    const lg = ctx.createRadialGradient(b.x - r*0.4, b.y - r*0.5, r*0.1, b.x, b.y, r*1.15);
    if (b.num === 0) {
      // cue ball
      lg.addColorStop(0, "#ffffff");
      lg.addColorStop(0.55, "#f0eee2");
      lg.addColorStop(1, "#8a8678");
    } else if (b.type === "stripe") {
      // base white, stripe drawn on top
      lg.addColorStop(0, "#ffffff");
      lg.addColorStop(0.55, "#efece0");
      lg.addColorStop(1, "#7a7565");
    } else {
      lg.addColorStop(0, shade(b.color, 1.45));
      lg.addColorStop(0.4, shade(b.color, 1.05));
      lg.addColorStop(1, shade(b.color, 0.55));
    }
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI*2);
    ctx.fill();

    // stripe band
    if (b.type === "stripe") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI*2);
      ctx.clip();
      const sg = ctx.createLinearGradient(b.x, b.y - r*0.55, b.x, b.y + r*0.55);
      sg.addColorStop(0, shade(b.color, 1.05));
      sg.addColorStop(0.5, shade(b.color, 0.85));
      sg.addColorStop(1, shade(b.color, 0.6));
      ctx.fillStyle = sg;
      ctx.fillRect(b.x - r, b.y - r*0.46, r*2, r*0.92);
      ctx.restore();
    }

    // number circle (white disc + number) — skip for cue ball
    if (b.num !== 0) {
      ctx.fillStyle = "#fafaf3";
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.42, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = "#1a1a1a";
      ctx.font = `${Math.round(r * 0.62)}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(b.num), b.x, b.y + r * 0.03);
    }

    // specular highlight
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(b.x - r*0.42, b.y - r*0.5, r*0.26, r*0.16, -0.4, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.ellipse(b.x - r*0.25, b.y - r*0.35, r*0.5, r*0.32, -0.4, 0, Math.PI*2);
    ctx.fill();
  }

  function drawAim(ctx, cue, aimSegments, impact, opts) {
    ctx.save();
    ctx.translate(WOOD + RAIL, WOOD + RAIL);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "rgba(255,255,255,0.78)";
    for (let i = 0; i < aimSegments.length; i++) {
      const s = aimSegments[i];
      if (i === 1) ctx.strokeStyle = "rgba(255,255,255,0.36)"; // bank line dimmer
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // ghost ball at impact point
    if (impact) {
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(impact.ghostX, impact.ghostY, cue.r, 0, Math.PI*2);
      ctx.stroke();
      // predicted object direction (short arrow)
      const ob = impact.ball;
      const len = 70;
      ctx.strokeStyle = "rgba(255,200,120,0.85)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y);
      ctx.lineTo(ob.x + impact.objDirX * len, ob.y + impact.objDirY * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawCueStick(ctx, cue, dirX, dirY, pullback, opts) {
    // cue stick is drawn BEHIND the cue ball (opposite of aim direction).
    // pullback in pixels.
    ctx.save();
    ctx.translate(WOOD + RAIL, WOOD + RAIL);
    const dx = dirX, dy = dirY;
    const gap = 6 + pullback;             // distance from ball
    const length = 360;
    const tipX = cue.x - dx * (cue.r + gap);
    const tipY = cue.y - dy * (cue.r + gap);
    const buttX = tipX - dx * length;
    const buttY = tipY - dy * length;
    // shadow
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tipX + 2, tipY + 3);
    ctx.lineTo(buttX + 2, buttY + 3);
    ctx.stroke();
    // wood shaft (tapered: tip thinner than butt) — approximate with two-stop gradient
    const wg = ctx.createLinearGradient(tipX, tipY, buttX, buttY);
    wg.addColorStop(0, "#f5d99a");
    wg.addColorStop(0.15, "#e1bb6f");
    wg.addColorStop(0.55, "#9a6a36");
    wg.addColorStop(1, "#4d2a14");
    ctx.strokeStyle = wg;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(buttX, buttY);
    ctx.stroke();
    // tip ferrule (white) + tip (blue)
    const fX = tipX + dx * 0; // already at tip
    ctx.strokeStyle = "#efe7d2";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(tipX + dx*0, tipY + dy*0);
    ctx.lineTo(tipX + dx*6, tipY + dy*6);
    ctx.stroke();
    ctx.fillStyle = "#1a4a8a";
    ctx.beginPath();
    ctx.arc(tipX - dx*1.5, tipY - dy*1.5, 3.2, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  function drawPocketedTray(ctx, balls) {
    // not used here, handled by React UI
  }

  // utility: lighten/darken a hex color by factor
  function shade(hex, f) {
    let h = hex.replace("#","");
    if (h.length === 3) h = h.split("").map(c=>c+c).join("");
    const r = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(0,2),16) * f)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(2,4),16) * f)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(4,6),16) * f)));
    return "#" + [r,g,b].map(v => v.toString(16).padStart(2,"0")).join("");
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  window.PoolRenderer = {
    W, H, RAIL, WOOD,
    drawTable, drawBalls, drawBall, drawAim, drawCueStick,
    shade,
  };
})();
