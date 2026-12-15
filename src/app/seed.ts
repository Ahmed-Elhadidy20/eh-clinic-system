import { collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './core/firebase';
import { dayKey, round2 } from './core/fmt';
import { Coll, currentStore, storeFields } from './core/store';
import { Data, defaultSchedule, type RxItem } from './data';
import { PREFIX } from './meta';

/**
 * Demo data for showing the clinic system to a client.
 * Every record it writes carries `demo: true`, and "حذف البيانات التجريبية" removes exactly
 * those records - nothing a real user entered is touched.
 */
const ago = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
};
const day = (days: number) => dayKey(ago(days));
const at = (days: number, h = 10, m = 0) => {
  const d = ago(days);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

export const demoColls = (d: Data): Coll<any>[] => [
  d.doctors, d.services, d.patients, d.appts, d.visits, d.rxs, d.invoices, d.payments,
];

export const demoCount = (d: Data) => d.patients.items().filter((p: any) => p.demo).length;

export const demoTotal = (d: Data) => demoColls(d).reduce((n, c) => n + (c.items() as any[]).filter((x) => x.demo).length, 0);

/** يمسح كل السجلات التجريبية. يتخطى أي سجل ترفضه القواعد ويستمر، ويرجع عدد ما مُسح وما فشل. */
export async function clearDemo(d: Data, onProgress?: (done: number, total: number) => void) {
  const all: { c: Coll<any>; id: string }[] = [];
  for (const c of demoColls(d)) {
    let docs: { id: string; data: any }[] = [];
    try { docs = await c.allDocs(); } catch { docs = (c.items() as any[]).map((x) => ({ id: x.id, data: x })); }
    for (const doc of docs) if (doc.data?.demo) all.push({ c, id: doc.id });
  }
  const total = all.length;
  let n = 0;
  let failed = 0;
  for (let i = 0; i < all.length; i += 12) {
    const chunk = all.slice(i, i + 12);
    const res = await Promise.allSettled(chunk.map((x) => x.c.remove(x.id)));
    for (const r of res) { if (r.status === 'fulfilled') n++; else failed++; }
    onProgress?.(Math.min(i + 12, total), total);
  }
  return { deleted: n, failed, total };
}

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

export async function seedDemo(d: Data, byName: string) {
  const demo = true;
  const put = (c: Coll<any>, id: string, rec: Record<string, unknown>) =>
    c.set(id, { ...rec, demo, createdAt: at(30, 9), createdBy: 'demo-seed' });

  for (const [id, name, price] of SERVICES) await put(d.services, id, { name, price, active: true });
  for (const [id, name, specialty, phone, fee, room, slotMin] of DOCTORS) {
    await put(d.doctors, id, { name, specialty, phone, fee, room, slotMin, active: true, schedule: defaultSchedule() });
  }
  for (let i = 0; i < PATIENTS.length; i++) {
    const [id, name, gender, birth, phone, address, bloodType, allergies, chronic, nationalId] = PATIENTS[i];
    await put(d.patients, id, {
      fileNo: i + 1, name, nationalId, gender, birth, phone, phone2: '', address,
      bloodType, allergies, chronic, notes: '', emergencyName: '', emergencyPhone: '',
    });
  }

  const docName = (id: string) => DOCTORS.find((x) => x[0] === id)![1];
  const patName = (id: string) => PATIENTS.find((x) => x[0] === id)![1];
  const patPhone = (id: string) => PATIENTS.find((x) => x[0] === id)![4];

  const appts: { id: string; pt: string; dr: string; days: number; time: string; status: 'booked' | 'arrived' | 'done'; type: string }[] = [
    { id: 'ap-1', pt: 'pt-1', dr: 'dr-1', days: 1, time: '10:00', status: 'done', type: 'كشف' },
    { id: 'ap-2', pt: 'pt-2', dr: 'dr-3', days: 1, time: '11:00', status: 'done', type: 'استشارة' },
    { id: 'ap-3', pt: 'pt-3', dr: 'dr-2', days: 0, time: '10:30', status: 'arrived', type: 'كشف' },
    { id: 'ap-4', pt: 'pt-4', dr: 'dr-1', days: 0, time: '12:00', status: 'booked', type: 'متابعة' },
    { id: 'ap-5', pt: 'pt-5', dr: 'dr-2', days: 0, time: '13:00', status: 'booked', type: 'كشف' },
    { id: 'ap-6', pt: 'pt-6', dr: 'dr-3', days: 2, time: '11:30', status: 'done', type: 'استشارة' },
  ];
  for (const a of appts) {
    await put(d.appts, a.id, {
      patientId: a.pt, patientName: patName(a.pt), patientPhone: patPhone(a.pt),
      doctorId: a.dr, doctorName: docName(a.dr), date: day(a.days), time: a.time,
      duration: DOCTORS.find((x) => x[0] === a.dr)![6], type: a.type, status: a.status,
      notes: '', byName, visitId: a.status === 'done' ? 'vs-' + a.id : '',
    });
  }

  // ملف المريض يحمل قائمة أطبائه: القواعد تمنع الطبيب من فتح ملف لا يذكر اسمه.
  const patDoctors = new Map<string, string[]>();
  for (const a of appts) {
    const list = patDoctors.get(a.pt) ?? [];
    if (!list.includes(a.dr)) list.push(a.dr);
    patDoctors.set(a.pt, list);
  }
  for (const [pid, ids] of patDoctors) await put(d.patients, pid, { doctorIds: ids });

  const visits = [
    {
      id: 'vs-ap-1', appt: 'ap-1', pt: 'pt-1', dr: 'dr-1', days: 1,
      complaint: 'صداع ودوخة من ثلاثة أيام', diagnosis: 'ارتفاع في ضغط الدم',
      vitals: { bp: '150/95', pulse: 88, temp: 37.1, weight: 84, height: 172, sugar: 110 },
      rx: [
        { drug: 'كونكور ٥ مجم', dose: 'قرص', freq: 'مرة يومياً', duration: '٣٠ يوم', notes: 'صباحاً' },
        { drug: 'باراسيتامول ٥٠٠ مجم', dose: 'قرص', freq: 'عند اللزوم', duration: '٥ أيام', notes: '' },
      ] as RxItem[],
    },
    {
      id: 'vs-ap-2', appt: 'ap-2', pt: 'pt-2', dr: 'dr-3', days: 1,
      complaint: 'حكة واحمرار في الذراع', diagnosis: 'التهاب جلدي تحسسي',
      vitals: { bp: '120/80', pulse: 76, temp: 36.8, weight: 61, height: 160, sugar: null },
      rx: [
        { drug: 'كريم موضعي مرطب', dose: 'طبقة رقيقة', freq: 'مرتين يومياً', duration: '١٠ أيام', notes: 'على المنطقة المصابة' },
      ] as RxItem[],
    },
  ];

  for (const v of visits) {
    await put(d.visits, v.id, {
      patientId: v.pt, doctorId: v.dr, doctorName: docName(v.dr), apptId: v.appt, date: day(v.days),
      complaint: v.complaint, diagnosis: v.diagnosis, notes: '', followUp: day(v.days - 14), vitals: v.vitals,
    });
    await put(d.rxs, 'rx-' + v.id, {
      no: v.id === 'vs-ap-1' ? 1 : 2, patientId: v.pt, patientName: patName(v.pt),
      doctorId: v.dr, doctorName: docName(v.dr), visitId: v.id, date: day(v.days),
      items: v.rx, notes: '',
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
  // paid and its payment are written in one batch: the rules accept a paid amount only
  // alongside the payment document that explains it.
  const invBatch = writeBatch(db);
  for (const inv of invoices) {
    const subtotal = round2(inv.items.reduce((n, i) => n + i.qty * i.price, 0));
    const total = round2(subtotal - inv.discount);
    const payId = inv.paid > 0 ? 'pay-' + inv.id : '';
    if (inv.paid > 0) {
      invBatch.set(doc(db, PREFIX + '_payments', payId), {
        invoiceId: inv.id, invoiceNo: inv.no, patientId: inv.pt, patientName: patName(inv.pt),
        amount: inv.paid, method: 'cash', date: day(inv.days), at: at(inv.days, 12), byName,
        ...storeFields(), demo, createdAt: at(30, 9), createdBy: 'demo-seed',
      });
    }
    invBatch.set(doc(db, PREFIX + '_invoices', inv.id), {
      no: inv.no, date: day(inv.days), patientId: inv.pt, patientName: patName(inv.pt),
      doctorId: inv.dr, doctorName: docName(inv.dr), apptId: inv.no <= 3 ? 'ap-' + inv.no : '',
      items: inv.items, subtotal, discount: inv.discount, total, paid: inv.paid,
      lastMovementId: payId, lastMovementKind: 'payment', note: '',
      ...storeFields(), demo, createdAt: at(30, 9), createdBy: 'demo-seed',
    });
  }
  await invBatch.commit();

  // الأرقام تكمل من أكبر رقم موجود فعلاً، مش من رقم ثابت: الديمو يفضل 1..3، وأي سجل حقيقي
  // اتكتب قبل إعادة الضبط بيفضل رقمه واللي بعده يكمل من غيره (مفيش تكرار أرقام فواتير).
  const counters: Record<string, number> = { patient: 6, rx: 2, invoice: 3 };
  const maxNo = (docs: { data: () => Record<string, unknown> }[], field: string, floor: number) =>
    docs.reduce((m, x) => Math.max(m, Number(x.data()[field]) || 0), floor);
  try {
    const [inv, rx, pts] = await Promise.all([
      getDocs(collection(db, PREFIX + '_invoices')),
      getDocs(collection(db, PREFIX + '_prescriptions')),
      getDocs(collection(db, PREFIX + '_patients')),
    ]);
    counters['invoice'] = maxNo(inv.docs, 'no', counters['invoice']);
    counters['rx'] = maxNo(rx.docs, 'no', counters['rx']);
    counters['patient'] = maxNo(pts.docs, 'fileNo', counters['patient']);
  } catch {
    // القراءة اترفضت أو النت قطع: أرقام الديمو كافية والعداد هيكمل منها
  }
  await setDoc(doc(db, PREFIX + '_meta', 'counters_' + (currentStore.id || 'default')), { ...counters, ...storeFields() }, { merge: true });
  return PATIENTS.length;
}

/** زر «إعادة ضبط الديمو»: يمسح السجلات التجريبية ثم يحمّلها من جديد. */
export async function resetDemo(d: Data, byName: string, onProgress?: (done: number, total: number) => void) {
  const cleared = await clearDemo(d, onProgress);
  const patients = await seedDemo(d, byName);
  return { cleared, patients };
}
