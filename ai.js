// ai.js — simple billiards AI: pick a target ball, choose a pocket, compute the cut, add jitter.
(function () {
  const { PLAY_W, PLAY_H, BALL_R, POCKETS, predictAim } = window.PoolPhysics;

  // skill: 0..1 (1 = perfect)
  function planShot(balls, aiGroup, skill = 0.55) {
    const cue = balls.find(b => b.num === 0 && !b.pocketed);
    if (!cue) return null;
    // determine legal targets
    let legalNums;
    if (!aiGroup) {
      legalNums = balls.filter(b => !b.pocketed && b.num !== 0 && b.num !== 8).map(b=>b.num);
    } else if (aiGroup === "solid") {
      legalNums = balls.filter(b => !b.pocketed && b.num >= 1 && b.num <= 7).map(b=>b.num);
    } else {
      legalNums = balls.filter(b => !b.pocketed && b.num >= 9 && b.num <= 15).map(b=>b.num);
    }
    // if no group balls left, target 8-ball
    let targetingEight = false;
    if (legalNums.length === 0) {
      legalNums = [8];
      targetingEight = true;
    }

    let bestPlan = null;
    let bestScore = -Infinity;

    for (const num of legalNums) {
      const target = balls.find(b => b.num === num && !b.pocketed);
      if (!target) continue;
      for (let pi = 0; pi < POCKETS.length; pi++) {
        const pocket = POCKETS[pi];
        // ghost ball position: target center pulled away from pocket by 2*r
        const tpx = target.x - pocket.x;
        const tpy = target.y - pocket.y;
        const tpd = Math.hypot(tpx, tpy);
        if (tpd < 1) continue;
        const ghostX = target.x + (tpx / tpd) * (BALL_R * 2);
        const ghostY = target.y + (tpy / tpd) * (BALL_R * 2);
        // direction from cue to ghost
        const dx = ghostX - cue.x;
        const dy = ghostY - cue.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) continue;
        const dirX = dx / dist, dirY = dy / dist;
        // check the path from cue to ghost ball is clear of other balls
        let clear = true;
        for (const b of balls) {
          if (b.pocketed) continue;
          if (b === cue || b === target) continue;
          // distance from b to segment cue->ghost
          const ox = b.x - cue.x;
          const oy = b.y - cue.y;
          const t = Math.max(0, Math.min(dist, ox*dirX + oy*dirY));
          const cx = cue.x + dirX * t;
          const cy = cue.y + dirY * t;
          const dd = Math.hypot(b.x - cx, b.y - cy);
          if (dd < BALL_R * 2 + 1) { clear = false; break; }
        }
        if (!clear) continue;

        // also check target -> pocket path is clear
        const t2dx = pocket.x - target.x;
        const t2dy = pocket.y - target.y;
        const t2d = Math.hypot(t2dx, t2dy);
        const t2nx = t2dx / t2d, t2ny = t2dy / t2d;
        let clear2 = true;
        for (const b of balls) {
          if (b.pocketed) continue;
          if (b === cue || b === target) continue;
          const ox = b.x - target.x;
          const oy = b.y - target.y;
          const t = Math.max(0, Math.min(t2d, ox*t2nx + oy*t2ny));
          const cx = target.x + t2nx * t;
          const cy = target.y + t2ny * t;
          const dd = Math.hypot(b.x - cx, b.y - cy);
          if (dd < BALL_R * 2 + 1) { clear2 = false; break; }
        }
        if (!clear2) continue;

        // cut angle: angle between cue->ghost and target->pocket. Smaller = easier.
        const cosCut = (dirX * t2nx + dirY * t2ny);
        if (cosCut < 0.15) continue; // sharper than ~80°: skip
        // score: prefer closer target, closer pocket, smaller cut
        const distScore = 1 / (1 + dist / 200);
        const pocketScore = 1 / (1 + t2d / 200);
        const cutScore = Math.pow(cosCut, 1.5);
        const score = distScore * 0.6 + pocketScore * 0.4 + cutScore * 2;
        if (score > bestScore) {
          bestScore = score;
          // compute power based on total travel distance
          const travel = dist + t2d;
          const power = Math.max(0.35, Math.min(0.85, 0.35 + travel / 1600));
          bestPlan = {
            target, pocket, dirX, dirY, power,
            ghostX, ghostY, cosCut, targetingEight,
          };
        }
      }
    }
    if (!bestPlan) {
      // safety: hit any legal ball with low power, somewhat toward the center
      for (const num of legalNums) {
        const t = balls.find(b => b.num === num && !b.pocketed);
        if (!t) continue;
        const dx = t.x - cue.x, dy = t.y - cue.y;
        const dl = Math.hypot(dx, dy) || 1;
        return {
          target: t, pocket: null,
          dirX: dx/dl, dirY: dy/dl,
          power: 0.42,
          safety: true,
          targetingEight,
        };
      }
      return null;
    }
    // apply aim jitter based on skill
    const miss = (1 - skill) * 0.04; // up to ~0.04 rad off
    const jitter = (Math.random() * 2 - 1) * miss;
    const c = Math.cos(jitter), s = Math.sin(jitter);
    const nx = bestPlan.dirX * c - bestPlan.dirY * s;
    const ny = bestPlan.dirX * s + bestPlan.dirY * c;
    bestPlan.dirX = nx; bestPlan.dirY = ny;
    // power jitter
    bestPlan.power = Math.max(0.25, Math.min(0.95, bestPlan.power + (Math.random()*2-1) * (1-skill) * 0.12));
    return bestPlan;
  }

  // Pick a placement for "ball in hand" — somewhere that gives a decent shot.
  function pickBallInHandPos(balls, aiGroup) {
    // try a few candidate positions on the head string, pick best
    const candidates = [];
    for (let yy = 60; yy <= PLAY_H - 60; yy += 50) {
      for (let xx = 80; xx <= PLAY_W - 80; xx += 80) {
        candidates.push({ x: xx, y: yy });
      }
    }
    let bestScore = -Infinity;
    let bestPos = { x: PLAY_W * 0.25, y: PLAY_H / 2 };
    for (const c of candidates) {
      // must not overlap any ball
      let ok = true;
      for (const b of balls) {
        if (b.pocketed || b.num === 0) continue;
        if (Math.hypot(b.x - c.x, b.y - c.y) < BALL_R * 2 + 1) { ok = false; break; }
      }
      if (!ok) continue;
      // try this position as the cue position
      const fake = balls.map(b => b.num === 0 ? { ...b, x: c.x, y: c.y } : b);
      const plan = planShot(fake, aiGroup, 1.0);
      if (plan && !plan.safety) {
        if (plan.cosCut > bestScore) {
          bestScore = plan.cosCut;
          bestPos = c;
        }
      }
    }
    return bestPos;
  }

  window.PoolAI = { planShot, pickBallInHandPos };
})();
