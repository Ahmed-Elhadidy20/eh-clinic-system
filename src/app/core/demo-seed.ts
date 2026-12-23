import type { DemoState } from './demo';
import { DEFAULT_ROLES } from '../meta';

/** جدول أسبوعي افتراضي: شغال كل الأيام ما عدا الجمعة — نسخة محلية عشان مفيش import دائري مع data.ts. */
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const defaultSchedule = (): Record<string, { on: boolean; from: string; to: string }> =>
  Object.fromEntries(DAY_NAMES.map((_, i) => [String(i), { on: i !== 5, from: '10:00', to: '16:00' }]));

/**
 * بيانات الديمو الجاهزة — بتتبني في الذاكرة بس، ومفيش أي كتابة على السيرفر.
 * نفس شكل السجلات اللي الشاشات بتقراها، عشان الديمو يبان نظام شغال ببياناته.
 */

const ago = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
};
const day = (days: number) => {
  const d = ago(days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const at = (days: number, h = 10, m = 0) => {
  const d = ago(days);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const round2 = (n: number) => Math.round(n * 100) / 100;

const SERVICES: [string, string, number][] = [
  ['sv-1', 'كشف عام', 150],
  ['sv-2', 'استشارة تخصصية', 250],
  ['sv-3', 'متابعة', 100],
  ['sv-4', 'تطعيم', 80],
  ['sv-5', 'غيار جرح', 120],
  ['sv-6', 'قياس ضغط وسكر', 40],
];

const DOCTORS: [string, string, string, string, number, string, number][] = [
  ['dr-1', 'د. هالة منصور', 'باطنة عامة', '01001112233', 150, 'غرفة ١', 15],
  ['dr-2', 'د. كريم عبد الله', 'أطفال', '01114445566', 200, 'غرفة ٢', 20],
  ['dr-3', 'د. منى شعبان', 'جلدية', '01227778899', 250, 'غرفة ٣', 20],
];

const PATIENTS: [string, string, string, string, string, string, string, string, string, string][] = [
  ['pt-1', 'أحمد سعيد محمد', 'ذكر', '1988-04-12', '01001234567', 'شارع أحمد ماهر، المنصورة', 'O+', 'لا يوجد', 'ضغط مرتفع', '28804120101234'],
  ['pt-2', 'فاطمة علي حسن', 'أنثى', '1995-09-03', '01109876543', 'شارع الجيش، طنطا', 'A+', 'بنسلين', 'لا يوجد', '29509030102345'],
  ['pt-3', 'يوسف إبراهيم', 'ذكر', '2016-01-20', '01223334455', 'المعادي، القاهرة', 'B+', 'لا يوجد', 'حساسية صدر', '31601200103456'],
  ['pt-4', 'مريم محمود', 'أنثى', '1979-12-11', '01555667788', 'سيدي جابر، الإسكندرية', 'AB+', 'لا يوجد', 'سكر نوع ٢', '27912110104567'],
  ['pt-5', 'خالد عبد الرحمن', 'ذكر', '2001-06-30', '01066778899', 'شبرا الخيمة، القليوبية', 'O-', 'لا يوجد', 'لا يوجد', '30106300105678'],
  ['pt-6', 'سلمى طارق', 'أنثى', '1992-03-08', '01199887766', 'المنصورة، الدقهلية', 'A-', 'أسبرين', 'لا يوجد', '29203080106789'],
];

export function buildClinicDemo(): DemoState {
  const rows: Record<string, any[]> = {};
  const push = (name: string, rec: Record<string, any>) => (rows[name] ??= []).push(rec);
  const base = { demo: true, createdAt: at(30, 9), createdBy: 'demo-seed' };
  const by = 'مدير (ديمو)';

  for (const [id, name, price] of SERVICES) push('clinicsys_services', { id, name, price, active: true, ...base });
  for (const [id, name, specialty, phone, fee, room, slotMin] of DOCTORS) {
    push('clinicsys_doctors', { id, name, specialty, phone, fee, room, slotMin, active: true, schedule: defaultSchedule(), ...base });
  }
  for (let i = 0; i < PATIENTS.length; i++) {
    const [id, name, gender, birth, phone, address, bloodType, allergies, chronic, nationalId] = PATIENTS[i];
    push('clinicsys_patients', {
      id, fileNo: i + 1, name, nationalId, gender, birth, phone, phone2: '', address,
      bloodType, allergies, chronic, notes: '', emergencyName: '', emergencyPhone: '', doctorIds: [], ...base,
    });
  }

  const docName = (id: string) => DOCTORS.find((x) => x[0] === id)![1];
  const pat = (id: string) => PATIENTS.find((x) => x[0] === id)!;

  const appts: { id: string; pt: string; dr: string; days: number; time: string; status: string; type: string }[] = [
    { id: 'ap-1', pt: 'pt-1', dr: 'dr-1', days: 1, time: '10:00', status: 'done', type: 'كشف' },
    { id: 'ap-2', pt: 'pt-2', dr: 'dr-3', days: 1, time: '11:00', status: 'done', type: 'استشارة' },
    { id: 'ap-3', pt: 'pt-3', dr: 'dr-2', days: 0, time: '10:30', status: 'arrived', type: 'كشف' },
    { id: 'ap-4', pt: 'pt-4', dr: 'dr-1', days: 0, time: '12:00', status: 'booked', type: 'متابعة' },
    { id: 'ap-5', pt: 'pt-5', dr: 'dr-2', days: 0, time: '13:00', status: 'booked', type: 'كشف' },
    { id: 'ap-6', pt: 'pt-6', dr: 'dr-3', days: 2, time: '11:30', status: 'done', type: 'استشارة' },
  ];
  for (const a of appts) {
    push('clinicsys_appointments', {
      id: a.id, patientId: a.pt, patientName: pat(a.pt)[1], patientPhone: pat(a.pt)[4],
      doctorId: a.dr, doctorName: docName(a.dr), date: day(a.days), time: a.time,
      duration: DOCTORS.find((x) => x[0] === a.dr)![6], type: a.type, status: a.status,
      notes: '', byName: by, visitId: a.status === 'done' ? 'vs-' + a.id : '', ...base,
    });
  }

  // ملف المريض بيحمل قائمة أطبائه: الطبيب بيفتح ملف مريضه بس.
  const patDoctors = new Map<string, string[]>();
  for (const a of appts) {
    const list = patDoctors.get(a.pt) ?? [];
    if (!list.includes(a.dr)) list.push(a.dr);
    patDoctors.set(a.pt, list);
  }
  for (const [pid, ids] of patDoctors) {
    const rec = rows['clinicsys_patients'].find((x) => x.id === pid);
    if (rec) rec.doctorIds = ids;
  }

  const visits = [
    {
      id: 'vs-ap-1', appt: 'ap-1', pt: 'pt-1', dr: 'dr-1', days: 1,
      complaint: 'صداع ودوخة من ثلاثة أيام', diagnosis: 'ارتفاع في ضغط الدم',
      vitals: { bp: '150/95', pulse: 88, temp: 37.1, weight: 84, height: 172, sugar: 110 },
      rx: [
        { drug: 'كونكور ٥ مجم', dose: 'قرص', freq: 'مرة يومياً', duration: '٣٠ يوم', notes: 'صباحاً' },
        { drug: 'باراسيتامول ٥٠٠ مجم', dose: 'قرص', freq: 'عند اللزوم', duration: '٥ أيام', notes: '' },
      ],
    },
    {
      id: 'vs-ap-2', appt: 'ap-2', pt: 'pt-2', dr: 'dr-3', days: 1,
      complaint: 'حكة واحمرار في الذراع', diagnosis: 'التهاب جلدي تحسسي',
      vitals: { bp: '120/80', pulse: 76, temp: 36.8, weight: 61, height: 160, sugar: null },
      rx: [
        { drug: 'كريم موضعي مرطب', dose: 'طبقة رقيقة', freq: 'مرتين يومياً', duration: '١٠ أيام', notes: 'على المنطقة المصابة' },
      ],
    },
  ];

  for (const v of visits) {
    push('clinicsys_visits', {
      id: v.id, patientId: v.pt, doctorId: v.dr, doctorName: docName(v.dr), apptId: v.appt, date: day(v.days),
      complaint: v.complaint, diagnosis: v.diagnosis, notes: '', followUp: day(v.days - 14), vitals: v.vitals, ...base,
    });
    push('clinicsys_prescriptions', {
      id: 'rx-' + v.id, no: v.id === 'vs-ap-1' ? 1 : 2, patientId: v.pt, patientName: pat(v.pt)[1],
      doctorId: v.dr, doctorName: docName(v.dr), visitId: v.id, date: day(v.days),
      items: v.rx, notes: '', ...base,
    });
  }

  const invoices = [
    { id: 'inv-1', no: 1, pt: 'pt-1', dr: 'dr-1', days: 1, items: [{ name: 'كشف عام', qty: 1, price: 150 }, { name: 'قياس ضغط وسكر', qty: 1, price: 40 }], discount: 0, paid: 190 },
    { id: 'inv-2', no: 2, pt: 'pt-2', dr: 'dr-3', days: 1, items: [{ name: 'استشارة تخصصية', qty: 1, price: 250 }], discount: 25, paid: 100 },
    { id: 'inv-3', no: 3, pt: 'pt-6', dr: 'dr-3', days: 2, items: [{ name: 'استشارة تخصصية', qty: 1, price: 250 }, { name: 'متابعة', qty: 1, price: 100 }], discount: 0, paid: 350 },
    { id: 'inv-4', no: 4, pt: 'pt-3', dr: 'dr-2', days: 4, items: [{ name: 'كشف عام', qty: 1, price: 150 }, { name: 'تطعيم', qty: 1, price: 80 }], discount: 0, paid: 230 },
    { id: 'inv-5', no: 5, pt: 'pt-4', dr: 'dr-1', days: 6, items: [{ name: 'كشف عام', qty: 1, price: 150 }, { name: 'قياس ضغط وسكر', qty: 1, price: 40 }], discount: 0, paid: 100 },
    { id: 'inv-6', no: 6, pt: 'pt-5', dr: 'dr-2', days: 9, items: [{ name: 'كشف عام', qty: 1, price: 150 }], discount: 0, paid: 0 },
    { id: 'inv-7', no: 7, pt: 'pt-6', dr: 'dr-3', days: 13, items: [{ name: 'استشارة تخصصية', qty: 1, price: 250 }, { name: 'غيار جرح', qty: 1, price: 120 }], discount: 20, paid: 350 },
    { id: 'inv-8', no: 8, pt: 'pt-1', dr: 'dr-1', days: 20, items: [{ name: 'متابعة', qty: 1, price: 100 }, { name: 'قياس ضغط وسكر', qty: 1, price: 40 }], discount: 0, paid: 140 },
  ];
  for (const inv of invoices) {
    const subtotal = round2(inv.items.reduce((n, i) => n + i.qty * i.price, 0));
    const total = round2(subtotal - inv.discount);
    const payId = inv.paid > 0 ? 'pay-' + inv.id : '';
    if (inv.paid > 0) {
      push('clinicsys_payments', {
        id: payId, invoiceId: inv.id, invoiceNo: inv.no, patientId: inv.pt, patientName: pat(inv.pt)[1],
        amount: inv.paid, method: 'cash', date: day(inv.days), at: at(inv.days, 12), byName: by, ...base,
      });
    }
    push('clinicsys_invoices', {
      id: inv.id, no: inv.no, date: day(inv.days), patientId: inv.pt, patientName: pat(inv.pt)[1],
      doctorId: inv.dr, doctorName: docName(inv.dr), apptId: inv.no <= 3 ? 'ap-' + inv.no : '',
      items: inv.items, subtotal, discount: inv.discount, total, paid: inv.paid,
      lastMovementId: payId, lastMovementKind: 'payment', note: '', ...base,
    });
  }

  // مستخدمين وأدوار: الديمو بيفتح بصلاحية مدير، والأدوار الافتراضية موجودة عشان شاشة الصلاحيات تبان حقيقية.
  const staff: [string, string, string, string, string][] = [
    ['demo-admin', 'مدير (ديمو)', 'admin', '', ''],
    ['u-doctor', 'د. هالة منصور', 'doctor', 'hala', 'dr-1'],
    ['u-reception', 'سارة الاستقبال', 'reception', 'sara', ''],
    ['u-account', 'محمود المحاسب', 'accountant', 'mahmoud', ''],
  ];
  for (const [uid, name, role, username, doctorId] of staff) {
    push('clinicsys_users', {
      id: uid, uid, name, email: username ? `${username}@demo.local` : 'admin@demo.local', username: username || null,
      role, active: true, phone: '', doctorId, storeId: 'demo-clinic', ...base,
    });
  }
  for (const [id, r] of Object.entries(DEFAULT_ROLES)) {
    push('clinicsys_roles', { id, name: r.name, perms: r.perms, system: true, storeId: 'demo-clinic', ...base });
  }

  // سجل التغييرات: حركات حقيقية الشكل عشان الشاشة تبان مليانة.
  const audit: [number, number, string, string, string][] = [
    [1, 10, 'create', 'فاتورة كشف عام', 'أحمد سعيد محمد'],
    [1, 11, 'update', 'تحصيل دفعة', 'فاطمة علي حسن'],
    [1, 12, 'create', 'حجز موعد', 'يوسف إبراهيم'],
    [2, 9, 'update', 'تعديل بيانات مريض', 'مريم محمود'],
    [3, 16, 'create', 'إضافة خدمة', 'قياس ضغط وسكر'],
  ];
  for (const [days, h, action, entity, entityName] of audit) {
    push('clinicsys_audit', {
      id: `au-${days}-${h}`, at: at(days, h), byId: 'demo-admin', byName: by,
      action, entity, entityId: entityName, details: {}, storeId: 'demo-clinic', ...base,
    });
  }

  return {
    rows,
    settings: {
      clinicName: 'عيادة النور التخصصية',
      phone: '01001234567',
      address: 'شارع الجيش، المنصورة',
      slotMinutes: 20,
      invoiceFooter: 'نتمنى لكم دوام الصحة',
      logo: '',
    },
    counters: { patient: PATIENTS.length, rx: 2, invoice: invoices.length },
  };
}
