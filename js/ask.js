// ==========================================================
//  ask.js — หน้าส่งคำถาม (สาธารณะ ไม่ต้องเข้าสู่ระบบ)
// ==========================================================
const askInput = document.getElementById('ask-input');
const askBtn = document.getElementById('ask-send');
let lastSentAt = 0;

askInput.addEventListener('input', () => { document.getElementById('ask-count').innerText = askInput.value.length; });

askBtn.addEventListener('click', async () => {
    const question = askInput.value.trim();
    if (!question) return showAlert('แจ้งเตือน', 'พิมพ์คำถามก่อนนะ', 'warning');
    if (Date.now() - lastSentAt < 10000) return showAlert('ใจเย็น ๆ', 'รอสักครู่ก่อนส่งคำถามถัดไป', 'warning');

    askBtn.disabled = true;
    const { error } = await _supabase.from('ask_questions').insert([{ question }]); // ไม่มี .select() เพราะผู้ถามไม่มีสิทธิ์อ่าน
    askBtn.disabled = false;
    if (error) return showAlert('ส่งไม่สำเร็จ', askErrorText(error), 'error');

    lastSentAt = Date.now();
    askInput.value = '';
    document.getElementById('ask-count').innerText = '0';
    showAlert('ส่งแล้ว 💌', 'คำถามของคุณถูกส่งแบบไม่ระบุตัวตนเรียบร้อย', 'success');
});

function askErrorText(error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return 'ยังไม่ได้สร้างตารางคำถาม (ผู้ดูแลต้องรันไฟล์ supabase-ask.sql ก่อน)';
    return dbErrorText(error);
}
