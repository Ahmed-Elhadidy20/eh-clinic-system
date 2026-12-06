import { Injectable, computed, inject } from '@angular/core';
import { doc, increment, writeBatch } from 'firebase/firestore';
import { Auth } from './core/auth';
import { db } from './core/firebase';
import { dayKey, num, round2, sumBy } from './core/fmt';
import { Meta } from './core/meta-store';
import { Coll, type Base } from './core/store';

export interface DaySched { on: boolean; from: string; to: string }
export interface Doctor extends Base { name: string; specialty: string; phone: string; fee: number; room: string; slotMin: number; active: boolean; schedule: Record<string, DaySched>; uid?: string }
export interface Patient extends Base {
  fileNo: number; name: string; nationalId: string; gender: string; birth: string; phone: string; phone2: string; address: string;
  bloodType: string; allergies: string; chronic: string; notes: string; emergencyName: string; emergencyPhone: string;
}
export interface Appt extends Base {
  patientId: string; patientName: string; patientPhone: string; doctorId: string; doctorName: string; date: string; time: string; duration: number;
  type: string; status: 'booked' | 'arrived' | 'done' | 'cancelled' | 'noshow'; notes: string; byName: string; visitId?: string;
}
export interface Visit extends Base {
  patientId: string; doctorId: string; doctorName: string; apptId: string; date: string;
  complaint: string; diagnosis: string; notes: string; followUp: string;
  vitals: { bp: string; pulse: number | null; temp: number | null; weight: number | null; height: number | null; sugar: number | null };
}
export interface RxItem { drug: string; dose: string; freq: string; duration: string; notes: string }
export interface Rx extends Base { no: number; patientId: string; patientName: string; doctorId: string; doctorName: string; visitId: string; date: string; items: RxItem[]; notes: string }
export interface Service extends Base { name: string; price: number; active: boolean }
export interface InvItem { name: string; qty: number; price: number }
export interface Invoice extends Base {
  no: number; date: string; patientId: string; patientName: string; doctorId: string; doctorName: string; apptId: string;
  items: InvItem[]; subtotal: number; discount: number; total: number; paid: number; note: string;
}
export interface Payment extends Base { invoiceId: string; invoiceNo: number; patientId: string; patientName: string; amount: number; method: string; date: string; at: string; byName: string }

export const APPT_STATUS: Record<string, { t: string; k: 'success' | 'warn' | 'danger' | 'info' | 'muted' }> = {
  booked: { t: 'محجوز', k: 'info' }, arrived: { t: 'وصل', k: 'warn' }, done: { t: 'تم الكشف', k: 'success' },
  cancelled: { t: 'ملغي', k: 'muted' }, noshow: { t: 'لم يحضر', k: 'danger' },
};
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const defaultSchedule = (): Record<string, DaySched> =>
  Object.fromEntries(DAYS.map((_, i) => [String(i), { on: i !== 5, from: '10:00', to: '16:00' }]));
export const invStatus = (i: Invoice) => (i.paid >= i.total ? 'paid' : i.paid > 0 ? 'part' : 'unpaid');

@Injectable({ providedIn: 'root' })
export class Data {
  private auth = inject(Auth);
  readonly meta = inject(Meta);
  readonly doctors = new Coll<Doctor>('clinicsys_doctors', 'doctors.view');
  readonly patients = new Coll<Patient>('clinicsys_patients', 'patients.view');
  readonly appts = new Coll<Appt>('clinicsys_appointments', 'appointments.view', { field: 'date', days: 400 });
  readonly visits = new Coll<Visit>('clinicsys_visits', 'medical.view');
  readonly rxs = new Coll<Rx>('clinicsys_prescriptions', 'medical.view');
  readonly services = new Coll<Service>('clinicsys_services', 'doctors.view');
  readonly invoices = new Coll<Invoice>('clinicsys_invoices', 'billing.view', { field: 'date', days: 800 });
  readonly payments = new Coll<Payment>('clinicsys_payments', 'billing.view', { field: 'date', days: 800 });

  private me() { const p = this.auth.profile()!; return { id: p.uid, name: p.name }; }
  private ref(c: string, id: string) { return doc(db, 'clinicsys_' + c, id); }

  /**
   * سجل الطبيب المرتبط بحساب المستخدم الحالي (doctor.uid === uid المستخدم).
   * المدير لا يُقيَّد بأي طبيب، فيرى كل شيء كما كان.
   */
  readonly myDoctor = computed<Doctor | undefined>(() => {
    const p = this.auth.profile();
    if (!p || this.auth.isAdmin) return undefined;
    return this.doctors.items().find((d) => d.uid === p.uid);
  });
  /** معرّف الطبيب الذي تُقيَّد به الشاشات، أو '' لمن لا يُقيَّد (المدير أو حساب غير مرتبط بطبيب). */
  readonly scopeDoctorId = computed(() => this.myDoctor()?.id ?? '');
  /** كل معرّفات الطبيب المقبولة في السجلات: معرّف سجله، ومعرّف حساب الدخول (سجلات قديمة كُتبت قبل الربط). */
  readonly scopeDoctorIds = computed<Set<string>>(() => { const m = this.myDoctor(); return new Set(m ? [m.id, ...(m.uid ? [m.uid] : [])] : []); });
  /** مرضى الطبيب الحالي: كل من له معه موعد أو زيارة. */
  readonly myPatientIds = computed<Set<string>>(() => {
    const id = this.scopeDoctorId();
    const s = new Set<string>();
    if (!id) return s;
    for (const a of this.appts.items()) if (a.doctorId === id) s.add(a.patientId);
    for (const v of this.visits.items()) if (this.scopeDoctorIds().has(v.doctorId)) s.add(v.patientId);
    return s;
  });

  /** Times (HH:MM) still free for a doctor on a date, based on the weekly schedule and existing bookings. */
  freeSlots(doctorId: string, date: string, ignoreApptId = ''): string[] {
    const d = this.doctors.get(doctorId); if (!d || !date) return [];
    const [y, m, dd] = date.split('-').map(Number);
    const sc = d.schedule?.[String(new Date(y, m - 1, dd).getDay())];
    if (!sc?.on) return [];
    const step = d.slotMin || 20;
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const taken = new Set(this.appts.items().filter((a) => a.doctorId === doctorId && a.date === date && !['cancelled', 'noshow'].includes(a.status) && a.id !== ignoreApptId).map((a) => a.time));
    const out: string[] = [];
    for (let t = toMin(sc.from); t + step <= toMin(sc.to); t += step) {
      const hh = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
      if (!taken.has(hh)) out.push(hh);
    }
    if (date === dayKey()) { const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes(); return out.filter((t) => toMin(t) > nowMin); }
    return out;
  }

  async registerPatient(v: Record<string, any>) {
    const fileNo = await this.meta.next('patient');
    return this.patients.add({ ...v, fileNo });
  }

  /**
   * يحذف ملف المريض مع مواعيده وزياراته وروشتاته.
   * السجلات المالية (الفواتير والمدفوعات) لا تُحذف مع الملف أبداً: إن وُجدت فاتورة أو دفعة
   * يُرفض الحذف برسالة واضحة، لأن حذف الفواتير يمحو أرقام إيرادات موثّقة.
   */
  async deletePatient(id: string) {
    const invs = this.invoices.items().filter((x) => x.patientId === id);
    const pays = this.payments.items().filter((x) => x.patientId === id);
    if (invs.length || pays.length) {
      const parts: string[] = [];
      if (invs.length) parts.push(`${num(invs.length)} فاتورة`);
      if (pays.length) parts.push(`${num(pays.length)} دفعة`);
      throw new Error(`لا يمكن حذف الملف: للمريض ${parts.join(' و')} مسجّلة. السجلات المالية لا تُحذف مع الملف.`);
    }
    const rxs = this.rxs.items().filter((x) => x.patientId === id);
    const visits = this.visits.items().filter((x) => x.patientId === id);
    const appts = this.appts.items().filter((x) => x.patientId === id);
    for (const x of rxs) await this.rxs.remove(x.id);
    for (const x of visits) await this.visits.remove(x.id);
    for (const x of appts) await this.appts.remove(x.id);
    await this.patients.remove(id);
    if (this.patients.items().some((p) => p.id === id)) throw new Error('لم يُحذف الملف — تحقق من صلاحيتك ثم أعد المحاولة.');
  }

  async book(v: { patient: Patient; doctor: Doctor; date: string; time: string; type: string; notes: string }) {
    if (!this.freeSlots(v.doctor.id, v.date).includes(v.time)) throw new Error('هذا الموعد لم يعد متاحاً');
    return this.appts.add({
      patientId: v.patient.id, patientName: v.patient.name, patientPhone: v.patient.phone, doctorId: v.doctor.id, doctorName: v.doctor.name,
      date: v.date, time: v.time, duration: v.doctor.slotMin, type: v.type, status: 'booked', notes: v.notes, byName: this.me().name,
    });
  }

  /** Save the visit, optional prescription, and mark the appointment done (one atomic batch). */
  async saveVisit(v: { appt?: Appt; patient: Patient; doctor: { id: string; name: string }; visit: Omit<Visit, 'id'>; rx: RxItem[]; rxNotes: string }) {
    const b = writeBatch(db);
    const st = new Date().toISOString();
    const vid = this.visits.newId();
    b.set(this.ref('visits', vid), { ...v.visit, createdAt: st, createdBy: this.me().id });
    if (v.rx.length) {
      const no = await this.meta.next('rx');
      b.set(this.ref('prescriptions', this.rxs.newId()), {
        no, patientId: v.patient.id, patientName: v.patient.name, doctorId: v.doctor.id, doctorName: v.doctor.name, visitId: vid,
        date: v.visit.date, items: v.rx, notes: v.rxNotes, createdAt: st, createdBy: this.me().id,
      });
    }
    if (v.appt) b.update(this.ref('appointments', v.appt.id), { status: 'done', visitId: vid, updatedAt: st });
    await b.commit();
    return vid;
  }

  async createInvoice(v: { patient: Patient; doctor?: Doctor; apptId: string; items: InvItem[]; discount: number; note: string; paid: number; method: string }) {
    const subtotal = round2(sumBy(v.items, (i) => i.qty * i.price));
    const total = round2(subtotal - v.discount);
    if (total < 0) throw new Error('الخصم أكبر من الإجمالي');
    if (v.paid > total) throw new Error('المدفوع أكبر من الإجمالي');
    const no = await this.meta.next('invoice');
    const m = this.me(), st = new Date();
    const b = writeBatch(db);
    const iid = this.invoices.newId();
    const payId = v.paid > 0 ? this.payments.newId() : '';
    b.set(this.ref('invoices', iid), {
      no, date: dayKey(st), patientId: v.patient.id, patientName: v.patient.name, doctorId: v.doctor?.id ?? '', doctorName: v.doctor?.name ?? '',
      apptId: v.apptId, items: v.items, subtotal, discount: v.discount, total, paid: v.paid, lastMovementId: payId, note: v.note, createdAt: st.toISOString(), createdBy: m.id,
    });
    if (v.paid > 0) {
      b.set(this.ref('payments', payId), {
        invoiceId: iid, invoiceNo: no, patientId: v.patient.id, patientName: v.patient.name, amount: v.paid, method: v.method,
        date: dayKey(st), at: st.toISOString(), byName: m.name, createdAt: st.toISOString(), createdBy: m.id,
      });
    }
    await b.commit();
    return { id: iid, no };
  }

  async pay(inv: Invoice, amount: number, method: string) {
    const m = this.me(), st = new Date();
    const b = writeBatch(db);
    const payId = this.payments.newId();
    b.set(this.ref('payments', payId), {
      invoiceId: inv.id, invoiceNo: inv.no, patientId: inv.patientId, patientName: inv.patientName, amount, method,
      date: dayKey(st), at: st.toISOString(), byName: m.name, createdAt: st.toISOString(), createdBy: m.id,
    });
    b.update(this.ref('invoices', inv.id), { paid: increment(amount), updatedAt: st.toISOString(), lastMovementId: payId, lastMovementKind: 'payment' });
    await b.commit();
  }
}
