// ui.jsx — Professional 8-Ball Pool UI Components
const { useState: uiUseState, useEffect: uiUseEffect, useRef: uiUseRef, useCallback: uiUseCallback } = React;

// ── Animated balls background ──────────────────────────────────
function MenuBallsCanvas() {
  const ref = uiUseRef(null);
  uiUseEffect(() => {
    const cvs = ref.current;
    if (!cvs) return;
    const resize = () => { cvs.width = cvs.offsetWidth; cvs.height = cvs.offsetHeight; };
    resize();
    window.addEventListener("resize", resize);

    const COLORS = ["#f3c318","#1b4fa3","#c9302a","#4a2a6b","#d96d2a","#1f6b3a","#7a2a1c","#101010","#f3c318","#1b4fa3","#c9302a"];
    const NUMS   = [1,2,3,4,5,6,7,8,9,10,11];
    const balls  = COLORS.map((color, i) => ({
      x: 80 + Math.random() * (cvs.width - 160),
      y: 80 + Math.random() * (cvs.height - 160),
      vx: (Math.random() - 0.5) * 55,
      vy: (Math.random() - 0.5) * 55,
      r: 22 + Math.random() * 10,
      color, num: NUMS[i],
      stripe: i >= 8,
    }));

    const ctx = cvs.getContext("2d");
    let raf;
    let last = performance.now();

    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, cvs.width, cvs.height);

      for (const b of balls) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x - b.r < 0)          { b.x = b.r;            b.vx = Math.abs(b.vx); }
        if (b.x + b.r > cvs.width)   { b.x = cvs.width-b.r;  b.vx = -Math.abs(b.vx); }
        if (b.y - b.r < 0)          { b.y = b.r;            b.vy = Math.abs(b.vy); }
        if (b.y + b.r > cvs.height)  { b.y = cvs.height-b.r; b.vy = -Math.abs(b.vy); }

        ctx.save();
        ctx.globalAlpha = 0.18;
        // shadow
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.beginPath();
        ctx.ellipse(b.x+2, b.y+4, b.r*0.95, b.r*0.48, 0, 0, Math.PI*2);
        ctx.fill();
        // ball body
        ctx.globalAlpha = 0.22;
        const g = ctx.createRadialGradient(b.x-b.r*0.38, b.y-b.r*0.45, b.r*0.08, b.x, b.y, b.r*1.1);
        if (b.num === 8) {
          g.addColorStop(0, "#888"); g.addColorStop(0.45, "#1a1a1a"); g.addColorStop(1, "#000");
        } else if (b.stripe) {
          g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#eee"); g.addColorStop(1, "#999");
        } else {
          g.addColorStop(0, lightenHex(b.color, 1.5)); g.addColorStop(0.45, b.color); g.addColorStop(1, darkenHex(b.color, 0.4));
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI*2);
        ctx.fill();
        // stripe band
        if (b.stripe) {
          ctx.globalAlpha = 0.22;
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI*2);
          ctx.clip();
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x - b.r, b.y - b.r*0.44, b.r*2, b.r*0.88);
          ctx.restore();
        }
        // specular
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(b.x-b.r*0.4, b.y-b.r*0.44, b.r*0.28, b.r*0.16, -0.4, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="menu-balls-canvas" />;
}

function lightenHex(hex, f) { return shadeHex(hex, f); }
function darkenHex(hex, f)  { return shadeHex(hex, f); }
function shadeHex(hex, f) {
  let h = hex.replace("#","");
  if (h.length===3) h=h.split("").map(c=>c+c).join("");
  const r=Math.max(0,Math.min(255,Math.round(parseInt(h.slice(0,2),16)*f)));
  const g=Math.max(0,Math.min(255,Math.round(parseInt(h.slice(2,4),16)*f)));
  const b=Math.max(0,Math.min(255,Math.round(parseInt(h.slice(4,6),16)*f)));
  return "#"+[r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
}

// ── Brand logo SVG ─────────────────────────────────────────────
function BrandMark() {
  return (
    <svg viewBox="0 0 90 90" width="80" height="80">
      <defs>
        <radialGradient id="cueBallG" cx="0.35" cy="0.32" r="0.7">
          <stop offset="0" stopColor="#fff"/>
          <stop offset="0.6" stopColor="#efebda"/>
          <stop offset="1" stopColor="#7a7565"/>
        </radialGradient>
        <radialGradient id="eightBallG" cx="0.35" cy="0.32" r="0.7">
          <stop offset="0" stopColor="#5a5a5a"/>
          <stop offset="0.5" stopColor="#1a1a1a"/>
          <stop offset="1" stopColor="#000"/>
        </radialGradient>
        <filter id="ballGlow">
          <feGaussianBlur stdDeviation="3" result="blur"/>
          <feComposite in="SourceGraphic" in2="blur" operator="over"/>
        </filter>
      </defs>
      <circle cx="30" cy="50" r="24" fill="url(#cueBallG)" filter="url(#ballGlow)"/>
      <circle cx="58" cy="40" r="24" fill="url(#eightBallG)" filter="url(#ballGlow)"/>
      <circle cx="58" cy="40" r="9" fill="#fafaf3"/>
      <text x="58" y="44.5" textAnchor="middle" fontFamily="ui-sans-serif" fontWeight="800" fontSize="12" fill="#111">8</text>
    </svg>
  );
}

// ── Stars component ────────────────────────────────────────────
function Stars({ count, total=3 }) {
  return (
    <div className="diff-stars">
      {Array.from({length: total}, (_,i) => (
        <svg key={i} className={"diff-star" + (i < count ? " on" : "")} viewBox="0 0 14 14">
          <polygon points="7,1 8.8,5.4 13.5,5.8 10,9 11.1,13.7 7,11.2 2.9,13.7 4,9 0.5,5.8 5.2,5.4"
            fill={i < count ? "#d6a536" : "rgba(255,255,255,0.25)"}/>
        </svg>
      ))}
    </div>
  );
}

// ── Menu Screen ────────────────────────────────────────────────
function MenuScreen({ onStartAI, onStart2P }) {
  const [sub, setSub] = uiUseState("main"); // main | difficulty | rules
  const [diff, setDiff] = uiUseState("medium");

  return (
    <div className="menu-screen">
      <div className="menu-bg"/>
      <MenuBallsCanvas/>
      <div className="menu-vignette"/>

      {sub === "main" && (
        <div className="menu-content screen-enter">
          <div className="brand">
            <div className="brand-mark"><BrandMark/></div>
            <h1>BİLARDO</h1>
            <p className="tagline">8 Ball · Klasik Salon</p>
          </div>

          <div className="mode-buttons">
            <button className="mode-btn" onClick={() => setSub("difficulty")}>
              <svg className="mode-btn-icon" viewBox="0 0 52 52">
                <circle cx="22" cy="30" r="16" fill="#1d6b3a" opacity="0.4"/>
                <circle cx="22" cy="30" r="14" fill="none" stroke="#2a8a4a" strokeWidth="1.5"/>
                <circle cx="22" cy="30" r="6" fill="#1f6b3a" stroke="rgba(255,255,255,0.3)" strokeWidth="0.5"/>
                <text x="22" y="33.5" textAnchor="middle" fill="white" fontSize="9" fontWeight="700" fontFamily="ui-sans-serif">AI</text>
                <circle cx="36" cy="20" r="12" fill="#101010" opacity="0.9"/>
                <circle cx="36" cy="20" r="5" fill="#fafaf3"/>
                <text x="36" y="23.5" textAnchor="middle" fill="#111" fontSize="8" fontWeight="800" fontFamily="ui-sans-serif">8</text>
              </svg>
              <div className="mode-btn-title">VS AI</div>
              <div className="mode-btn-sub">Yapay Zekaya Karşı</div>
            </button>

            <button className="mode-btn" onClick={() => onStart2P()}>
              <svg className="mode-btn-icon" viewBox="0 0 52 52">
                <circle cx="16" cy="30" r="13" fill="#1b4fa3" opacity="0.85"/>
                <circle cx="16" cy="30" r="5" fill="#fafaf3"/>
                <text x="16" y="33.5" textAnchor="middle" fill="#111" fontSize="8" fontWeight="700" fontFamily="ui-sans-serif">1</text>
                <circle cx="36" cy="30" r="13" fill="#c9302a" opacity="0.85"/>
                <circle cx="36" cy="30" r="5" fill="#fafaf3"/>
                <text x="36" y="33.5" textAnchor="middle" fill="#111" fontSize="8" fontWeight="700" fontFamily="ui-sans-serif">2</text>
              </svg>
              <div className="mode-btn-title">2 OYUNCU</div>
              <div className="mode-btn-sub">Aynı Ekranda</div>
            </button>
          </div>

          <div className="menu-nav">
            <button className="menu-nav-btn" onClick={() => setSub("rules")}>Nasıl Oynanır?</button>
            <button className="menu-nav-btn" onClick={() => window.parent.postMessage({type:'__activate_edit_mode'},'*')}>Ayarlar</button>
          </div>

          <div className="menu-hint" style={{fontSize:12,color:'var(--ink-soft)',lineHeight:1.9,textAlign:'center'}}>
            <div><kbd>Fare</kbd> nişan al · <kbd>Basılı tut + geri çek</kbd> güç · <kbd>Bırak</kbd> vur</div>
            <div>Veya <kbd>Space</kbd> bas ve bırak · <kbd>Esc</kbd> menüye dön</div>
          </div>
        </div>
      )}

      {sub === "difficulty" && (
        <div className="diff-screen screen-enter">
          <div className="screen-title">Zorluk Seç</div>
          <div className="diff-cards">
            {[
              { id:"easy",   label:"KOLAY",  stars:1, desc:"Yeni başlayanlar için.\nAI çok hata yapar." },
              { id:"medium", label:"ORTA",   stars:2, desc:"Dengeli bir mücadele.\nAI ara sıra hata yapar." },
              { id:"hard",   label:"ZOR",    stars:3, desc:"Deneyimliler için.\nAI neredeyse hatasız oynar." },
            ].map(d => (
              <div key={d.id} className={"diff-card" + (diff===d.id ? " selected" : "")} onClick={() => setDiff(d.id)}>
                <Stars count={d.stars}/>
                <div className="diff-name">{d.label}</div>
                <div className="diff-desc">{d.desc.split("\n").map((l,i)=><div key={i}>{l}</div>)}</div>
              </div>
            ))}
          </div>
          <div className="diff-actions">
            <button className="btn-primary" onClick={() => onStartAI(diff)}>
              <span>OYNA</span>
              <span className="btn-sub">AI'ya karşı — {diff==="easy"?"Kolay":diff==="medium"?"Orta":"Zor"}</span>
            </button>
            <button className="btn-ghost" onClick={() => setSub("main")}>Geri</button>
          </div>
        </div>
      )}

      {sub === "rules" && (
        <div className="rules-screen screen-enter">
          <div className="screen-title">Nasıl Oynanır?</div>
          <div className="rules-card">
            <h3>Temel Kurallar</h3>
            <ul>
              <li>Açılış vuruşunda 8'i cebe atmak otomatik kazandırmaz — top yeniden dizilir</li>
              <li>İlk cebe atılan topun türü (solid 1–7 veya stripe 9–15) senin grubunu belirler</li>
              <li>Her vuruşta önce kendi grubundan birine vurmalısın — yoksa faul</li>
              <li>Beyaz topu cebe atarsan faul → rakibe "top elinde" hakkı</li>
              <li>Kendi grubundaki tüm topları ceple, ardından 8'i at → kazanırsın</li>
              <li>8'i sırası gelmeden veya beyazla birlikte atarsan kaybedersin</li>
            </ul>
          </div>
          <div className="rules-card">
            <h3>Kontroller</h3>
            <ul>
              <li><strong>Nişan:</strong> Fareyi hareket ettir — uyum çizgisi gösterir</li>
              <li><strong>Güç:</strong> Tıkla ve geri çek (uzak = güçlü) veya Space basılı tut</li>
              <li><strong>Spin:</strong> Sağ paneldeki beyaz topa tıkla (üst/alt/sol/sağ)</li>
              <li><strong>Top koy:</strong> Faul sonrası tıkla → topu yerleştir → tekrar tıkla</li>
              <li><strong>Esc:</strong> Menüye dön</li>
            </ul>
          </div>
          <button className="btn-ghost" onClick={() => setSub("main")}>Ana Menüye Dön</button>
        </div>
      )}
    </div>
  );
}

// ── Game Over Screen ───────────────────────────────────────────
function GameOverScreen({ winner, reason, matchScore, gameMode, playerNames, onRestart, onMenu }) {
  const isWin = winner === "player" || winner === "p1";
  const winnerName = playerNames[winner] || (isWin ? "OYUNCU" : "AI");
  return (
    <div className="gameover-screen">
      <div className="menu-bg"><div className="menu-vignette"/></div>
      <div className="gameover-card screen-enter">
        <div className={"result-label " + (isWin ? "win" : "lose")}>
          {isWin ? "KAZANDIN!" : gameMode === "2p" ? `${winnerName} KAZANDI!` : "KAYBETTİN"}
        </div>

        {isWin ? (
          <svg viewBox="0 0 100 100" width="110" height="110">
            <defs>
              <radialGradient id="trophyG2" cx="0.4" cy="0.3" r="0.7">
                <stop offset="0" stopColor="#ffe78a"/>
                <stop offset="0.6" stopColor="#d6a536"/>
                <stop offset="1" stopColor="#7a5818"/>
              </radialGradient>
            </defs>
            <path d="M 30 20 L 70 20 L 68 50 Q 50 65 32 50 Z" fill="url(#trophyG2)"/>
            <rect x="44" y="62" width="12" height="14" fill="url(#trophyG2)"/>
            <rect x="36" y="76" width="28" height="6" rx="2" fill="url(#trophyG2)"/>
            <path d="M 30 25 Q 18 30 22 45 Q 26 50 32 48" fill="none" stroke="#d6a536" strokeWidth="4"/>
            <path d="M 70 25 Q 82 30 78 45 Q 74 50 68 48" fill="none" stroke="#d6a536" strokeWidth="4"/>
          </svg>
        ) : (
          <svg viewBox="0 0 100 100" width="110" height="110">
            <defs>
              <radialGradient id="eight3" cx="0.35" cy="0.3" r="0.7">
                <stop offset="0" stopColor="#5a5a5a"/>
                <stop offset="0.5" stopColor="#1a1a1a"/>
                <stop offset="1" stopColor="#000"/>
              </radialGradient>
            </defs>
            <circle cx="50" cy="55" r="34" fill="url(#eight3)"/>
            <circle cx="50" cy="55" r="13" fill="#fafaf3"/>
            <text x="50" y="61" textAnchor="middle" fontFamily="ui-sans-serif" fontWeight="800" fontSize="18" fill="#111">8</text>
          </svg>
        )}

        <div className="result-reason">{reason}</div>

        {matchScore && (
          <div className="match-score-display">
            <div className="ms-player">
              <div className="ms-name">{playerNames.player || "OYUNCU"}</div>
              <div className="ms-score">{matchScore.player}</div>
            </div>
            <div className="ms-sep">–</div>
            <div className="ms-player">
              <div className="ms-name">{playerNames.ai || (gameMode==="2p" ? "OYUNCU 2" : "AI")}</div>
              <div className="ms-score">{matchScore.ai}</div>
            </div>
          </div>
        )}

        <div className="gameover-buttons">
          <button className="btn-primary" onClick={onRestart}>Tekrar Oyna</button>
          <button className="btn-ghost" onClick={onMenu}>Ana Menü</button>
        </div>
      </div>
    </div>
  );
}

// ── Shot Timer ─────────────────────────────────────────────────
function ShotTimer({ seconds, total = 45, active }) {
  const radius = 11;
  const circ = 2 * Math.PI * radius;
  const ratio = Math.max(0, seconds / total);
  const offset = circ * (1 - ratio);
  const danger = seconds <= 10 && active;
  const cls = "shot-timer" + (active ? " active" : "") + (danger ? " danger" : "");
  return (
    <div className={cls}>
      <svg className="timer-ring" viewBox="0 0 28 28">
        <circle className="timer-ring-bg" cx="14" cy="14" r={radius}/>
        <circle className="timer-ring-fg" cx="14" cy="14" r={radius}
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{stroke: danger ? "#ff6b4a" : active ? "var(--accent)" : "rgba(255,255,255,0.2)"}}/>
      </svg>
      <span style={{fontVariantNumeric:"tabular-nums"}}>{active ? seconds : "–"}</span>
    </div>
  );
}

// ── Topbar ─────────────────────────────────────────────────────
function Topbar({ turn, groups, solidsLeft, stripesLeft, statusMsg, foul, matchScore, gameMode, difficulty, playerNames, timerSeconds, timerActive, onQuit }) {
  const p1name = playerNames?.player || "OYUNCU";
  const p2name = gameMode === "2p" ? (playerNames?.ai || "OYUNCU 2") : "AI";
  const p1active = turn === "player";
  const p2active = turn === "ai";

  return (
    <div className="topbar">
      <div className={"player-card left"} data-active={p1active}>
        <div className="player-name">{p1name}</div>
        <div className="player-meta">
          {groups.player ? (
            <span className="group-pill" data-group={groups.player}>
              {groups.player === "solid" ? "SOLID 1–7" : "STRIPE 9–15"}
            </span>
          ) : <span className="group-pill open">AÇIK MASA</span>}
          <span className="balls-left">
            {groups.player === "stripe" ? stripesLeft : groups.player === "solid" ? solidsLeft : (solidsLeft+stripesLeft)} top
          </span>
          {matchScore && <span className="match-frames">Skor: <span>{matchScore.player}</span></span>}
        </div>
      </div>

      <div className="topbar-center">
        <div className="status-msg" data-foul={foul}>{statusMsg}</div>
        <div className="topbar-center-btns">
          <ShotTimer seconds={timerSeconds} active={timerActive} total={45}/>
          <button className="quit-btn" onClick={onQuit}>Çıkış</button>
        </div>
      </div>

      <div className={"player-card right"} data-active={p2active}>
        <div className="player-name">
          {p2name}
          {gameMode === "ai" && difficulty && (
            <span className={"diff-badge " + difficulty} style={{marginLeft:8}}>
              {difficulty==="easy"?"Kolay":difficulty==="medium"?"Orta":"Zor"}
            </span>
          )}
        </div>
        <div className="player-meta">
          {groups.ai ? (
            <span className="group-pill" data-group={groups.ai}>
              {groups.ai === "solid" ? "SOLID 1–7" : "STRIPE 9–15"}
            </span>
          ) : <span className="group-pill open">AÇIK MASA</span>}
          <span className="balls-left">
            {groups.ai === "stripe" ? stripesLeft : groups.ai === "solid" ? solidsLeft : (solidsLeft+stripesLeft)} top
          </span>
          {matchScore && <span className="match-frames">Skor: <span>{matchScore.ai}</span></span>}
        </div>
      </div>
    </div>
  );
}

// ── Side panel: power bar + spin ───────────────────────────────
function SidePanel({ power, spin, setSpin, canControl }) {
  return (
    <div className="side-panel">
      <div className="power-block">
        <div className="power-label">GÜÇ</div>
        <div className="power-track">
          <div className="power-fill" style={{ height: `${Math.round(power * 100)}%`, background: powerGradient(power) }} />
          <div className="power-ticks">
            {[0.25, 0.5, 0.75].map((t,i) => <div key={i} className="power-tick" style={{ bottom: `${t*100}%` }}/>)}
          </div>
        </div>
        <div className="power-value">{Math.round(power * 100)}</div>
      </div>
      <SpinControl spin={spin} setSpin={setSpin} disabled={!canControl}/>
    </div>
  );
}

function powerGradient(p) {
  if (p < 0.5) {
    const t = p / 0.5;
    return `linear-gradient(to top, #2e8a3e, ${lerpColor("#2e8a3e","#e6c437",t)})`;
  }
  const t = (p-0.5)/0.5;
  return `linear-gradient(to top, #2e8a3e, #e6c437, ${lerpColor("#e6c437","#cc3322",t)})`;
}
function lerpColor(a, b, t) {
  const pa=parseInt(a.slice(1),16), pb=parseInt(b.slice(1),16);
  const ar=(pa>>16)&255, ag=(pa>>8)&255, ab=pa&255;
  const br=(pb>>16)&255, bg=(pb>>8)&255, bb=pb&255;
  return "#"+[Math.round(ar+(br-ar)*t), Math.round(ag+(bg-ag)*t), Math.round(ab+(bb-ab)*t)].map(v=>v.toString(16).padStart(2,"0")).join("");
}

function SpinControl({ spin, setSpin, disabled }) {
  const ref = uiUseRef(null);
  function setFromEv(e) {
    if (disabled) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = e.clientX - (rect.left + rect.width / 2);
    const cy = e.clientY - (rect.top + rect.height / 2);
    const max = rect.width / 2 - 8;
    let nx = cx / max, ny = cy / max;
    const d = Math.hypot(nx, ny);
    if (d > 1) { nx /= d; ny /= d; }
    setSpin({ side: nx, vertical: -ny });
  }
  function onDown(e) {
    setFromEv(e);
    window.addEventListener("pointermove", setFromEv);
    window.addEventListener("pointerup", onUp);
  }
  function onUp() {
    window.removeEventListener("pointermove", setFromEv);
    window.removeEventListener("pointerup", onUp);
  }
  const dotX = 50 + spin.side * 32;
  const dotY = 50 - spin.vertical * 32;
  return (
    <div className="spin-block">
      <div className="spin-label">SPİN</div>
      <div className={"spin-ball" + (disabled ? " disabled" : "")} ref={ref} onPointerDown={onDown}>
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <defs>
            <radialGradient id="spinBG2" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#fff"/>
              <stop offset="0.6" stopColor="#e6e3d3"/>
              <stop offset="1" stopColor="#6f6a5a"/>
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="46" fill="url(#spinBG2)" stroke="rgba(0,0,0,0.25)" strokeWidth="1"/>
          <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(0,0,0,0.1)" strokeWidth="0.6"/>
          <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(0,0,0,0.1)" strokeWidth="0.6"/>
          <circle cx={dotX} cy={dotY} r="7" fill="#c2272d" stroke="#fff" strokeWidth="1.5"/>
        </svg>
      </div>
      <div className="spin-readout">
        {spin.side===0 && spin.vertical===0 ? "Merkez" : (
          <span>
            {spin.vertical>0.1?"Üst ":spin.vertical<-0.1?"Alt ":""}
            {spin.side>0.1?"Sağ":spin.side<-0.1?"Sol":""}
          </span>
        )}
      </div>
    </div>
  );
}

// ── PocketTray ─────────────────────────────────────────────────
function PocketTray({ side, label, group, pocketed, active }) {
  const sorted = [...pocketed].sort((a,b)=>a-b);
  const arr = Array.from({length:7}, (_,i) => sorted[i] || null);
  return (
    <div className={"pocket-tray " + side + (active ? " active" : "")}>
      <div className="tray-label">{label}</div>
      <div className="tray-balls">
        {arr.map((n,i) => (
          <div key={i} className="tray-slot">
            {n ? <MiniBall num={n}/> : <div className="tray-empty"/>}
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBall({ num }) {
  const colors = window.PoolPhysics.BALL_COLORS;
  const isStripe = num >= 9 && num <= 15;
  const color = colors[num];
  return (
    <div className="mini-ball" title={"#"+num}>
      <svg viewBox="0 0 30 30" width="100%" height="100%">
        <defs>
          <radialGradient id={`mbg${num}`} cx="0.35" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#fff"/>
            <stop offset="0.55" stopColor={isStripe ? "#efece0" : color}/>
            <stop offset="1" stopColor="#3a3528"/>
          </radialGradient>
        </defs>
        <circle cx="15" cy="15" r="13" fill={isStripe ? "#fafaf3" : `url(#mbg${num})`}/>
        {isStripe && <rect x="2" y="9" width="26" height="12" fill={color}/>}
        <circle cx="15" cy="15" r="5.5" fill="#fafaf3"/>
        <text x="15" y="17.6" textAnchor="middle" fontFamily="ui-sans-serif" fontWeight="700" fontSize="7" fill="#111">{num}</text>
      </svg>
    </div>
  );
}

// ── TweaksUI ───────────────────────────────────────────────────
function TweaksUI({ tweaks, setTweak }) {
  return (
    <window.TweaksPanel title="Ayarlar">
      <window.TweakSection title="Masa">
        <window.TweakColor label="Çuha rengi" value={tweaks.feltColor}
          options={["#1d6b3a","#175583","#7a1d2a","#1a1a22"]}
          onChange={v => setTweak("feltColor",v)}/>
        <window.TweakColor label="Ahşap rengi" value={tweaks.woodColor}
          options={["#3a2316","#1f1410","#5a3a22","#241814"]}
          onChange={v => setTweak("woodColor",v)}/>
        <window.TweakSlider label="Masa boyutu" value={tweaks.tableScale}
          min={0.7} max={1.15} step={0.01} onChange={v => setTweak("tableScale",v)}/>
      </window.TweakSection>
      <window.TweakSection title="Fizik">
        <window.TweakSlider label="Top boyutu" value={tweaks.ballScale}
          min={0.85} max={1.2} step={0.01} onChange={v => setTweak("ballScale",v)}/>
        <window.TweakSlider label="Sürtünme" value={tweaks.friction}
          min={0.25} max={1.2} step={0.02} onChange={v => setTweak("friction",v)}/>
      </window.TweakSection>
      <window.TweakSection title="Yardım">
        <window.TweakToggle label="Nişan çizgisi" value={tweaks.showAim}
          onChange={v => setTweak("showAim",v)}/>
        <window.TweakToggle label="Sessiz" value={tweaks.muted}
          onChange={v => setTweak("muted",v)}/>
      </window.TweakSection>
    </window.TweaksPanel>
  );
}

Object.assign(window, {
  MenuScreen, GameOverScreen, Topbar, SidePanel, SpinControl, PocketTray, MiniBall, TweaksUI, ShotTimer,
});
