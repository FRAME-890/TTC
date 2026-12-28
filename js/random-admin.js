// ==========================================================
//  random-admin.js — แท็บ "ระบบสุ่ม" ในหน้าแอดมิน (ล็อกผลสุ่ม)
// ==========================================================
const lockState = { students: [], ids: new Set(), saving: false };

async function loadRandomLock() {
    const box = document.getElementById('adm-lock-names');
    box.innerHTML = '<span class="text-xs muted">กำลังโหลด...</span>';
    const [st, lk] = await Promise.all([
        _supabase.from('settings').select('*'),
        _supabase.from('random_lock').select('student_ids').eq('id', 1).maybeSingle()
    ]);
    const error = st.error || lk.error;
    if (error) {
        box.innerHTML = '<div class="empty">โหลดไม่สำเร็จ (ถ้าเพิ่งติดตั้ง ให้รันไฟล์ random_lock.sql ใน Supabase ก่อน)</div>';
        return showAlert('โหลดไม่สำเร็จ', dbErrorText(error), 'error');
    }
    lockState.students = (st.data || []).slice().sort((a, b) =>
        String(a.student_id).localeCompare(String(b.student_id), 'th', { numeric: true }));
    lockState.ids = new Set(((lk.data && lk.data.student_ids) || []).map(String));
    renderRandomLock();
}

function renderRandomLock() {
    document.getElementById('adm-lock-status').innerText =
        lockState.ids.size ? `ล็อกอยู่ ${lockState.ids.size} คน` : 'ไม่ได้ล็อก (สุ่มปกติ)';
    document.getElementById('adm-lock-names').innerHTML = lockState.students.map((s, i) => {
        const on = lockState.ids.has(String(s.student_id));
        return `<button class="name-chip ${on ? 'lock' : ''}" aria-pressed="${on}" onclick="toggleRandomLock(${i})">
            ${on ? '<i class="fa-solid fa-lock"></i> ' : ''}<b>${esc(s.student_id)}</b> ${esc(s.name)}</button>`;
    }).join('');
}

async function saveRandomLock(ids) {
    if (lockState.saving) return;
    lockState.saving = true;
    const { error } = await _supabase.from('random_lock').upsert({ id: 1, student_ids: [...ids] });
    lockState.saving = false;
    if (error) return showAlert('บันทึกไม่สำเร็จ', dbErrorText(error), 'error');
    lockState.ids = ids;
    renderRandomLock();
}

function toggleRandomLock(i) {
    const id = String(lockState.students[i].student_id), next = new Set(lockState.ids);
    next.has(id) ? next.delete(id) : next.add(id);
    saveRandomLock(next);
}

const clearRandomLock = () => saveRandomLock(new Set());
