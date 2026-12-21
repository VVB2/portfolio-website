// Stack Smash: a brick breaker built from my tech stack, one level per job.
(function () {
  'use strict';
  const win = document.getElementById('game');
  if (!win) return;
  const $ = (s) => win.querySelector(s);
  const board = $('.board'), canvas = $('#board'), ctx = canvas.getContext('2d');
  const phone = matchMedia('(max-width: 767px), (max-height: 480px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Logical board size; the canvas is scaled to fit its window.
  const W = 800, H = 560, COLS = 10, BW = 64, BH = 38, GAP = 8, TOP = 64;
  const LEFT = (W - (COLS * BW + (COLS - 1) * GAP)) / 2;
  const PY = H - 46, PH = 14, R = 8;
  const TEAL = '#5fd4d0', AMBER = '#ffb547', RED = '#e5484d', INK = '#071a22';

  // In a pattern: f = a stage from my work, p = a power-up, b = a bug (3 hits), s = a tool I use, . = empty.
  const LEVELS = [
    { job: 'Zeeve', role: 'GitHub Externship, 2022', speed: 360,
      ship: 'Every commit now builds a Docker image, gets scanned and deploys to AWS EKS. I was one of 150 externs picked from 15,000+ applicants.',
      skills: ['gitlab', 'docker', 'aws', 'kubernetes', 'helm', 'git', 'bash', 'linux-tux'],
      pattern: ['..ssssss..', '.fsfsfsfs.', 'sspssfspss', '..ssssss..'],
      stages: [
        ['gitlab', 'GitLab Runner', 'Zeeve: I built the delivery pipelines on GitLab Runners.'],
        ['docker', 'Docker build', 'Each commit builds a Docker image automatically.'],
        ['ui-scan-search', 'Security scan', 'Images are scanned for vulnerabilities before they go anywhere.'],
        ['aws', 'AWS ECR', 'Images that pass are pushed to AWS ECR.'],
        ['kubernetes', 'AWS EKS', 'Then they deploy continuously to AWS EKS clusters, configured with YAML and Helm.']
      ] },
    { job: 'Codeaira', role: 'Quantiphi, internal product', speed: 390,
      ship: 'An AI desktop assistant that lets 2,000+ employees use local LLMs, released for macOS and Windows 80% faster.',
      skills: ['react', 'electron', 'typescript', 'javascript', 'gitlab', 'nodejs', 'apple', 'windows'],
      pattern: ['ssssssssss', 'sfsbfsbfss', 'ssfspsfsfs', '.ssssssss.'],
      stages: [
        ['react', 'React', 'Codeaira is an AI desktop assistant. Its interface is built in React.'],
        ['electron', 'Electron', 'Electron turns it into a desktop app used by 2,000+ employees.'],
        ['ui-lock-keyhole', 'RSA-2048', 'Client and web traffic is protected with 2048-bit RSA encryption.'],
        ['gitlab', 'GitLab CI/CD', 'I designed multi-OS GitLab pipelines that cut build and release time by 80%.'],
        ['apple', 'macOS build', 'Each release builds for macOS.'],
        ['windows', 'Windows build', 'And for Windows, from the same pipeline.']
      ] },
    { job: 'Coinbase', role: 'Quantiphi, client project', speed: 415,
      ship: 'A privacy-safe LLM pipeline that turns real support conversations into training personas.',
      skills: ['python', 'fastapi', 'snowflake', 'redis', 'mysql', 'mongodb', 'dialogflow', 'xlsx'],
      pattern: ['bssssssssb', 'sfsfsfsfsf', 'ssspsfspss', 'ssbssssbss', '..ssssss..'],
      stages: [
        ['xlsx', 'Spreadsheets', 'Coinbase AI education platform: it starts with enterprise conversation datasets in XLS and XLSX.'],
        ['fastapi', 'FastAPI', 'I built asynchronous FastAPI batch endpoints to take them in.'],
        ['ui-shield-check', 'PII redaction', 'Real PII is redacted and replaced with contextual dummy data before any LLM sees it.'],
        ['ui-brain', 'LLM analysis', 'LLMs tag each conversation with sentiment, user mood and topic.'],
        ['snowflake', 'Snowflake', 'The results are stored in Snowflake.'],
        ['dialogflow', 'Dialogflow', 'They power Dialogflow flows with 3 user personas each, for support training.']
      ] },
    { job: 'Google Cloud Next', role: 'Quantiphi, tech showcase', speed: 440,
      ship: 'Enterprise AI agents for three industries, presented live at Google Cloud Next to 1,000+ tech leaders.',
      skills: ['google-cloud', 'dialogflow', 'python', 'firebase', 'terraform', 'github-actions', 'docker', 'kubernetes'],
      pattern: ['ssssssssss', 'sbfsbbsfbs', 'sfspsspsfs', 'ssbsfsbsss', 'ssssssssss'],
      stages: [
        ['google-cloud', 'Vertex AI', 'Google Cloud Next: I built conversational agents with Vertex AI Agents.'],
        ['dialogflow', 'Playbooks', 'Dialogflow Playbooks drive the conversations.'],
        ['ui-brain', 'Multi-turn', 'The agents reason over several turns and keep context through the conversation.'],
        ['ui-building-2', '3 industries', 'Healthcare, insurance and telecom, each with its own agent.'],
        ['ui-megaphone', 'Live demo', 'I presented the workflow live to 1,000+ enterprise tech leaders.']
      ] }
  ];
  const POWERS = [
    { id: 'multi', icon: 'kubernetes', tag: '3 replicas', text: 'Kubernetes scaled the ball to 3 replicas.' },
    { id: 'wide', icon: 'terraform', tag: 'Wider', text: 'Terraform provisioned a wider paddle.' },
    { id: 'slow', icon: 'redis', tag: 'Slow', text: 'Redis cache hit. The ball slows down.' },
    { id: 'net', icon: 'aws', tag: 'Backup', text: 'AWS backup on. The next miss bounces back.' }
  ];

  const images = {};
  const icon = (name) => {
    if (!images[name]) { images[name] = new Image(); images[name].src = 'img/icons/' + name + '.svg'; }
    return images[name];
  };
  LEVELS.forEach((l) => { l.skills.concat(l.stages.map((s) => s[0])).forEach(icon); });
  POWERS.forEach((p) => icon(p.icon));
  icon('ui-bug');

  let level = 0, bricks = [], balls = [], drops = [], bits = [], floats = [];
  let paddle = { x: W / 2, w: 116, target: W / 2, squash: 0 };
  let lives = 3, score = 0, levelScore = 0, best = 0, combo = 0, broken = 0, found = new Set();
  let state = 'intro', last = 0, shake = 0, wide = 0, slow = 0, net = false, banner = null, onGo = startGame, scale = 1;
  let muted = false;
  const keys = {};
  try { best = +localStorage.getItem('stack-smash-best') || 0; muted = localStorage.getItem('stack-smash-muted') === '1'; } catch (e) { /* storage off */ }

  /* Sound: short synth blips, made on the fly */
  let audio = null;
  function beep(freq, dur, type, vol, to) {
    if (muted || !audio) return;
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol || 0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  }
  function wakeAudio() {
    if (!audio && window.AudioContext) audio = new AudioContext();
    if (audio && audio.state === 'suspended') audio.resume();
  }

  /* Levels */
  function build(i) {
    const L = LEVELS[i];
    let f = 0, s = 0, p = i;
    bricks = [];
    L.pattern.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const b = { x: LEFT + c * (BW + GAP), y: TOP + r * (BH + GAP), w: BW, h: BH, kind: ch, hp: 1, flash: 0 };
      if (ch === 'f' && f < L.stages.length) { b.stage = f; b.icon = L.stages[f++][0]; }
      else if (ch === 'p') { b.power = POWERS[p++ % POWERS.length]; b.icon = b.power.icon; }
      else if (ch === 'b') { b.hp = 3; b.icon = 'ui-bug'; }
      else { b.kind = 's'; b.icon = L.skills[s++ % L.skills.length]; }
      bricks.push(b);
    }));
    return f;
  }

  function startGame() { level = 0; score = 0; startLevel(); }
  function startLevel() {
    wakeAudio();
    build(level);
    lives = 3;
    levelScore = score;
    found = new Set();
    broken = 0;
    resetBall();
    hud('Break a glowing brick to see what I did with that stage.');
    run();
  }
  function resetBall() {
    balls = [{ x: paddle.x, y: PY - R, dx: 0, dy: -1, stuck: true, trail: [] }];
    drops = [];
    wide = slow = 0;
    net = false;
    combo = 0;
  }

  /* Physics */
  function speed() { return (LEVELS[level].speed + Math.min(broken * 3, 110)) * (slow > 0 ? 0.62 : 1); }
  function launch() {
    balls.forEach((b) => {
      if (!b.stuck) return;
      b.stuck = false;
      const a = (Math.random() * 0.6 - 0.3);
      b.dx = Math.sin(a);
      b.dy = -Math.cos(a);
      beep(520, 0.09, 'triangle', 0.05, 780);
    });
  }

  function update(dt) {
    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (move) paddle.target += move * 760 * dt;
    paddle.w += ((wide > 0 ? 176 : 116) - paddle.w) * Math.min(1, dt * 10);
    paddle.target = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, paddle.target));
    paddle.x += (paddle.target - paddle.x) * Math.min(1, dt * 22);
    paddle.squash *= Math.pow(0.002, dt);
    wide = Math.max(0, wide - dt);
    slow = Math.max(0, slow - dt);

    const v = speed();
    balls.forEach((b) => {
      if (b.stuck) { b.x = paddle.x; b.y = PY - R; return; }
      b.trail.unshift({ x: b.x, y: b.y });
      b.trail.length = Math.min(b.trail.length, 9);
      const steps = Math.ceil(v * dt / 5);
      for (let i = 0; i < steps && !b.out; i++) stepBall(b, v * dt / steps);
    });
    balls = balls.filter((b) => !b.out);
    if (!balls.length) return loseLife();

    drops.forEach((d) => {
      d.y += 170 * dt;
      if (d.y + 14 > PY && d.y - 14 < PY + PH && Math.abs(d.x - paddle.x) < paddle.w / 2 + 40) { d.got = true; power(d.power); }
    });
    drops = drops.filter((d) => !d.got && d.y < H + 20);

    bits.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt; });
    bits = bits.filter((p) => p.life > 0);
    floats.forEach((f) => { f.y -= 40 * dt; f.life -= dt; });
    floats = floats.filter((f) => f.life > 0);
    bricks.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 5); });
    shake = Math.max(0, shake - dt * 30);
    if (banner && (banner.life -= dt) <= 0) banner = null;
    if (!bricks.length) levelDone();
  }

  function stepBall(b, d) {
    b.x += b.dx * d;
    b.y += b.dy * d;
    if (b.x < R) { b.x = R; b.dx = Math.abs(b.dx); beep(300, 0.04); }
    if (b.x > W - R) { b.x = W - R; b.dx = -Math.abs(b.dx); beep(300, 0.04); }
    if (b.y < R) { b.y = R; b.dy = Math.abs(b.dy); beep(300, 0.04); }
    if (b.dy > 0 && b.y + R >= PY && b.y - R <= PY + PH && Math.abs(b.x - paddle.x) <= paddle.w / 2 + R) {
      const t = Math.max(-1, Math.min(1, (b.x - paddle.x) / (paddle.w / 2)));
      b.dx = Math.sin(t * 1.05);
      b.dy = -Math.cos(t * 1.05);
      b.y = PY - R;
      paddle.squash = 1;
      combo = 0;
      beep(220, 0.07, 'triangle', 0.06, 330);
      return;
    }
    if (b.y - R > H) {
      if (net) { net = false; b.y = H - R; b.dy = -Math.abs(b.dy); say('Saved by the AWS backup.', AMBER); beep(660, 0.2, 'triangle', 0.05, 990); }
      else b.out = true;
      return;
    }
    for (const k of bricks) {
      const nx = Math.max(k.x, Math.min(b.x, k.x + k.w)), ny = Math.max(k.y, Math.min(b.y, k.y + k.h));
      if ((b.x - nx) ** 2 + (b.y - ny) ** 2 > R * R) continue;
      // bounce off the side we came through: the axis with the smaller overlap
      const ox = Math.min(b.x + R - k.x, k.x + k.w - (b.x - R)), oy = Math.min(b.y + R - k.y, k.y + k.h - (b.y - R));
      if (ox < oy) { b.dx = b.x < k.x + k.w / 2 ? -Math.abs(b.dx) : Math.abs(b.dx); }
      else { b.dy = b.y < k.y + k.h / 2 ? -Math.abs(b.dy) : Math.abs(b.dy); }
      hit(k);
      break;
    }
  }

  function hit(k) {
    k.flash = 1;
    if (--k.hp > 0) { beep(160, 0.06, 'sawtooth', 0.04); shake = Math.max(shake, 3); burst(k, RED, 5); return; }
    bricks.splice(bricks.indexOf(k), 1);
    broken++;
    combo++;
    const pts = 100 + (Math.min(combo, 8) - 1) * 50;
    score += pts;
    burst(k, k.kind === 'f' ? TEAL : k.kind === 'p' ? AMBER : k.kind === 'b' ? RED : '#d9ecec', 14);
    shake = Math.max(shake, calm.matches ? 0 : 5);
    beep(440 * Math.pow(1.06, Math.min(combo, 14)), 0.09, 'square', 0.035);
    floats.push({ x: k.x + k.w / 2, y: k.y + 8, text: '+' + pts + (combo > 2 ? '  x' + combo : ''), colour: combo > 2 ? AMBER : '#ffffff', life: 0.9 });
    if (k.kind === 'f') {
      const st = LEVELS[level].stages[k.stage];
      found.add(k.stage);
      floats.push({ x: k.x + k.w / 2, y: k.y + 30, text: st[1], colour: TEAL, life: 1.4, big: true });
      hud(st[2]);
      beep(880, 0.16, 'triangle', 0.05, 1320);
    } else if (k.kind === 'p') {
      drops.push({ x: k.x + k.w / 2, y: k.y + k.h / 2, power: k.power });
    } else if (k.kind === 'b') {
      floats.push({ x: k.x + k.w / 2, y: k.y + 30, text: 'Bug fixed', colour: RED, life: 1.2, big: true });
    }
    $('#g-score').textContent = score;
  }

  function burst(k, colour, n) {
    if (calm.matches) return;
    for (let i = 0; i < n; i++) {
      bits.push({ x: k.x + Math.random() * k.w, y: k.y + Math.random() * k.h, vx: (Math.random() - 0.5) * 360, vy: -Math.random() * 300, life: 0.5 + Math.random() * 0.4, colour: colour });
    }
  }

  function power(p) {
    say(p.text, AMBER);
    beep(523, 0.1, 'triangle', 0.05); setTimeout(() => beep(784, 0.16, 'triangle', 0.05), 90);
    if (p.id === 'wide') wide = 12;
    if (p.id === 'slow') slow = 8;
    if (p.id === 'net') net = true;
    if (p.id === 'multi') {
      launch();
      const extra = [];
      balls.slice(0, 3).forEach((b) => [-0.45, 0.45].forEach((turn) => {
        const a = Math.atan2(b.dx, -b.dy) + turn;
        extra.push({ x: b.x, y: b.y, dx: Math.sin(a), dy: -Math.abs(Math.cos(a)), trail: [] });
      }));
      balls = balls.concat(extra);
    }
  }

  function say(text, colour) { banner = { text: text, colour: colour, life: 2.6 }; }

  function loseLife() {
    lives--;
    shake = calm.matches ? 0 : 12;
    beep(200, 0.35, 'sawtooth', 0.05, 70);
    $('#g-lives').textContent = lives;
    if (lives <= 0) return fail();
    resetBall();
    say('Rollback. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.', RED);
  }

  function fail() {
    score = levelScore;
    state = 'fail';
    overlay('Build failed', LEVELS[level].job, 'All three lives rolled back. This job starts again from a full wall.', 'Retry this job', startLevel);
  }

  function levelDone() {
    const bonus = lives * 250;
    score += bonus;
    saveBest();
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.05), i * 110));
    if (level === LEVELS.length - 1) {
      state = 'end';
      overlay('All four jobs cleared', 'Score ' + score,
        'That is my work from 2022 to 2026: delivery pipelines, a desktop AI app, a privacy-safe LLM pipeline and live AI agents.',
        'Play again', startGame, true);
      return;
    }
    state = 'done';
    overlay('Job ' + (level + 1) + ' of 4 cleared, +' + bonus + ' for lives left', LEVELS[level].job, LEVELS[level].ship,
      'Start the next job', () => { level++; startLevel(); });
  }

  function saveBest() {
    if (score <= best) return;
    best = score;
    try { localStorage.setItem('stack-smash-best', best); } catch (e) { /* storage off */ }
  }

  /* Loop */
  const usable = () => !win.hidden && !document.hidden && (phone.matches || win.classList.contains('active'));
  function run() {
    state = 'run';
    $('#overlay').hidden = true;
    pauseIcon();
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function tick(t) {
    if (state !== 'run') return;
    if (!usable()) return pause();
    const dt = Math.min((t - last) / 1000, 1 / 30);
    last = t;
    update(dt);
    draw(t);
    if (state === 'run') requestAnimationFrame(tick);
  }
  function pause() {
    if (state !== 'run') return;
    state = 'pause';
    overlay('Paused', LEVELS[level].job, 'The ball waits where you left it.', 'Resume', run);
  }
  function pauseIcon() {
    const running = state === 'run';
    $('#g-pause use').setAttribute('href', running ? '#i-pause' : '#i-play');
    $('#g-pause').setAttribute('aria-label', running ? 'Pause' : 'Resume');
    $('#g-pause').disabled = state !== 'run' && state !== 'pause';
  }

  /* Screen */
  function layout() {
    const w = board.clientWidth, h = board.clientHeight;
    if (!w || !h) return;
    scale = Math.min(w / W, h / H);
    const dpr = devicePixelRatio || 1;
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    draw(performance.now());
  }
  new ResizeObserver(layout).observe(board);

  function overlay(kicker, title, text, label, action, withResume) {
    $('#o-kicker').textContent = kicker;
    $('#o-title').textContent = title;
    $('#o-text').textContent = text;
    $('#o-help').hidden = state !== 'pause';
    $('#o-go').textContent = label;
    onGo = action;
    const old = $('#o-resume');
    if (old) old.remove();
    if (withResume) {
      const link = document.querySelector('.icons a[data-pdf]').cloneNode(false);
      link.className = 'btn';
      link.id = 'o-resume';
      link.textContent = 'Open my resume';
      $('#overlay .actions').append(link);
    }
    $('#overlay').hidden = false;
    $('#g-score').textContent = score;
    $('#g-best').textContent = best;
    $('#g-lives').textContent = lives;
    pauseIcon();
    draw(performance.now());
    if (usable()) $('#o-go').focus({ preventScroll: true });
  }

  function hud(fact) {
    const L = LEVELS[level];
    $('#g-job').textContent = L.job;
    $('#g-role').textContent = 'Job ' + (level + 1) + ' of 4. ' + L.role;
    $('#g-stages').replaceChildren(...L.stages.map((s, i) => {
      const li = document.createElement('li'), img = icon(s[0]).cloneNode();
      img.alt = '';
      if (found.has(i)) li.className = 'done';
      li.append(img, s[1]);
      return li;
    }));
    const box = $('#g-fact');
    box.textContent = fact;
    box.classList.remove('new');
    void box.offsetWidth; // restart the highlight
    box.classList.add('new');
    $('#g-score').textContent = score;
    $('#g-best').textContent = best;
    $('#g-lives').textContent = lives;
  }

  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function logo(name, cx, cy, size) {
    const im = icon(name);
    if (!im.complete || !im.naturalWidth) return;
    const k = Math.min(size / im.naturalWidth, size / im.naturalHeight);
    ctx.drawImage(im, cx - im.naturalWidth * k / 2, cy - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
  }

  function draw(t) {
    if (!canvas.width) return;
    const dpr = devicePixelRatio || 1, s = scale * dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // ground: deep night with a faint grid
    const g = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H / 2, W * 0.75);
    g.addColorStop(0, '#0f3340');
    g.addColorStop(1, INK);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.strokeStyle = 'rgba(95, 212, 208, .06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    const pulse = calm.matches ? 0.5 : (Math.sin((t || 0) / 260) + 1) / 2;
    bricks.forEach((k) => {
      ctx.save();
      if (k.kind === 'f' || k.kind === 'p') { ctx.shadowColor = k.kind === 'f' ? TEAL : AMBER; ctx.shadowBlur = 10 + pulse * 12; }
      ctx.fillStyle = k.kind === 'b' ? RED : k.kind === 'p' ? '#fff3dc' : k.kind === 'f' ? '#ffffff' : '#dceaea';
      rr(k.x, k.y, k.w, k.h, 9);
      ctx.fill();
      ctx.restore();
      if (k.kind === 'f' || k.kind === 'p') { ctx.strokeStyle = k.kind === 'f' ? TEAL : AMBER; ctx.lineWidth = 2.5; rr(k.x, k.y, k.w, k.h, 9); ctx.stroke(); }
      if (k.kind === 'b' && k.hp < 3) { // cracks
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(k.x + 10, k.y + 6); ctx.lineTo(k.x + 26, k.y + 20); ctx.lineTo(k.x + 20, k.y + 32);
        if (k.hp < 2) { ctx.moveTo(k.x + 54, k.y + 8); ctx.lineTo(k.x + 40, k.y + 22); ctx.lineTo(k.x + 48, k.y + 34); }
        ctx.stroke();
      }
      logo(k.icon, k.x + k.w / 2, k.y + k.h / 2, 24);
      if (k.flash) { ctx.fillStyle = 'rgba(255,255,255,' + k.flash * 0.8 + ')'; rr(k.x, k.y, k.w, k.h, 9); ctx.fill(); }
    });

    drops.forEach((d) => {
      ctx.save();
      ctx.shadowColor = AMBER; ctx.shadowBlur = 16;
      ctx.fillStyle = AMBER;
      rr(d.x - 52, d.y - 15, 104, 30, 15);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(d.x - 36, d.y, 11, 0, 7); ctx.fill();
      logo(d.power.icon, d.x - 36, d.y, 16);
      ctx.fillStyle = INK;
      ctx.font = '700 14px "Hanken Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.power.tag, d.x - 20, d.y + 1);
    });

    bits.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life * 1.6); ctx.fillStyle = p.colour; ctx.fillRect(p.x, p.y, 5, 5); });
    ctx.globalAlpha = 1;

    if (net) {
      ctx.save();
      ctx.strokeStyle = AMBER; ctx.shadowColor = AMBER; ctx.shadowBlur = 12; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.moveTo(10, H - 6); ctx.lineTo(W - 10, H - 6); ctx.stroke();
      ctx.restore();
    }

    // paddle
    const sq = paddle.squash * 4, pw = paddle.w + sq * 2;
    ctx.save();
    ctx.shadowColor = TEAL; ctx.shadowBlur = 18;
    const pg = ctx.createLinearGradient(0, PY, 0, PY + PH);
    pg.addColorStop(0, '#9ff2ee'); pg.addColorStop(1, '#22a6a6');
    ctx.fillStyle = pg;
    rr(paddle.x - pw / 2, PY + sq / 2, pw, PH - sq / 2, 7);
    ctx.fill();
    ctx.restore();

    balls.forEach((b) => {
      b.trail.forEach((p, i) => {
        ctx.globalAlpha = (1 - i / b.trail.length) * 0.35;
        ctx.fillStyle = slow > 0 ? '#ff6b9a' : TEAL;
        ctx.beginPath(); ctx.arc(p.x, p.y, R * (1 - i / 12), 0, 7); ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = slow > 0 ? '#ff6b9a' : TEAL; ctx.shadowBlur = 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill();
      ctx.restore();
    });

    floats.forEach((f) => {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = f.colour;
      ctx.font = (f.big ? '700 18px' : '700 14px') + ' "Hanken Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // top strip: level, lives and the active power-ups
    ctx.font = '700 15px "Hanken Grotesk", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d7e6e6';
    ctx.fillText(LEVELS[level].job, 22, 30);
    for (let i = 0; i < lives; i++) { ctx.fillStyle = TEAL; rr(W - 40 - i * 34, 25, 26, 9, 4.5); ctx.fill(); }
    ctx.textAlign = 'center';
    const on = [wide > 0 && 'Wider ' + Math.ceil(wide) + 's', slow > 0 && 'Slow ' + Math.ceil(slow) + 's', net && 'Backup on'].filter(Boolean).join('   ');
    if (on) { ctx.fillStyle = AMBER; ctx.fillText(on, W / 2, 30); }

    if (banner) {
      ctx.globalAlpha = Math.min(1, banner.life * 2);
      ctx.font = '700 17px "Hanken Grotesk", sans-serif';
      const bw = ctx.measureText(banner.text).width + 40;
      ctx.fillStyle = 'rgba(7, 26, 34, .85)';
      rr(W / 2 - bw / 2, H - 110, bw, 36, 18); ctx.fill();
      ctx.strokeStyle = banner.colour; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = banner.colour;
      ctx.fillText(banner.text, W / 2, H - 91);
      ctx.globalAlpha = 1;
    }
    if (state === 'run' && balls.some((b) => b.stuck) && Math.floor((t || 0) / 500) % 2 === 0) {
      ctx.font = '600 15px "Hanken Grotesk", sans-serif';
      ctx.fillStyle = 'rgba(215, 230, 230, .8)';
      ctx.fillText('Click, tap or press Space to launch', W / 2, PY - 44);
    }
  }

  /* Controls */
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  document.addEventListener('keydown', (e) => {
    const el = e.target.closest ? e.target : document.body;
    if (!usable() || el.closest('input, textarea')) return;
    if (state === 'run' && KEYS[e.key]) { e.preventDefault(); keys[KEYS[e.key]] = true; }
    else if (state === 'run' && e.key === ' ' && !el.closest('button, a')) { e.preventDefault(); launch(); }
    else if ((e.key === 'p' || e.key === 'P') && (state === 'run' || state === 'pause')) state === 'run' ? pause() : run();
  });
  document.addEventListener('keyup', (e) => { if (KEYS[e.key]) keys[KEYS[e.key]] = false; });
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    paddle.target = (e.clientX - r.left) / r.width * W;
  }
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'run') return;
    aim(e);
    canvas.setPointerCapture(e.pointerId);
    launch();
  });
  $('#o-go').addEventListener('click', () => { wakeAudio(); onGo(); });
  $('#g-pause').addEventListener('click', () => { if (state === 'run') pause(); else if (state === 'pause') run(); });
  const soundButton = $('#g-sound');
  const showSound = () => { soundButton.setAttribute('aria-pressed', String(!muted)); soundButton.setAttribute('aria-label', muted ? 'Sound is off' : 'Sound is on'); };
  soundButton.addEventListener('click', () => {
    muted = !muted;
    showSound();
    try { localStorage.setItem('stack-smash-muted', muted ? '1' : '0'); } catch (e) { /* storage off */ }
  });
  showSound();
  new MutationObserver(() => { if (!usable()) pause(); }).observe(win, { attributes: true, attributeFilter: ['hidden', 'class'] });

  build(0);
  hud('Break a glowing brick to see what I did with that stage.');
  $('#g-job').textContent = 'Stack Smash';
  $('#g-role').textContent = '4 jobs from my resume, 2022 to 2026';
  pauseIcon();

  // Self-check: open index.html?test and read the console.
  if (location.search === '?test') {
    LEVELS.forEach((L, i) => console.assert(build(i) === L.stages.length, 'every stage of ' + L.job + ' has a glowing brick'));
    LEVELS.forEach((L) => L.pattern.forEach((row) => console.assert(row.length === COLS, L.job + ' row ' + row)));
    build(0);
    const k = bricks[0];
    const b = { x: k.x + k.w / 2, y: k.y + k.h + R - 1, dx: 0, dy: -1, trail: [] };
    stepBall(b, 1);
    console.assert(b.dy > 0 && bricks.indexOf(k) === -1, 'a ball hitting a brick from below bounces down and breaks it');
    build(0); score = 0; broken = 0; floats = []; bits = []; found = new Set();
    hud('Break a glowing brick to see what I did with that stage.');
    $('#g-job').textContent = 'Stack Smash';
    window.gameState = () => ({ state, level, balls, bricks, paddle, lives, score, drops });
    window.gameAim = (x) => { paddle.target = x; };
    window.gameStep = (n) => { for (let i = 0; i < n && state === 'run'; i++) update(1 / 60); draw(performance.now()); };
    window.gameLaunch = launch;
    console.log('game self-check done');
  }
})();
