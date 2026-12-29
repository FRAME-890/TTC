// ==========================================================
//  random.js — สุ่มเลขที่ (วงล้อ / เป็ดลอยน้ำ / กล่องสุ่ม)
//  เลือกผู้ชนะก่อน (ตามที่แอดมินล็อกไว้ ถ้าไม่มีจึงสุ่มด้วย crypto)
//  แล้วแอนิเมชันค่อยวิ่งไปหา
// ==========================================================
const rnd = {
    source: 'names', style: 'wheel',
    students: [], excluded: new Set(), picked: [], removed: new Set(), winner: null,
    busy: false, run: 0, angle: 0
};
const RND_COLORS = ['#cfe6fa', '#e1ddfa', '#cdf0e6', '#fdf3cf', '#ffd9e2', '#d2f0f3'];
const el = id => document.getElementById(id);

// จำนวนเต็มสุ่ม 0..n-1 แบบไม่เอนเอียง
function randInt(n) {
    const limit = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
}
function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

// คนที่แอดมินล็อกไว้ได้ก่อน / ไม่มีล็อก (หรือคนที่ล็อกไม่อยู่ในกอง) จะสุ่มปกติ
// อ่านใหม่ทุกครั้งที่สุ่ม แอดมินเปลี่ยนแล้วมีผลทันที
async function pickWinner(pool) {
    let locked = [];
    try {
        const { data } = await _supabase.from('random_lock').select('student_ids').eq('id', 1).maybeSingle();
        locked = ((data && data.student_ids) || []).map(String);
    } catch (e) { /* อ่านไม่ได้ให้สุ่มปกติ */ }
    const hit = pool.filter(p => locked.includes(p.key));
    const from = hit.length ? hit : pool;
    return from[randInt(from.length)];
}

async function initRandom() {
    setRandomStyle(rnd.style);
    setRandomSource(rnd.source);
    el('rnd-names').innerHTML = '<span class="text-xs muted">กำลังโหลดรายชื่อ...</span>';
    const { data, error } = await _supabase.from('settings').select('*');
    if (error) return showAlert('โหลดรายชื่อไม่สำเร็จ', dbErrorText(error), 'error');
    rnd.students = (data || []).slice().sort((a, b) =>
        String(a.student_id).localeCompare(String(b.student_id), 'th', { numeric: true }));
    renderRandomNames();
    renderRandomStage();
}

function setRandomSource(source) {
    if (rnd.busy) return;
    const changed = rnd.source !== source;
    rnd.source = source;
    el('rnd-src-names').className = source === 'names' ? 'on' : '';
    el('rnd-src-count').className = source === 'count' ? 'on' : '';
    el('rnd-names-box').classList.toggle('hidden', source !== 'names');
    el('rnd-count-box').classList.toggle('hidden', source !== 'count');
    if (changed) { rnd.picked = []; rnd.removed.clear(); }
    renderRandomStage();
}

function setRandomStyle(style) {
    if (rnd.busy) return;
    rnd.style = style;
    ['wheel', 'duck', 'box'].forEach(s => { el(`rnd-style-${s}`).className = s === style ? 'on' : ''; });
    renderRandomStage();
}

function renderRandomNames() {
    el('rnd-names').innerHTML = rnd.students.length === 0
        ? '<span class="text-xs muted">ยังไม่มีรายชื่อในระบบ</span>'
        : rnd.students.map((s, i) => `<button class="name-chip ${rnd.excluded.has(String(s.student_id)) ? 'off' : ''}" onclick="toggleRandomName(${i})">
            <b class="gold">${esc(s.student_id)}</b> ${esc(s.name)}</button>`).join('');
}

function toggleRandomName(i) {
    if (rnd.busy) return;
    const id = String(rnd.students[i].student_id);
    rnd.excluded.has(id) ? rnd.excluded.delete(id) : rnd.excluded.add(id);
    renderRandomNames();
    renderRandomStage();
}

function randomAll() {
    if (rnd.source === 'names') {
        return rnd.students
            .filter(s => !rnd.excluded.has(String(s.student_id)))
            .map(s => ({ key: String(s.student_id), no: String(s.student_id), name: s.name || '' }));
    }
    const n = Math.min(Math.max(parseInt(el('rnd-count').value) || 30, 2), 200);
    el('rnd-count').value = n;
    return Array.from({ length: n }, (_, i) => ({ key: String(i + 1), no: String(i + 1), name: '' }));
}

function randomPool() {
    return randomAll().filter(p => !rnd.removed.has(p.key));
}

const shortLabel = p => (p.name ? p.name.split(/\s+/)[0] : p.no);

function renderRandomStage() {
    if (rnd.busy) return;
    const pool = randomPool();
    el('rnd-left').innerText = `เหลือให้สุ่ม ${pool.length} คน`;
    el('rnd-history').innerHTML = rnd.picked.length === 0
        ? '<span class="text-[11px] faint">ยังไม่มี</span>'
        : rnd.picked.map((p, i) => {
            const label = `${i + 1}. ${esc(p.no)}${p.name ? ' ' + esc(shortLabel(p)) : ''}`;
            return rnd.removed.has(p.key)
                ? `<button class="chip chip-danger" style="text-decoration:line-through" title="ใส่กลับ" onclick="restoreRandom(${i})">${label}</button>`
                : `<span class="chip chip-gold">${label}</span>`;
        }).join('');
    el('rnd-go').disabled = pool.length === 0;
    el('rnd-go').classList.toggle('hidden', rnd.style === 'box');

    const stage = el('rnd-stage');
    if (pool.length === 0) { stage.innerHTML = '<div class="empty">ไม่มีคนให้สุ่มแล้ว กด "เริ่มใหม่" หรือเลือกรายชื่อเพิ่ม</div>'; return; }

    if (rnd.style === 'wheel') {
        stage.innerHTML = '<div class="wheel-box"><div class="wheel-pin"></div><canvas id="rnd-wheel" width="840" height="840"></canvas><button type="button" class="wheel-hub" onclick="startRandom()" aria-label="หมุนวงล้อ"></button></div>';
        drawWheel(pool, rnd.angle);
    } else if (rnd.style === 'duck') {
        buildPond(shuffled(pool));
    } else {
        const boxes = Math.min(pool.length, 18);
        stage.innerHTML = `<p class="text-xs muted mb-4">แตะกล่องที่ชอบเพื่อเปิด</p><div class="gift-grid">${
            Array.from({ length: boxes }, (_, i) => `<button class="gift" onclick="openGift(this)" aria-label="กล่องที่ ${i + 1}"><span class="gift-no">${i + 1}</span>🎁</button>`).join('')}</div>`;
    }
}

// ---------------- วงล้อ ----------------
function drawWheel(pool, angle) {
    const canvas = el('rnd-wheel');
    if (!canvas) return;
    const ctx = canvas.getContext('2d'), c = 420, r = 400, step = Math.PI * 2 / pool.length;
    ctx.clearRect(0, 0, 840, 840);
    pool.forEach((p, i) => {
        const from = angle + i * step;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, from, from + step); ctx.closePath();
        // ช่องสุดท้ายไม่ให้สีชนกับช่องแรก
        ctx.fillStyle = RND_COLORS[(i === pool.length - 1 && i % RND_COLORS.length === 0) ? 2 : i % RND_COLORS.length];
        ctx.fill();
        if (pool.length <= 100) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
        const size = Math.max(10, Math.min(30, 2200 / pool.length / 2.2));
        ctx.save();
        ctx.translate(c, c); ctx.rotate(from + step / 2);
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#26435e';
        ctx.font = `600 ${size}px Prompt, sans-serif`;
        ctx.fillText(pool.length <= 24 ? shortLabel(p) : p.no, r - 22, 0, 250);
        ctx.restore();
    });
    ctx.beginPath(); ctx.arc(c, c, r + 6, 0, Math.PI * 2); ctx.strokeStyle = '#9fcbf0'; ctx.lineWidth = 14; ctx.stroke();
    ctx.beginPath(); ctx.arc(c, c, 62, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#34506b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 34px Quicksand, sans-serif'; ctx.fillText('TTC', c, c);
}

function animate(duration, frame, done) {
    const run = rnd.run, start = performance.now();
    const tick = now => {
        if (run !== rnd.run) return; // ถูกยกเลิก (ออกจากหน้า)
        const t = Math.min(1, (now - start) / duration);
        frame(t);
        t < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
}

function spinWheel(pool, winner) {
    const step = Math.PI * 2 / pool.length, win = pool.indexOf(winner);
    const from = rnd.angle % (Math.PI * 2);
    const offset = (0.15 + randInt(700) / 1000) * step;
    let to = -Math.PI / 2 - (win * step + offset); // ให้ช่องผู้ชนะอยู่ใต้หัวลูกศร (ด้านบน)
    while (to < from + Math.PI * 12) to += Math.PI * 2;
    animate(5000, t => { rnd.angle = from + (to - from) * (1 - Math.pow(1 - t, 4)); drawWheel(pool, rnd.angle); },
        () => announce(pool[win]));
}

// ---------------- เป็ดลอยน้ำ ----------------
const DUCK_SVG = color => `<svg viewBox="0 0 64 52" aria-hidden="true">
    <path d="M6 28c4 4 9 4 14 2-1-3 0-6 3-8-5-4-5-13 1-17 7-5 18-2 19 7l11 2c2 1 1 4-2 5l-9 2c-1 2-2 3-4 4 9 3 9 19-8 22H20C9 46 4 38 6 28z" fill="${color}" stroke="#d99a1e" stroke-width="2"/>
    <path d="M43 12l11 2c2 1 1 4-2 5l-9 1z" fill="#ff8c42"/><circle cx="34" cy="13" r="2.6" fill="#26435e"/>
    <path d="M17 34c5 8 17 8 21 0-7 2-14 2-21 0z" fill="#f2b705" opacity=".6"/></svg>`;
let pondDucks = [];

// เห็นหน้าสระสูงสุด 10 ตัว (เลนละตัว) ที่เหลือหลบอยู่หลังขอบซ้าย รอปล่อยตอนกดสุ่ม
const DUCK_LANES = 10, DUCK_HIDE = -120;

function buildPond(racers) {
    pondDucks = racers;
    const lanes = Math.min(DUCK_LANES, racers.length), waiting = racers.length - lanes;
    el('rnd-stage').innerHTML = `
        <div class="pond" style="height:${lanes * 46 + 16}px"><div class="pond-finish"></div>${racers.map((p, i) => `
            <div class="duck ${i < lanes ? 'front' : ''}" id="duck-${i}" style="top:${10 + (i % lanes) * 46}px;--d:-${(i * 7 % 9) / 10}s;${i < lanes ? '' : `transform:translateX(${DUCK_HIDE}px)`}"><span>${esc(shortLabel(p))}</span>${DUCK_SVG(['#ffd43b', '#ffe66d', '#ffc93c'][i % 3])}</div>`).join('')}
        </div>
        <p class="text-[11px] muted mt-2">เป็ดลงแข่ง ${racers.length} ตัว${waiting ? ` (หลบรออยู่อีก ${waiting} ตัว)` : ''}</p>`;
}

function raceDucks(winner) {
    const racers = pondDucks;
    const lanes = Math.min(DUCK_LANES, racers.length);
    const ducks = racers.map((_, i) => el(`duck-${i}`));
    const track = el('rnd-stage').querySelector('.pond').clientWidth - 112;
    ducks.forEach(d => d.classList.remove('win'));
    // มีแค่ผู้ชนะที่ end = 1 (ถึงเส้นชัย) ตัวอื่นหยุดก่อนเส้น
    const plan = racers.map((p, i) => ({
        start: i < lanes ? 0 : DUCK_HIDE,
        delay: i < lanes ? 0 : (3 + randInt(30)) / 100, // ทยอยปล่อยตัวที่หลบอยู่
        end: p.key === winner.key ? 1 : 0.45 + randInt(42) / 100,
        wave: 0.06 + randInt(100) / 1000, freq: 2 + randInt(4), phase: randInt(628) / 100
    }));
    animate(8000, t => {
        ducks.forEach((d, i) => {
            const p = plan[i];
            const u = Math.max(0, (t - p.delay) / (1 - p.delay));
            const goal = p.end * track;
            // คลื่นเร่ง-ผ่อน ทำให้เป็ดแซงกันไปมา และหายไปตอนจบ
            const x = p.start + (goal - p.start) * u + Math.sin(u * p.freq * Math.PI + p.phase) * p.wave * track * Math.sin(Math.PI * u);
            d.style.transform = `translateX(${Math.max(p.start, Math.min(goal, x))}px)`;
        });
    }, () => {
        ducks[racers.findIndex(p => p.key === winner.key)].classList.add('win');
        announce(winner);
    });
}

// ---------------- กล่องสุ่ม ----------------
function openGift(box) {
    if (rnd.busy) return;
    const pool = randomPool();
    if (!pool.length) return;
    rnd.busy = true;
    const run = rnd.run;
    box.classList.add('shake');
    const picking = pickWinner(pool);
    setTimeout(async () => {
        const winner = await picking;
        if (run !== rnd.run) return;
        box.classList.remove('shake');
        box.classList.add('open');
        box.innerHTML = `🎊<b>${esc(winner.no)}<br>${esc(winner.name ? shortLabel(winner) : '')}</b>`;
        box.parentElement.querySelectorAll('.gift').forEach(g => { g.disabled = true; if (g !== box) g.classList.add('dim'); });
        announce(winner);
    }, 1100);
}

// ---------------- ผลลัพธ์ ----------------
async function startRandom() {
    if (rnd.busy) return;
    const pool = randomPool();
    if (!pool.length) return;
    if (rnd.style === 'box') return;
    rnd.busy = true;
    el('rnd-go').disabled = true;
    const run = rnd.run, winner = await pickWinner(pool);
    if (run !== rnd.run) return;
    rnd.style === 'wheel' ? spinWheel(pool, winner) : raceDucks(winner);
}

function announce(winner) {
    const run = rnd.run;
    setTimeout(() => {
        if (run !== rnd.run) return;
        rnd.picked.push(winner);
        rnd.winner = winner;
        el('rnd-win-no').innerText = winner.no;
        el('rnd-win-name').innerText = winner.name;
        el('rnd-modal').classList.remove('hidden');
        throwConfetti();
    }, 500);
}

function closeRandomResult(remove) {
    if (remove && rnd.winner) rnd.removed.add(rnd.winner.key);
    rnd.winner = null;
    el('rnd-modal').classList.add('hidden');
    rnd.busy = false;
    renderRandomStage();
}

function throwConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 70; i++) {
        const c = document.createElement('i');
        c.className = 'confetti';
        c.style.cssText = `left:${Math.random() * 100}vw;background:${['#ff8fb1', '#ffd43b', '#6fb1ea', '#a996f0', '#5ccfa6'][i % 5]};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .4}s`;
        document.body.appendChild(c);
        setTimeout(() => c.remove(), 3800);
    }
}

function resetRandom() {
    if (rnd.busy) return;
    rnd.picked = [];
    rnd.removed.clear();
    renderRandomStage();
}

function restoreRandom(i) {
    if (rnd.busy || !rnd.picked[i]) return;
    rnd.removed.delete(rnd.picked[i].key);
    renderRandomStage();
}

// เรียกเมื่อออกจากหน้าสุ่ม
function stopRandom() {
    rnd.run++;
    rnd.busy = false;
    el('rnd-modal').classList.add('hidden');
}
