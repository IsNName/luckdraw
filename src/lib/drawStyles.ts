import type { DrawStyle } from '../types/luckyDraw';

export const DRAW_STYLE_OPTIONS: Array<{
  id: DrawStyle;
  label: string;
  desc: string;
}> = [
  { id: 'wheel', label: '1. วงล้อคลาสสิก (Classic Wheel)', desc: 'วงล้อ 12 ช่องใหญ่ เด้งกลับตรงช่อง' },
  {
    id: 'wheel_pointer',
    label: '2. วงล้อเข็มหมุน (Needle Dial)',
    desc: 'ป้ายชื่ออยู่นิ่ง เข็มทองหมุนเด้งชี้ชื่อ',
  },
  { id: 'reel', label: '3. แถบการ์ดแนวนอน (Luxury Reel)', desc: 'การ์ดเลื่อนแนวนอน เด้งเข้ากรอบทอง' },
  { id: 'slot', label: '4. สล็อตแนวตั้ง (Vertical Drum)', desc: 'สล็อตกลองแนวตั้ง หมุนเด้งตรงแถบ' },
  { id: 'spotlight', label: '5. สปอตไลท์ตาราง (Spotlight Grid)', desc: 'ไฟสปอตไลท์วิ่งสุ่มบนกระดาน 12 ช่อง' },
  { id: 'gacha', label: '6. กาชาปองลูกกลม (Gachapon)', desc: 'สุ่มลูกบอลแล้วคลิกเปิดลุ้นแบบกาชา' },
  { id: 'cards', label: '7. สับไพ่มงคล (Mystery Cards)', desc: 'สับไพ่ 3 ใบแล้วพลิกเปิดชื่อผู้โชคดี' },
  { id: 'matrix', label: '8. จอดิจิทัล LED (Digital Lock)', desc: 'สุ่มตัวอักษรล็อคทีละตัวแบบดิจิทัล' },
  { id: 'claw', label: '9. ตู้คีบหรูหรา (Claw Crane)', desc: 'แขนคีบทองคำเลื่อนเด้งเล็งแล้วคีบชื่อ' },
  { id: 'race', label: '10. แข่งวิ่งเข้าเส้นชัย (Golden Derby)', desc: 'ลู่วิ่งแข่งขัน 6 เลน ลุ้นแซงเข้าเส้นชัย' },
  { id: 'scratch', label: '11. หวยขูดทองคำ (Scratch Ticket)', desc: 'ลากขูดแถบสีทองด้วยเมาส์/นิ้วเพื่อเปิดชื่อ' },
  { id: 'envelope', label: '12. ซองทองคำมงคล (Golden Envelope)', desc: 'สับซองหรูแล้วคลิกแกะซองเปิดการ์ด' },
  { id: 'bingo', label: '13. กรงหมุนบิงโก (Bingo Hopper)', desc: 'กรงลูกบอลหมุนสุ่มแล้วกลิ้งลงรางทอง' },
  { id: 'radar', label: '14. เรดาร์สแกนเป้าหมาย (Radar Lock)', desc: 'ลำแสงเรดาร์กวาดสแกนแล้วล็อคเป้า' },
  {
    id: 'code_then_name',
    label: '15. สุ่มรหัสก่อน แล้วสุ่มชื่อ (Code → Name)',
    desc: 'ล็อครหัสประจำตัวก่อน แล้วค่อยเปิดชื่อผู้โชคดี',
  },
  {
    id: 'group_then_name',
    label: '16. สุ่มกลุ่มก่อน แล้วสุ่มชื่อ (Group → Name)',
    desc: 'เลือกแผนก/กลุ่มผู้โชคดีก่อน แล้วค่อยสุ่มชื่อในกลุ่ม',
  },
  { id: 'vault', label: '17. ตู้เซฟรหัสทองคำ (Royal Vault)', desc: 'หมุนวงแหวนเซฟ 3 ชั้นปลดล็อคเปิดชื่อ' },
  { id: 'plinko', label: '18. พลิงโกะลูกบอลตก (Golden Plinko)', desc: 'ปล่อยลูกบอลทองกระเด้งหมุดลงช่องผู้ชนะ' },
  { id: 'balloon', label: '19. เจาะลูกโป่งลุ้นโชค (Balloon Pop)', desc: 'สุ่มลูกโป่งลอยแล้วคลิกเจาะเปิดรางวัล' },
  { id: 'chest', label: '20. หีบสมบัติทองคำ (Treasure Chest)', desc: 'สับหีบสมบัติแล้วคลิกเปิดหีบทองคำ' },
  {
    id: 'bingo_live',
    label: '21. บิงโกสแกนเล่นสด (Live QR Bingo)',
    desc: 'ผู้ร่วมงานสแกน QR รับกระดาษบิงโกส่วนตัวบนมือถือ',
  },
];
