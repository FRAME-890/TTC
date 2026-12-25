// ==========================================================
//  answer.js — หน้าตอบคำถาม (เฉพาะแอดมิน)
//  คำตอบและรูปอยู่ในเครื่องเท่านั้น ไม่ส่งขึ้นฐานข้อมูล
// ==========================================================
const SAVED_KEY = 'thaiticket_ask_saved';
const $ = id => document.getElementById(id);
let questions = [], current = null, image = null, theme = 'pastel', preparedFile = null, drawTimer = null;

setupAdminGate(() => { $('answer-app').classList.remove('hidden'); loadQuestions(); });

function savedIds() {
    try { return new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')); } catch (e) { return new Set(); }
}

async function loadQuestions() {
    $('q-list').innerHTML = '<div class="empty">กำลังโหลด...</div>';
    const { data, error } = await _supabase.rpc('ask_list', { p_code: sessionStorage.getItem(ADMIN_KEY) });
    if (error) {
        const missing = error.code === 'PGRST202' || error.code === '42883';
        $('q-list').innerHTML = `<div class="empty">${missing ? 'ยังไม่ได้ตั้งค่าฐานข้อมูล — รันไฟล์ supabase-ask.sql ใน Supabase ก่อน' : esc(dbErrorText(error))}</div>`;
        return;
    }
    questions = data || [];
    renderQuestions();
}

function renderQuestions() {
    $('q-count').innerText = questions.length;
    const saved = savedIds();
    $('q-list').innerHTML = questions.length === 0
        ? '<div class="empty">ยังไม่มีคำถามเข้ามา ลองส่งลิงก์ให้เพื่อนดูสิ</div>'
        : questions.map(q => `
            <button class="q-card" lang="th" onclick="openEditor(${Number(q.id)})">${thaiHTML(q.question)}
<span class="text-[10px] muted">${new Date(q.created_at).toLocaleString('th-TH')}${saved.has(q.id) ? ' · ✅ บันทึกภาพแล้ว' : ''}</span></button>`).join('');
}

function openEditor(id) {
    current = questions.find(q => Number(q.id) === id);
    if (!current) return;
    image = null;
    $('ans-text').value = '';
    $('ans-image').value = '';
    $('ans-image-remove').classList.add('hidden');
    $('editor-q').innerHTML = thaiHTML(current.question);
    $('q-view').classList.add('hidden');
    $('editor').classList.remove('hidden');
    window.scrollTo({ top: 0 });
    redraw();
}

function closeEditor() {
    $('editor').classList.add('hidden');
    $('q-view').classList.remove('hidden');
    current = null;
    renderQuestions();
}

const canvasBlob = () => new Promise(res => $('story').toBlob(res, 'image/png'));

async function redraw() {
    if (!current) return;
    preparedFile = null;
    const text = $('ans-text').value;
    try {
        await Promise.all([
            document.fonts.load("600 40px Mali", current.question),
            document.fonts.load("700 40px Mali", 'ถามมาเราจะตอบ'),
            document.fonts.load("500 40px Prompt", text || 'ก')
        ]);
    } catch (e) { /* ใช้ฟอนต์สำรอง */ }
    if (!current) return;
    renderStory($('story'), { question: current.question, answer: text, image, theme });
    // เตรียมไฟล์ไว้ก่อน เพราะการแชร์ต้องเรียกทันทีหลังผู้ใช้แตะปุ่ม
    clearTimeout(drawTimer);
    drawTimer = setTimeout(async () => {
        const blob = await canvasBlob();
        if (!blob) return;
        preparedFile = new File([blob], storyFileName(), { type: 'image/png' });
        const canShare = !!(navigator.canShare && navigator.canShare({ files: [preparedFile] }));
        $('share-btn').classList.toggle('hidden', !canShare);
    }, 250);
}

$('ans-text').addEventListener('input', redraw);

$('ans-image').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file); // อ่านจากเครื่องโดยตรง ไม่อัปโหลด
    const img = new Image();
    img.onload = () => { image = img; URL.revokeObjectURL(url); $('ans-image-remove').classList.remove('hidden'); redraw(); };
    img.onerror = () => { URL.revokeObjectURL(url); showAlert('เปิดรูปไม่ได้', 'ลองเลือกรูป JPG หรือ PNG', 'error'); };
    img.src = url;
});

$('ans-image-remove').addEventListener('click', () => {
    image = null;
    $('ans-image').value = '';
    $('ans-image-remove').classList.add('hidden');
    redraw();
});

$('theme-seg').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    theme = btn.dataset.theme;
    [...$('theme-seg').children].forEach(b => b.classList.toggle('on', b === btn));
    redraw();
});

function hasAnswer() {
    if ($('ans-text').value.trim() || image) return true;
    showAlert('ยังไม่มีคำตอบ', 'พิมพ์คำตอบหรือใส่รูปก่อนบันทึกนะ', 'warning');
    return false;
}

function markSaved() {
    const s = savedIds(); s.add(current.id);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify([...s])); } catch (e) { /* ไม่เป็นไร */ }
}

$('save-btn').addEventListener('click', async () => {
    if (!hasAnswer()) return;
    const blob = await canvasBlob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = storyFileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    markSaved();
});

$('share-btn').addEventListener('click', () => {
    if (!hasAnswer() || !preparedFile) return;
    navigator.share({ files: [preparedFile] }).then(markSaved).catch(() => {});
});

$('del-btn').addEventListener('click', () => {
    showAlert('ลบคำถาม', 'ลบคำถามนี้ถาวรใช่หรือไม่?', 'confirm', async () => {
        const { error } = await _supabase.rpc('ask_delete', { p_code: sessionStorage.getItem(ADMIN_KEY), p_id: current.id });
        if (error) return showAlert('ลบไม่สำเร็จ', dbErrorText(error), 'error');
        questions = questions.filter(q => q.id !== current.id);
        closeEditor();
    });
});

function copyAskLink() {
    const url = new URL('../ask/', location.href).href;
    const fallback = () => showAlert('ลิงก์สำหรับถาม', url, 'success');
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(url).then(() => showAlert('คัดลอกแล้ว', url, 'success'), fallback);
}
