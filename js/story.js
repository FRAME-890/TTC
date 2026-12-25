// ==========================================================
//  story.js — วาดภาพสตอรี่ 1080x1920 ด้วย canvas (ทำในเครื่องทั้งหมด)
// ==========================================================
const STORY_THEMES = {
    pastel: { bg: ['#cfe6fa', '#e1ddfa', '#ffe0ee'], blob: ['#ffffff', '#cdf0e6', '#fdf3cf'], head: ['#6fb1ea', '#a996f0'], ink: '#34506b', deco: '#ffffff', card: '#ffffff', foot: '#34506b' },
    night:  { bg: ['#141b3d', '#2b2a63', '#5b3f7d'], blob: ['#6a7bd8', '#b06ac9', '#3fa7c4'], head: ['#4b5fc4', '#9a5fc0'], ink: '#2b2a53', deco: '#ffe9a3', card: '#fffdf8', foot: '#ffffff' },
    peach:  { bg: ['#ffd9c4', '#ffc9d8', '#ffeab8'], blob: ['#ffffff', '#ffb3c6', '#fff3d6'], head: ['#ff8fa3', '#ffb072'], ink: '#6b3a48', deco: '#ffffff', card: '#fffdfb', foot: '#6b3a48' }
};

const FONT_HEAD = "'Mali','Prompt',sans-serif";
const FONT_BODY = "'Prompt','Noto Sans Thai',sans-serif";

// ตัดบรรทัดภาษาไทยตามคำ
function wrapText(ctx, text, maxWidth) {
    const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
    const lines = [];
    String(text).split('\n').forEach(paragraph => {
        const words = seg ? [...seg.segment(paragraph)].map(s => s.segment) : paragraph.split(/(\s+)/);
        let line = '';
        words.forEach(word => {
            if (ctx.measureText(line + word).width <= maxWidth) { line += word; return; }
            if (line.trim()) lines.push(line.trimEnd());
            line = word.trimStart();
            while (ctx.measureText(line).width > maxWidth) { // คำยาวเกินบรรทัด
                const chars = Array.from(line);
                let n = chars.length - 1;
                while (n > 1 && ctx.measureText(chars.slice(0, n).join('')).width > maxWidth) n--;
                while (n > 1 && /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(chars[n])) n--; // ไม่แยกสระ/วรรณยุกต์
                lines.push(chars.slice(0, n).join(''));
                line = chars.slice(n).join('');
            }
        });
        lines.push(line.trimEnd());
    });
    return lines;
}

// เลือกขนาดตัวอักษรใหญ่ที่สุดที่ข้อความยังพอดีกับความสูงที่กำหนด
function fitText(ctx, text, maxWidth, maxHeight, start, weight, family) {
    for (let size = start; size >= 20; size -= 2) {
        ctx.font = `${weight} ${size}px ${family}`;
        const lines = wrapText(ctx, text, maxWidth);
        const lh = size * 1.55;
        if (lines.length * lh <= maxHeight || size <= 21) return { size, lines, lh, height: lines.length * lh };
    }
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function drawStar(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = color;
    ctx.fill();
}

function drawHeart(ctx, x, y, s, color, angle) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, s * .9);
    ctx.bezierCurveTo(-s * 1.6, -s * .1, -s * .7, -s * 1.3, 0, -s * .4);
    ctx.bezierCurveTo(s * .7, -s * 1.3, s * 1.6, -s * .1, 0, s * .9);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
}

function drawBackground(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 1080, 1920);
    t.bg.forEach((c, i) => g.addColorStop(i / 2, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1920);

    [[80, 180, 430, 0], [1040, 640, 480, 1], [60, 1500, 520, 2], [980, 1820, 380, 0]].forEach(([x, y, r, c]) => {
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, t.blob[c] + 'cc');
        rg.addColorStop(1, t.blob[c] + '00');
        ctx.fillStyle = rg;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });

    // จุดเล็ก ๆ กระจาย (ตำแหน่งคงที่ ภาพไม่กระพริบตอนพิมพ์)
    ctx.fillStyle = t.deco;
    for (let i = 0; i < 130; i++) {
        ctx.globalAlpha = .25 + (i % 5) * .12;
        ctx.beginPath();
        ctx.arc((i * 397) % 1080, (i * 733 + 91) % 1920, 2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    [[110, 130, 34], [960, 110, 46], [1010, 330, 22], [50, 620, 24], [1030, 1180, 30], [70, 1780, 40], [990, 1700, 26], [200, 250, 16]]
        .forEach(([x, y, r]) => drawStar(ctx, x, y, r, t.deco));
    drawHeart(ctx, 940, 240, 30, '#ff8fb1', .3);
    drawHeart(ctx, 100, 360, 22, '#ff8fb1', -.35);
    drawHeart(ctx, 965, 1835, 26, '#ff8fb1', -.2);
}

function drawTape(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255,233,163,.85)';
    ctx.fillRect(-85, -24, 170, 48);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = -75; i < 80; i += 30) ctx.fillRect(i, -24, 12, 48);
    ctx.restore();
}

function shadowCard(ctx, x, y, w, h, r, fill) {
    ctx.save();
    ctx.shadowColor = 'rgba(30,40,90,.25)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 22;
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
}

function renderStory(canvas, { question, answer, image, theme }) {
    const ctx = canvas.getContext('2d');
    const t = STORY_THEMES[theme] || STORY_THEMES.pastel;
    ctx.clearRect(0, 0, 1080, 1920);
    drawBackground(ctx, t);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const ans = (answer || '').trim();
    const X = 90, W = 900, HEAD = 116;
    const q = fitText(ctx, question, W - 120, image ? 250 : 420, 52, 600, FONT_HEAD);
    const qH = HEAD + q.height + 80;
    const a = ans ? fitText(ctx, ans, W - 140, image ? 330 : 760, image ? 46 : 56, 500, FONT_BODY) : null;
    const aH = a ? a.height + 150 : 0;

    // พื้นที่ใช้งาน 230..1760 — ส่วนที่เหลือให้รูป แล้วจัดกึ่งกลางทั้งชุด
    const TOP = 230, BOTTOM = 1770, GAP = 64;
    let frame = null;
    if (image) {
        const maxH = BOTTOM - TOP - qH - GAP - (a ? aH + GAP : 0);
        const maxW = 780, pad = 26, foot = 70;
        const scale = Math.min((maxW - pad * 2) / image.width, (maxH - pad - foot) / image.height);
        const iw = image.width * scale, ih = image.height * scale;
        frame = { iw, ih, pad, w: iw + pad * 2, h: ih + pad + foot };
    }
    const total = qH + (frame ? GAP + frame.h : 0) + (a ? GAP + aH : 0);
    let y = TOP + Math.max(0, (BOTTOM - TOP - total) / 2);

    // ---- การ์ดคำถาม ----
    shadowCard(ctx, X, y, W, qH, 56, t.card);
    ctx.save();
    roundRect(ctx, X, y, W, qH, 56); ctx.clip();
    const hg = ctx.createLinearGradient(X, y, X + W, y);
    hg.addColorStop(0, t.head[0]); hg.addColorStop(1, t.head[1]);
    ctx.fillStyle = hg;
    ctx.fillRect(X, y, W, HEAD);
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = `700 46px ${FONT_HEAD}`;
    ctx.fillText('💌 ถามมาเราจะตอบ', 540, y + HEAD / 2 + 4);
    ctx.fillStyle = t.ink;
    ctx.font = `600 ${q.size}px ${FONT_HEAD}`;
    q.lines.forEach((line, i) => ctx.fillText(line, 540, y + HEAD + 40 + q.lh * (i + .5)));
    y += qH + GAP;

    // ---- รูปแบบโพลารอยด์ ----
    if (frame) {
        ctx.save();
        ctx.translate(540, y + frame.h / 2);
        ctx.rotate(-.025);
        shadowCard(ctx, -frame.w / 2, -frame.h / 2, frame.w, frame.h, 24, '#fff');
        ctx.save();
        roundRect(ctx, -frame.iw / 2, -frame.h / 2 + frame.pad, frame.iw, frame.ih, 14); ctx.clip();
        ctx.drawImage(image, -frame.iw / 2, -frame.h / 2 + frame.pad, frame.iw, frame.ih);
        ctx.restore();
        drawHeart(ctx, 0, frame.h / 2 - 34, 17, '#ff8fb1', 0);
        drawTape(ctx, -frame.w / 2 + 30, -frame.h / 2 + 12, -.7);
        drawTape(ctx, frame.w / 2 - 30, -frame.h / 2 + 12, .7);
        ctx.restore();
        y += frame.h + GAP;
    }

    // ---- คำตอบ ----
    if (a) {
        shadowCard(ctx, X + 20, y, W - 40, aH, 60, t.card);
        roundRect(ctx, X + 40, y + 20, W - 80, aH - 40, 44);
        ctx.setLineDash([4, 16]); ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = t.head[1];
        ctx.stroke(); ctx.setLineDash([]);
        ctx.font = `700 34px ${FONT_HEAD}`;
        const label = ctx.createLinearGradient(440, 0, 640, 0);
        label.addColorStop(0, t.head[0]); label.addColorStop(1, t.head[1]);
        roundRect(ctx, 430, y - 32, 220, 68, 34);
        ctx.fillStyle = label; ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText('คำตอบ ✨', 540, y + 4);
        ctx.fillStyle = t.ink;
        ctx.font = `500 ${a.size}px ${FONT_BODY}`;
        a.lines.forEach((line, i) => ctx.fillText(line, 540, y + 80 + a.lh * (i + .5)));
    }

    ctx.fillStyle = t.foot;
    ctx.font = `700 34px ${FONT_HEAD}`;
    ctx.fillText('♡ TTC · Thai Ticket Classroom ♡', 540, 1845);
}

// ชื่อไฟล์ไม่ซ้ำ: วันเวลา (ถึงมิลลิวินาที) + ตัวอักษรสุ่ม
function storyFileName() {
    const d = new Date(), p = (n, l = 2) => String(n).padStart(l, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${p(d.getMilliseconds(), 3)}`;
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, '0')).join('');
    return `TTC-story-${stamp}-${rand}.png`;
}
