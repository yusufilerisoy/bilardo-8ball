// game.jsx — Professional 8-Ball Pool: state, rules, input, AI, 2-player, timer, match score
const { useState, useEffect, useRef, useCallback } = React;

const {
  PLAY_W, PLAY_H, BALL_R, POCKETS,
  makeRack, step, allStopped, predictAim, strikeCueBall,
} = window.PoolPhysics;
const R   = window.PoolRenderer;
const SFX = window.PoolSounds;
const AI  = window.PoolAI;

const MenuScreen    = window.MenuScreen;
const GameOverScreen= window.GameOverScreen;
const Topbar        = window.Topbar;
const SidePanel     = window.SidePanel;
const PocketTray    = window.PocketTray;
const TweaksUI      = window.TweaksUI;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

const DIFF_SKILL = { easy: 0.22, medium: 0.55, hard: 0.90 };
const TIMER_TOTAL = 45; // seconds per turn

// ── App root ───────────────────────────────────────────────────
function App() {
  const [screen, setScreen]       = useState("menu");   // menu | playing | gameover
  const [gameMode, setGameMode]   = useState("ai");     // ai | 2p
  const [difficulty, setDiff]     = useState("medium");
  const [seed, setSeed]           = useState(0);
  const [winner, setWinner]       = useState(null);
  const [winReason, setWinReason] = useState("");
  const [matchScore, setMatchScore] = useState({ player: 0, ai: 0 });

  const TWEAKS_DEFAULTS = /*EDITMODE-BEGIN*/{
    "feltColor":  "#1d6b3a",
    "woodColor":  "#3a2316",
    "ballScale":  1.0,
    "friction":   0.62,
    "showAim":    true,
    "tableScale": 1.0,
    "muted":      false
  }/*EDITMODE-END*/;
  const [tweaks, setTweak] = window.useTweaks(TWEAKS_DEFAULTS);
  useEffect(() => { SFX.setMuted(!!tweaks.muted); }, [tweaks.muted]);

  function startGame(mode, diff) {
    setGameMode(mode || "ai");
    if (diff) setDiff(diff);
    setScreen("playing");
    setSeed(s => s + 1);
    setWinner(null); setWinReason("");
    SFX.init();
  }

  function handleWin(w, reason) {
    setWinner(w);
    setWinReason(reason);
    setMatchScore(prev => ({
      player: prev.player + (w === "player" ? 1 : 0),
      ai:     prev.ai     + (w === "ai"     ? 1 : 0),
    }));
    setScreen("gameover");
  }

  const playerNames = gameMode === "2p"
    ? { player: "OYUNCU 1", ai: "OYUNCU 2" }
    : { player: "OYUNCU",   ai: "AI" };

  return (
    <div className="app">
      {screen === "menu" && (
        <MenuScreen
          onStartAI={(diff) => startGame("ai", diff)}
          onStart2P={() => startGame("2p", null)}
        />
      )}
      {screen === "playing" && (
        <Game
          key={seed}
          tweaks={tweaks}
          gameMode={gameMode}
          difficulty={difficulty}
          playerNames={playerNames}
          matchScore={matchScore}
          onWin={handleWin}
          onQuit={() => setScreen("menu")}
        />
      )}
      {screen === "gameover" && (
        <GameOverScreen
          winner={winner}
          reason={winReason}
          matchScore={matchScore}
          gameMode={gameMode}
          playerNames={playerNames}
          onRestart={() => startGame(gameMode, difficulty)}
          onMenu={() => { setScreen("menu"); setMatchScore({player:0,ai:0}); }}
        />
      )}
      <TweaksUI tweaks={tweaks} setTweak={setTweak}/>
    </div>
  );
}

// ── Game component ─────────────────────────────────────────────
function Game({ tweaks, gameMode, difficulty, playerNames, matchScore, onWin, onQuit }) {
  const skill = DIFF_SKILL[difficulty] ?? 0.55;

  const ballsRef = useRef(null);
  if (!ballsRef.current) {
    ballsRef.current = makeRack(PLAY_W * 0.75, PLAY_H / 2);
  }

  // phases: aim | charging | shooting | placing | ai-thinking
  const [phase, setPhase] = useState("aim");
  const phaseRef = useRef("aim");
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // turn: player | ai
  const [turn, setTurn] = useState("player");
  const turnRef = useRef("player");
  useEffect(() => { turnRef.current = turn; }, [turn]);

  const [groups, setGroups] = useState({ player: null, ai: null });
  const groupsRef = useRef(groups);
  useEffect(() => { groupsRef.current = groups; }, [groups]);

  const [breakDone, setBreakDone] = useState(false);
  const breakDoneRef = useRef(false);
  useEffect(() => { breakDoneRef.current = breakDone; }, [breakDone]);

  const aimRef   = useRef({ x: 1, y: 0 });
  const powerRef = useRef(0);
  const [powerDisplay, setPowerDisplay] = useState(0);
  const [spin, setSpin]   = useState({ side: 0, vertical: 0 });
  const spinRef = useRef(spin);
  useEffect(() => { spinRef.current = spin; }, [spin]);

  const [statusMsg, setStatusMsg] = useState("Açılış vuruşu — nişan al ve geri çek");
  const [foulFlag,  setFoulFlag]  = useState(false);

  // Shot timer
  const [timerSec, setTimerSec]     = useState(TIMER_TOTAL);
  const [timerActive, setTimerActive] = useState(false);
  const timerRef = useRef(null);

  const shotInfoRef = useRef({ firstHit: null, pocketed: [], cueScratched: false });

  const canvasRef = useRef(null);
  const wrapRef   = useRef(null);

  // ── Start timer ──────────────────────────────────────────────
  function startTimer() {
    clearInterval(timerRef.current);
    setTimerSec(TIMER_TOTAL);
    setTimerActive(true);
    let secs = TIMER_TOTAL;
    timerRef.current = setInterval(() => {
      secs -= 1;
      setTimerSec(secs);
      if (secs <= 0) {
        clearInterval(timerRef.current);
        setTimerActive(false);
        // timer expired → foul
        handleTimerFoul();
      }
    }, 1000);
  }
  function stopTimer() {
    clearInterval(timerRef.current);
    setTimerActive(false);
  }
  useEffect(() => () => clearInterval(timerRef.current), []);

  function handleTimerFoul() {
    if (phaseRef.current !== "aim" && phaseRef.current !== "placing") return;
    const cue = ballsRef.current.find(b => b.num === 0);
    if (cue) { cue.x = PLAY_W * 0.25; cue.y = PLAY_H / 2; cue.vx=0; cue.vy=0; cue.pocketed=false; }
    setFoulFlag(true);
    setStatusMsg("ZAMAN DOLDU — Faul! Rakibe top elinde.");
    const who = turnRef.current;
    const nextTurn = who === "player" ? "ai" : "player";
    setTurn(nextTurn); turnRef.current = nextTurn;
    if (nextTurn === "ai" && gameMode === "ai") {
      const pos = AI.pickBallInHandPos(ballsRef.current, groupsRef.current.ai);
      const c2 = ballsRef.current.find(b => b.num === 0);
      c2.x = pos.x; c2.y = pos.y;
      scheduleAIShot();
    } else {
      setPhase("placing"); phaseRef.current = "placing";
      setStatusMsg("Faul! Beyaz topu istediğin yere koy");
      startTimer();
    }
  }

  // ── Canvas render loop ───────────────────────────────────────
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    cvs.width  = R.W;
    cvs.height = R.H;

    let raf, lastT = performance.now();
    function draw(now) {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (phaseRef.current === "shooting") {
        const events = step(ballsRef.current, dt, { friction: tweaks.friction });
        for (const ev of events) {
          if (ev.type === "ballHit" && ev.speed > 30) SFX.ballHit(Math.min(1, ev.speed/1200));
          else if (ev.type === "pocket") {
            SFX.pocket();
            shotInfoRef.current.pocketed.push(ev.ball);
            if (ev.ball === 0) shotInfoRef.current.cueScratched = true;
          }
        }
        if (shotInfoRef.current.firstHit === null) {
          for (const ev of events) {
            if (ev.type === "ballHit") {
              const a = ev.a, b = ev.b;
              if (a === 0) { shotInfoRef.current.firstHit = b; break; }
              if (b === 0) { shotInfoRef.current.firstHit = a; break; }
            }
          }
        }
        if (allStopped(ballsRef.current)) resolveShot();
      }

      ctx.clearRect(0, 0, R.W, R.H);
      R.drawTable(ctx, { feltColor: tweaks.feltColor, woodColor: tweaks.woodColor });
      R.drawBalls(ctx, ballsRef.current, tweaks.ballScale);

      const isPlayerTurn = turnRef.current === "player";
      if ((phaseRef.current === "aim" || phaseRef.current === "charging") && tweaks.showAim && isPlayerTurn) {
        const cue = ballsRef.current.find(b => b.num === 0 && !b.pocketed);
        if (cue) {
          const aim = aimRef.current;
          const pred = predictAim(ballsRef.current, cue, aim.x, aim.y, { maxRailBounces: 1 });
          R.drawAim(ctx, cue, pred.segments, pred.impact);
          const pullback = phaseRef.current === "charging" ? powerRef.current * 60 : 6;
          R.drawCueStick(ctx, cue, aim.x, aim.y, pullback);
        }
      }
      // Show cue stick for 2P mode when AI turn (second player)
      if (gameMode === "2p" && (phaseRef.current === "aim" || phaseRef.current === "charging") && tweaks.showAim && turnRef.current === "ai") {
        const cue = ballsRef.current.find(b => b.num === 0 && !b.pocketed);
        if (cue) {
          const aim = aimRef.current;
          const pred = predictAim(ballsRef.current, cue, aim.x, aim.y, { maxRailBounces: 1 });
          R.drawAim(ctx, cue, pred.segments, pred.impact);
          const pullback = phaseRef.current === "charging" ? powerRef.current * 60 : 6;
          R.drawCueStick(ctx, cue, aim.x, aim.y, pullback);
        }
      }

      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [tweaks.feltColor, tweaks.woodColor, tweaks.ballScale, tweaks.showAim, tweaks.friction, gameMode]);

  // ── Pointer → table coords ───────────────────────────────────
  function evToTable(e) {
    const cvs = canvasRef.current;
    const rect = cvs.getBoundingClientRect();
    const cx = e.clientX ?? e.touches?.[0]?.clientX;
    const cy = e.clientY ?? e.touches?.[0]?.clientY;
    const sx = R.W / rect.width, sy = R.H / rect.height;
    return {
      x: (cx - rect.left) * sx - (R.WOOD + R.RAIL),
      y: (cy - rect.top)  * sy - (R.WOOD + R.RAIL),
    };
  }

  // ── Input wiring ─────────────────────────────────────────────
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    let chargingStart = null;

    function isMyTurn() {
      // In 2P mode both turns are player-controlled
      if (gameMode === "2p") return true;
      return turnRef.current === "player";
    }

    function onPointerMove(e) {
      const p = evToTable(e);
      if (phaseRef.current === "aim") {
        const cue = ballsRef.current.find(b => b.num === 0 && !b.pocketed);
        if (cue) {
          const dx = p.x - cue.x, dy = p.y - cue.y;
          const d = Math.hypot(dx, dy) || 1;
          aimRef.current = { x: dx/d, y: dy/d };
        }
      } else if (phaseRef.current === "charging" && chargingStart) {
        const aim = chargingStart.aim;
        const dx = p.x - chargingStart.x, dy = p.y - chargingStart.y;
        const along = -(dx * aim.x + dy * aim.y);
        const power = clamp(along / 220, 0, 1);
        powerRef.current = power;
        setPowerDisplay(power);
      } else if (phaseRef.current === "placing") {
        const cue = ballsRef.current.find(b => b.num === 0);
        if (!cue) return;
        let nx = clamp(p.x, BALL_R, PLAY_W - BALL_R);
        let ny = clamp(p.y, BALL_R, PLAY_H - BALL_R);
        for (const b of ballsRef.current) {
          if (b === cue || b.pocketed) continue;
          const ddx = nx - b.x, ddy = ny - b.y;
          const d = Math.hypot(ddx, ddy), min = BALL_R*2+1;
          if (d < min && d > 0.01) { nx = b.x + ddx/d*min; ny = b.y + ddy/d*min; }
        }
        cue.x = nx; cue.y = ny;
      }
    }

    function onPointerDown(e) {
      if (!isMyTurn()) return;
      const p = evToTable(e);
      if (phaseRef.current === "placing") {
        const cue = ballsRef.current.find(b => b.num === 0);
        if (!cue) return;
        let nx = clamp(p.x, BALL_R, PLAY_W - BALL_R);
        let ny = clamp(p.y, BALL_R, PLAY_H - BALL_R);
        for (const b of ballsRef.current) {
          if (b === cue || b.pocketed) continue;
          if (Math.hypot(nx-b.x, ny-b.y) < BALL_R*2+0.5) return;
        }
        cue.x = nx; cue.y = ny;
        setPhase("aim"); phaseRef.current = "aim";
        setStatusMsg(gameMode==="2p" ? `${playerNames[turnRef.current]==="OYUNCU 1"||turnRef.current==="player"?"Oyuncu 1":"Oyuncu 2"} — vuruşunu yap` : "Vuruşunu yap");
        startTimer();
      } else if (phaseRef.current === "aim") {
        chargingStart = { x: p.x, y: p.y, aim: { ...aimRef.current } };
        powerRef.current = 0; setPowerDisplay(0);
        setPhase("charging"); phaseRef.current = "charging";
      }
      e.preventDefault();
    }

    function onPointerUp() {
      if (phaseRef.current === "charging") {
        const power = powerRef.current;
        chargingStart = null;
        if (power < 0.06) {
          setPhase("aim"); phaseRef.current = "aim";
          powerRef.current = 0; setPowerDisplay(0);
          return;
        }
        fireShot(power);
      }
    }

    function onKeyDown(e) {
      if (e.code === "Escape") { stopTimer(); onQuit(); return; }
      if (!isMyTurn()) return;
      if (e.code === "Space" && phaseRef.current === "aim") {
        chargingStart = { x: 0, y: 0, aim: { ...aimRef.current } };
        if (!Game._spaceCharge) {
          Game._spaceCharge = setInterval(() => {
            if (phaseRef.current !== "charging") return;
            powerRef.current = Math.min(1, powerRef.current + 0.025);
            setPowerDisplay(powerRef.current);
          }, 30);
        }
        setPhase("charging"); phaseRef.current = "charging";
        e.preventDefault();
      }
    }
    function onKeyUp(e) {
      if (e.code === "Space" && phaseRef.current === "charging") {
        clearInterval(Game._spaceCharge); Game._spaceCharge = null;
        const power = powerRef.current;
        if (power < 0.06) {
          setPhase("aim"); phaseRef.current = "aim";
          powerRef.current = 0; setPowerDisplay(0);
          return;
        }
        fireShot(power);
        e.preventDefault();
      }
    }

    cvs.addEventListener("pointermove", onPointerMove);
    cvs.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup",  onPointerUp);
    window.addEventListener("keydown",    onKeyDown);
    window.addEventListener("keyup",      onKeyUp);
    return () => {
      cvs.removeEventListener("pointermove", onPointerMove);
      cvs.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup",  onPointerUp);
      window.removeEventListener("keydown",    onKeyDown);
      window.removeEventListener("keyup",      onKeyUp);
      if (Game._spaceCharge) { clearInterval(Game._spaceCharge); Game._spaceCharge = null; }
    };
  }, [gameMode]);

  // ── Fire shot ────────────────────────────────────────────────
  function fireShot(power) {
    const cue = ballsRef.current.find(b => b.num === 0 && !b.pocketed);
    if (!cue) return;
    stopTimer();
    SFX.cueStrike(power);
    strikeCueBall(cue, aimRef.current.x, aimRef.current.y, power, spinRef.current);
    setSpin({ side: 0, vertical: 0 });
    shotInfoRef.current = { firstHit: null, pocketed: [], cueScratched: false };
    setPhase("shooting"); phaseRef.current = "shooting";
    powerRef.current = 0; setPowerDisplay(0);
    setFoulFlag(false);
    setStatusMsg(turnRef.current === "player" ? "Atış sürüyor…" : (gameMode==="2p" ? "Atış sürüyor…" : "AI atışı…"));
  }

  // ── Resolve shot ─────────────────────────────────────────────
  function resolveShot() {
    const info   = shotInfoRef.current;
    const balls  = ballsRef.current;
    const who    = turnRef.current;
    const myGroup= groupsRef.current[who];

    const pocketedNums    = info.pocketed.filter(n => n !== 0);
    const solidsPocketed  = pocketedNums.filter(n => n >= 1 && n <= 7);
    const stripesPocketed = pocketedNums.filter(n => n >= 9 && n <= 15);
    const eightPocketed   = pocketedNums.includes(8);

    let foul = false, foulReason = "", switchTurn = true;
    let win = null, winReason = "";

    if (info.cueScratched) { foul = true; foulReason = "Beyaz top deliğe girdi"; }

    if (info.firstHit !== null && !eightPocketed) {
      if (myGroup) {
        const ok = (myGroup==="solid" && info.firstHit>=1 && info.firstHit<=7) ||
                   (myGroup==="stripe" && info.firstHit>=9 && info.firstHit<=15);
        const myRemaining = balls.filter(b => !b.pocketed && (myGroup==="solid"?(b.num>=1&&b.num<=7):(b.num>=9&&b.num<=15))).length;
        if (myRemaining === 0) {
          if (info.firstHit !== 8) { foul = true; foulReason = "Önce 8 numaraya vurmalıydın"; }
        } else if (!ok) {
          foul = true; foulReason = "Önce kendi grubuna vurmalıydın";
        }
      }
    } else if (info.firstHit === null && !info.cueScratched) {
      foul = true; foulReason = "Hiçbir topa vuramadın";
    }

    if (eightPocketed) {
      const myRemaining = balls.filter(b => !b.pocketed && myGroup && (myGroup==="solid"?(b.num>=1&&b.num<=7):(b.num>=9&&b.num<=15))).length;
      if (!myGroup || myRemaining > 0 || info.cueScratched) {
        win = who === "player" ? "ai" : "player";
        winReason = info.cueScratched ? "Beyaz topla birlikte 8'i attın — kaybettin" : "Erken 8 numarayı attın — kaybettin";
      } else {
        win = who;
        winReason = "8 numarayı kurallara uygun cebe attın — KAZANDIN!";
      }
    }

    if (win) {
      setTimeout(() => {
        if (win === "player") SFX.win(); else SFX.lose();
        onWin(win, winReason);
      }, 600);
      return;
    }

    // Assign groups on first legal pocket (not on break)
    if (!groupsRef.current.player && !groupsRef.current.ai && pocketedNums.length > 0 && !foul && breakDoneRef.current) {
      let pickGroup = null;
      if (solidsPocketed.length > 0 && stripesPocketed.length === 0) pickGroup = "solid";
      else if (stripesPocketed.length > 0 && solidsPocketed.length === 0) pickGroup = "stripe";
      else if (solidsPocketed.length > 0 && stripesPocketed.length > 0)
        pickGroup = solidsPocketed.length >= stripesPocketed.length ? "solid" : "stripe";
      if (pickGroup) {
        const other = pickGroup==="solid" ? "stripe" : "solid";
        const ng = { [who]: pickGroup, [who==="player"?"ai":"player"]: other };
        setGroups(ng); groupsRef.current = ng;
      }
    }

    // Same player shoots again if legal pocket
    if (!foul && !eightPocketed) {
      const myG = groupsRef.current[who];
      let legal = false;
      if (!myG) { if (pocketedNums.length > 0) legal = true; }
      else {
        if (myG==="solid"  && solidsPocketed.length  > 0) legal = true;
        if (myG==="stripe" && stripesPocketed.length > 0) legal = true;
      }
      if (legal) switchTurn = false;
    }

    let cueBallInHand = false;
    if (foul) {
      const cue = balls.find(b => b.num === 0);
      if (info.cueScratched && cue) {
        cue.pocketed = false;
        cue.x = PLAY_W * 0.25; cue.y = PLAY_H / 2;
        cue.vx = 0; cue.vy = 0;
      }
      cueBallInHand = true;
      setFoulFlag(true);
      setStatusMsg(`FAUL — ${foulReason}. Rakip beyaz topu koyar.`);
      switchTurn = true;
    }

    setBreakDone(true); breakDoneRef.current = true;

    const nextTurn = switchTurn ? (who==="player" ? "ai" : "player") : who;
    setTurn(nextTurn); turnRef.current = nextTurn;

    const nextIsAI = (nextTurn === "ai" && gameMode === "ai");

    if (cueBallInHand) {
      if (nextIsAI) {
        const pos = AI.pickBallInHandPos(balls, groupsRef.current.ai);
        const cue = balls.find(b => b.num === 0);
        cue.x = pos.x; cue.y = pos.y;
        scheduleAIShot();
      } else {
        setPhase("placing"); phaseRef.current = "placing";
        const msg = gameMode==="2p"
          ? `${nextTurn==="player"?"Oyuncu 1":"Oyuncu 2"} — Beyaz topu koy`
          : "Beyaz topu istediğin yere koy";
        setStatusMsg(msg);
        startTimer();
      }
    } else if (nextIsAI) {
      scheduleAIShot();
    } else {
      setPhase("aim"); phaseRef.current = "aim";
      if (!foul) {
        const turnName = gameMode==="2p"
          ? (nextTurn==="player" ? "Oyuncu 1" : "Oyuncu 2") + " oynuyor"
          : (switchTurn ? "Senin sıran" : "Tekrar oynuyorsun");
        setStatusMsg(turnName);
      }
      startTimer();
    }
  }

  // ── AI shot ──────────────────────────────────────────────────
  function scheduleAIShot() {
    setPhase("ai-thinking"); phaseRef.current = "ai-thinking";
    setStatusMsg("AI düşünüyor…");
    // Add randomized delay based on difficulty (harder = thinks less time but still natural)
    const thinkMs = difficulty==="hard" ? 700 : difficulty==="easy" ? 1200 : 900;
    setTimeout(() => {
      const balls = ballsRef.current;
      const plan = AI.planShot(balls, groupsRef.current.ai, skill);
      const cue = balls.find(b => b.num === 0);
      if (!plan) {
        if (cue) strikeCueBall(cue, -1, 0, 0.35, { side:0, vertical:0 });
      } else {
        aimRef.current = { x: plan.dirX, y: plan.dirY };
        SFX.cueStrike(plan.power);
        strikeCueBall(cue, plan.dirX, plan.dirY, plan.power, { side:0, vertical:0 });
      }
      shotInfoRef.current = { firstHit: null, pocketed: [], cueScratched: false };
      setPhase("shooting"); phaseRef.current = "shooting";
    }, thinkMs);
  }

  // ── Start timer on initial aim phase ─────────────────────────
  useEffect(() => {
    startTimer();
    return () => stopTimer();
  }, []);

  // ── Derived display state ────────────────────────────────────
  const balls         = ballsRef.current;
  const solidsLeft    = balls.filter(b => !b.pocketed && b.num >= 1 && b.num <= 7).map(b=>b.num);
  const stripesLeft   = balls.filter(b => !b.pocketed && b.num >= 9 && b.num <= 15).map(b=>b.num);
  const solidsPkd     = balls.filter(b => b.pocketed && b.num >= 1 && b.num <= 7).map(b=>b.num);
  const stripesPkd    = balls.filter(b => b.pocketed && b.num >= 9 && b.num <= 15).map(b=>b.num);

  const timerShowActive = timerActive && (phase === "aim" || phase === "placing" || phase === "charging");
  const currentIsPlayer = turn === "player" || (gameMode==="2p" && turn==="ai");

  return (
    <div className="game" ref={wrapRef}>
      <Topbar
        turn={turn}
        groups={groups}
        solidsLeft={solidsLeft.length}
        stripesLeft={stripesLeft.length}
        statusMsg={statusMsg}
        foul={foulFlag}
        matchScore={matchScore}
        gameMode={gameMode}
        difficulty={difficulty}
        playerNames={playerNames}
        timerSeconds={timerSec}
        timerActive={timerShowActive}
        onQuit={() => { stopTimer(); onQuit(); }}
      />

      <div className="table-area">
        <div className="canvas-shell" style={{ transform: `scale(${tweaks.tableScale})` }}>
          <canvas ref={canvasRef} className="pool-canvas"/>
          {phase === "placing" && (
            <div className="placing-hint">Beyaz topu yerleştirmek için tıkla</div>
          )}
          {phase === "ai-thinking" && (
            <div className="thinking-indicator">AI düşünüyor…</div>
          )}
          {(phase === "aim" || phase === "charging") && gameMode==="2p" && (
            <div className="thinking-indicator" style={{animation:"none",opacity:0.9}}>
              {turn==="player" ? "Oyuncu 1" : "Oyuncu 2"} oynuyor
            </div>
          )}
        </div>
      </div>

      <SidePanel
        power={powerDisplay}
        spin={spin}
        setSpin={setSpin}
        canControl={currentIsPlayer && (phase==="aim" || phase==="charging")}
      />

      <PocketTray
        side="left"
        label={playerNames.player || "OYUNCU"}
        group={groups.player}
        pocketed={groups.player==="stripe" ? stripesPkd : groups.player==="solid" ? solidsPkd : []}
        active={turn==="player"}
      />
      <PocketTray
        side="right"
        label={playerNames.ai || (gameMode==="2p"?"OYUNCU 2":"AI")}
        group={groups.ai}
        pocketed={groups.ai==="stripe" ? stripesPkd : groups.ai==="solid" ? solidsPkd : []}
        active={turn==="ai"}
      />
    </div>
  );
}

window.PoolApp  = App;
window.PoolGame = Game;
