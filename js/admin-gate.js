// ==========================================================
//  admin-gate.js — ตรวจรหัสแอดมิน (ใช้ร่วมกันในหน้า /admin และ /answer)
//  รหัส = เลขประจำตัวของผู้ใช้ที่มีสิทธิ์ admin ในตาราง settings
// ==========================================================
const SESSION_KEY = 'thaiticket_session';        // เซสชันของหน้าหลัก
const ADMIN_KEY = 'thaiticket_admin_code';       // จำไว้เฉพาะแท็บนี้

async function verifyAdmin(code) {
    const { data, error } = await _supabase.from('settings').select('*').eq('student_id', code).maybeSingle();
    if (error) throw error;
    return data && data.role === 'admin' ? data : null;
}

function setupAdminGate(onPass) {
    const box = document.getElementById('admin-login');
    const input = document.getElementById('admin-code');
    const btn = document.getElementById('admin-login-btn');

    async function tryLogin(code, silent) {
        if (!code) { if (!silent) showAlert('แจ้งเตือน', 'กรุณากรอกรหัสแอดมิน', 'warning'); return; }
        btn.disabled = true;
        try {
            const admin = await verifyAdmin(code);
            if (!admin) {
                sessionStorage.removeItem(ADMIN_KEY);
                if (!silent) showAlert('เข้าไม่ได้', 'รหัสนี้ไม่มีสิทธิ์ผู้ดูแลระบบ', 'error');
                return;
            }
            userData = admin;
            sessionStorage.setItem(ADMIN_KEY, code);
            input.value = '';
            box.classList.add('hidden');
            onPass(admin);
        } catch (e) {
            showAlert('เชื่อมต่อไม่ได้', 'ไม่สามารถติดต่อฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง', 'error');
        } finally {
            btn.disabled = false;
        }
    }

    btn.onclick = () => tryLogin(input.value.trim(), false);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') tryLogin(input.value.trim(), false); });

    const saved = sessionStorage.getItem(ADMIN_KEY);
    if (saved) tryLogin(saved, true);
}

function adminLogout() {
    sessionStorage.removeItem(ADMIN_KEY);
    location.reload();
}
