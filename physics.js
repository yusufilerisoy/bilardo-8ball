// physics.js — 8-ball pool physics engine (vanilla JS)
// Coordinate system: playing surface 0..PLAY_W × 0..PLAY_H, origin top-left.
// All physics state lives on ball objects: {id, num, x, y, vx, vy, r, mass, pocketed, type, color}

(function () {
  const PLAY_W = 1000;
  const PLAY_H = 500;
  const BALL_R = 13;
  const POCKET_R_CORNER = 30;
  const POCKET_R_SIDE = 28;
  const RAIL_RESTITUTION = 0.72;
  const BALL_RESTITUTION = 0.96;
  const STOP_SPEED = 4.5; // px/s below which we snap to 0

  const POCKETS = [
    { x: 0,        y: 0,        r: POCKET_R_CORNER, kind: "corner" },
    { x: PLAY_W/2, y: -3,       r: POCKET_R_SIDE,   kind: "side"   },
    { x: PLAY_W,   y: 0,        r: POCKET_R_CORNER, kind: "corner" },
    { x: 0,        y: PLAY_H,   r: POCKET_R_CORNER, kind: "corner" },
    { x: PLAY_W/2, y: PLAY_H+3, r: POCKET_R_SIDE,   kind: "side"   },
    { x: PLAY_W,   y: PLAY_H,   r: POCKET_R_CORNER, kind: "corner" },
  ];

  // Ball colors (classic pool palette)
  const BALL_COLORS = {
    1: "#f3c318", // yellow
    2: "#1b4fa3", // blue
    3: "#c9302a", // red
    4: "#4a2a6b", // purple
    5: "#d96d2a", // orange
    6: "#1f6b3a", // green
    7: "#7a2a1c", // maroon
    8: "#101010", // black
    9: "#f3c318",
    10:"#1b4fa3",
    11:"#c9302a",
    12:"#4a2a6b",
    13:"#d96d2a",
    14:"#1f6b3a",
    15:"#7a2a1c",
  };

  function makeBall(id, num, x, y) {
    let type = "cue";
    if (num >= 1 && num <= 7) type = "solid";
    else if (num === 8) type = "eight";
    else if (num >= 9 && num <= 15) type = "stripe";
    return {
      id, num, x, y, vx: 0, vy: 0,
      r: BALL_R, mass: 1,
      pocketed: false,
      type,
      color: num === 0 ? "#fafaf6" : BALL_COLORS[num],
    };
  }

  // Build standard rack at foot spot. Apex is on foot spot.
  // Triangle pointing toward head (left). 8-ball is in the center of the rack.
  function makeRack(footX, footY) {
    const balls = [];
    // Cue ball at head spot (mirrored)
    balls.push(makeBall(0, 0, PLAY_W - footX, footY));

    // 15 balls in a triangle. Standard 8-ball rack rules:
    //  - 8 ball at center (row 3 middle)
    //  - back corners: one stripe, one solid
    //  - apex: any object ball (we'll put #1)
    // Layout: rows of 1,2,3,4,5; apex on the left (toward cue side)
    const layout = [
      // row, col (col within that row)
      // We'll fill positions then assign numbers.
    ];
    const d = BALL_R * 2 + 0.5; // ball diameter + tiny gap
    const dx = d * Math.sin(Math.PI / 3); // horizontal spacing between rows
    const dy = d * 0.5;                   // vertical offset per col
    // rows 0..4, row i has i+1 balls
    const slots = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        const x = footX + row * dx;
        const y = footY + (col - row / 2) * d;
        slots.push({ row, col, x, y });
      }
    }
    // Standard rack number positions (a common arrangement satisfying rules):
    //   row0: 1
    //   row1: 9, 2
    //   row2: 10, 8, 3
    //   row3: 11, 4, 12, 5
    //   row4: 6, 13, 7, 14, 15
    // Back row corners: 6 (solid) and 15 (stripe). ✓
    // 8 ball at center of row2 (middle slot). ✓
    // Apex: 1 (solid).
    const nums = [
      1,
      9, 2,
      10, 8, 3,
      11, 4, 12, 5,
      6, 13, 7, 14, 15,
    ];
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      balls.push(makeBall(i + 1, nums[i], s.x, s.y));
    }
    return balls;
  }

  // Step the simulation forward by dt seconds.
  // Uses substepping for stability.
  // Returns array of pocketing events: [{ball, pocket}]
  function step(balls, dt, opts) {
    const friction = (opts && opts.friction != null) ? opts.friction : 0.62; // higher = more drag
    const events = [];
    const SUBSTEPS = 6;
    const sdt = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      // integrate
      for (const b of balls) {
        if (b.pocketed) continue;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        // table felt friction (exponential damping)
        const damp = Math.exp(-friction * sdt);
        b.vx *= damp;
        b.vy *= damp;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < STOP_SPEED) { b.vx = 0; b.vy = 0; }
      }
      // rail collisions
      for (const b of balls) {
        if (b.pocketed) continue;
        // skip rail bounce near pocket gaps so balls can fall in cleanly
        const nearLeftPocket  = (b.y < POCKET_R_CORNER + 6 || b.y > PLAY_H - POCKET_R_CORNER - 6);
        const nearRightPocket = nearLeftPocket;
        const nearTopSide     = (b.x > PLAY_W/2 - POCKET_R_SIDE && b.x < PLAY_W/2 + POCKET_R_SIDE);
        const nearBotSide     = nearTopSide;
        if (b.x - b.r < 0 && !nearLeftPocket) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * RAIL_RESTITUTION;
        } else if (b.x + b.r > PLAY_W && !nearRightPocket) {
          b.x = PLAY_W - b.r;
          b.vx = -Math.abs(b.vx) * RAIL_RESTITUTION;
        }
        if (b.y - b.r < 0 && !nearTopSide) {
          b.y = b.r;
          b.vy = Math.abs(b.vy) * RAIL_RESTITUTION;
        } else if (b.y + b.r > PLAY_H && !nearBotSide) {
          b.y = PLAY_H - b.r;
          b.vy = -Math.abs(b.vy) * RAIL_RESTITUTION;
        }
      }
      // ball-ball collisions
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.pocketed) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist2 = dx*dx + dy*dy;
          const rsum = a.r + b.r;
          if (dist2 < rsum * rsum && dist2 > 1e-6) {
            const dist = Math.sqrt(dist2);
            const nx = dx / dist, ny = dy / dist;
            // positional correction
            const overlap = rsum - dist;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;
            // relative velocity along normal
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx*nx + rvy*ny;
            if (velAlongNormal < 0) {
              // record collision (for sfx) — store on event list
              const impulse = -(1 + BALL_RESTITUTION) * velAlongNormal / 2; // equal mass
              const ix = impulse * nx;
              const iy = impulse * ny;
              a.vx -= ix;
              a.vy -= iy;
              b.vx += ix;
              b.vy += iy;
              const speed = Math.abs(velAlongNormal);
              events.push({ type: "ballHit", a: a.num, b: b.num, speed });
            }
          }
        }
      }
      // pocket detection
      for (const ball of balls) {
        if (ball.pocketed) continue;
        for (const p of POCKETS) {
          const dx = ball.x - p.x;
          const dy = ball.y - p.y;
          if (dx*dx + dy*dy < p.r * p.r) {
            ball.pocketed = true;
            ball.vx = 0; ball.vy = 0;
            events.push({ type: "pocket", ball: ball.num, pocketIndex: POCKETS.indexOf(p) });
            break;
          }
        }
      }
    }
    return events;
  }

  function allStopped(balls) {
    for (const b of balls) {
      if (b.pocketed) continue;
      if (Math.hypot(b.vx, b.vy) > 0.5) return false;
    }
    return true;
  }

  // Predict the cue ball trajectory until first ball-ball contact OR up to N rail bounces.
  // Returns an array of segments: [{x1,y1,x2,y2}], plus optional impact: {ball, contactPoint, ghostPos, predictedDir}
  function predictAim(balls, cue, dirX, dirY, opts) {
    const maxRailBounces = (opts && opts.maxRailBounces) || 1;
    const maxDist = (opts && opts.maxDist) || 1600;
    const segments = [];
    let px = cue.x, py = cue.y;
    let dx = dirX, dy = dirY;
    const dnorm = Math.hypot(dx, dy);
    if (dnorm < 1e-6) return { segments, impact: null };
    dx /= dnorm; dy /= dnorm;
    let bouncesLeft = maxRailBounces;
    let traveled = 0;
    let impact = null;
    while (traveled < maxDist) {
      // find nearest collision: with any ball, or with a rail
      let bestT = Infinity;
      let bestKind = null; // 'ball' | 'rail-x' | 'rail-y'
      let bestBall = null;
      let bestRailNormal = null;
      // ball intersections
      for (const b of balls) {
        if (b.pocketed) continue;
        if (b.num === 0) continue; // skip cue
        // ray-circle intersection: ray (px,py)+t*(dx,dy) vs circle center b, radius (b.r+cue.r)
        const ox = px - b.x;
        const oy = py - b.y;
        const rsum = b.r + cue.r;
        const A = dx*dx + dy*dy; // 1
        const B = 2*(ox*dx + oy*dy);
        const C = ox*ox + oy*oy - rsum*rsum;
        const disc = B*B - 4*A*C;
        if (disc < 0) continue;
        const sq = Math.sqrt(disc);
        const t1 = (-B - sq)/(2*A);
        if (t1 > 0.001 && t1 < bestT) {
          bestT = t1;
          bestKind = "ball";
          bestBall = b;
        }
      }
      // rail intersections (treat as full rectangle 0..PLAY_W, 0..PLAY_H, shrunk by cue.r)
      const minX = cue.r, maxX = PLAY_W - cue.r;
      const minY = cue.r, maxY = PLAY_H - cue.r;
      if (dx > 0) {
        const t = (maxX - px)/dx;
        if (t > 0.001 && t < bestT) { bestT = t; bestKind = "rail-x"; bestRailNormal = [-1, 0]; bestBall = null; }
      } else if (dx < 0) {
        const t = (minX - px)/dx;
        if (t > 0.001 && t < bestT) { bestT = t; bestKind = "rail-x"; bestRailNormal = [1, 0]; bestBall = null; }
      }
      if (dy > 0) {
        const t = (maxY - py)/dy;
        if (t > 0.001 && t < bestT) { bestT = t; bestKind = "rail-y"; bestRailNormal = [0, -1]; bestBall = null; }
      } else if (dy < 0) {
        const t = (minY - py)/dy;
        if (t > 0.001 && t < bestT) { bestT = t; bestKind = "rail-y"; bestRailNormal = [0, 1]; bestBall = null; }
      }
      if (!isFinite(bestT)) break;
      const ex = px + dx * bestT;
      const ey = py + dy * bestT;
      segments.push({ x1: px, y1: py, x2: ex, y2: ey });
      traveled += bestT;
      if (bestKind === "ball") {
        // compute ghost ball position (cue at moment of contact) and predicted object dir
        const ghostX = ex, ghostY = ey;
        const nx = (bestBall.x - ghostX);
        const ny = (bestBall.y - ghostY);
        const nl = Math.hypot(nx, ny) || 1;
        impact = {
          ball: bestBall,
          ghostX, ghostY,
          objDirX: nx/nl, objDirY: ny/nl,
        };
        break;
      }
      // reflect off rail
      if (bouncesLeft <= 0) break;
      bouncesLeft--;
      px = ex; py = ey;
      if (bestKind === "rail-x") dx = -dx;
      else if (bestKind === "rail-y") dy = -dy;
    }
    return { segments, impact };
  }

  // Apply a strike to the cue ball.
  // power: 0..1, dir: unit vector, spin: {side: -1..1, vertical: -1..1}
  function strikeCueBall(cue, dirX, dirY, power, spin) {
    const MAX_SPEED = 2400; // px/s at full power
    const sp = power * MAX_SPEED;
    cue.vx = dirX * sp;
    cue.vy = dirY * sp;
    // Side spin: tilt the velocity slightly perpendicular to dir
    // (simplified — real english is more complex)
    if (spin && spin.side) {
      const px = -dirY, py = dirX;
      cue.vx += px * spin.side * sp * 0.06;
      cue.vy += py * spin.side * sp * 0.06;
    }
    cue.spin = spin || { side: 0, vertical: 0 };
  }

  window.PoolPhysics = {
    PLAY_W, PLAY_H, BALL_R, POCKETS,
    BALL_COLORS,
    makeBall, makeRack,
    step, allStopped,
    predictAim,
    strikeCueBall,
  };
})();
