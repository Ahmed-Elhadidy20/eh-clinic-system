import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { addDays, dateAr, dayKey, parseDay, timeAr, weekdayAr, num } from '../core/fmt';
import { AppForm, AppTable, Modal, Ui, type Col, type Field, type RowAction } from '../core/ui';
import { APPT_STATUS, Data, type Appt } from '../data';
import { InvoiceModal } from './invoice-modal';
import { VisitModal } from './visit-modal';

const TYPES = ['كشف', 'استشارة', 'متابعة', 'إجراء'].map((t) => ({ v: t, l: t }));

@Component({
  selector: 'app-appointments',
  imports: [AppTable, AppForm, Modal, VisitModal, InvoiceModal],
  template: `
    <div class="card">
      <div class="page-head"><h2>المواعيد</h2>
        @if (auth.can('appointments.edit')) { <button class="btn primary" (click)="book.set({ date: date(), type: 'كشف', doctorId: docFilter() || d.scopeDoctorId() })"><i class="ic ic-plus"></i> حجز موعد</button> }
      </div>
      <div class="toolbar" style="margin:12px 0">
        <div class="toolbar-group">
          <button class="btn sm" (click)="shift(-1)"><i class="ic ic-arrow-right"></i></button>
          <input class="input" style="width:170px" type="date" [value]="date()" (change)="date.set($any($event.target).value)" />
          <button class="btn sm" (click)="shift(1)"><i class="ic ic-arrow-left"></i></button>
          <button class="btn sm" (click)="date.set(today)">اليوم</button>
          <span class="chip">{{ weekday() }} · {{ dateAr(date()) }}</span>
        </div>
        <div class="picker" style="width:210px;max-width:100%">
          <input class="input" autocomplete="off" [value]="docOpen() ? docQ() : docLabel()"
            [placeholder]="docOpen() ? (docLabel() || 'اكتب اسم الطبيب…') : 'كل الأطباء'"
            (focus)="docOpen.set(true); docQ.set('')" (input)="docQ.set($any($event.target).value)" />
          @if (docOpen()) {
            <div class="pick-list">
              <button type="button" class="pick-item" [class.on]="!docFilter()" (click)="pickDocFilter('')">كل الأطباء</button>
              @for (x of docHits(); track x.id) { <button type="button" class="pick-item" [class.on]="docFilter() === x.id" (click)="pickDocFilter(x.id)">{{ x.name }}</button> }
              @if (!docHits().length) { <div class="pick-empty">مفيش طبيب بالاسم ده</div> }
            </div>
          }
        </div>
        <span class="muted small">{{ num(rows().length) }} موعد</span>
      </div>
      <app-table [rows]="rows()" [cols]="cols" [actions]="acts()" csv="appointments" [title]="'المواعيد'" [searchable]="false" empty="لا مواعيد في هذا اليوم" />
    </div>

    @if (book(); as f) {
      <app-modal title="حجز موعد" width="640px" (closed)="book.set(null)">
        <app-form [fields]="fields()" [value]="f" submitLabel="تأكيد الحجز" [busy]="busy()" (changed)="book.set($event)" (save)="saveBook($event)" (cancel)="book.set(null)" />
        @if (f['doctorId'] && f['date'] && !slots().length) { <div class="warn-box" style="margin-top:10px">لا توجد مواعيد متاحة لهذا الطبيب في هذا اليوم (إجازة أو محجوز بالكامل).</div> }
      </app-modal>
    }
    @if (visit(); as a) {
      @if (d.patients.get(a.patientId); as pt) {
        <app-visit-modal [patient]="pt" [appt]="a" [doctor]="d.doctors.get(a.doctorId)" (closed)="visit.set(null)" />
      }
    }
    @if (inv(); as a) {
      @if (d.patients.get(a.patientId); as pt) { <app-invoice-modal [fixedPatient]="pt" [presetDoctor]="d.doctors.get(a.doctorId)" [apptId]="a.id" (closed)="inv.set(null)" /> }
    }
  `,
})
export class Appointments {
  async del(a: Appt) {
    const linked = this.d.visits.items().some((v) => v.apptId === a.id) || this.d.invoices.items().some((i) => i.apptId === a.id);
    if (linked) return this.ui.error('لا يمكن حذف موعد له كشف أو فاتورة مسجلة. ألغِه بدل حذفه.');
    if (!(await this.ui.confirm('حذف الموعد؟', 'حذف', true))) return;
    try { await this.d.appts.remove(a.id); this.ui.toast('تم حذف الموعد'); } catch (e) { this.ui.error(e); }
  }
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected num = num; protected dateAr = dateAr;
  protected today = dayKey();
  protected date = signal(dayKey());
  protected docFilter = signal('');
  protected docQ = signal(''); protected docOpen = signal(false);
  protected docLabel = computed(() => { const id = this.docFilter(); return id ? (this.d.doctors.get(id)?.name ?? '') : ''; });
  protected docHits = computed(() => {
    const q = this.docQ().trim().toLowerCase();
    const all = this.doctorOptions();
    return (q ? all.filter((x) => (x.name || '').toLowerCase().includes(q)) : all).slice(0, 12);
  });
  pickDocFilter(id: string) { this.docFilter.set(id); this.docQ.set(''); this.docOpen.set(false); }
  @HostListener('document:pointerdown', ['$event'])
  closeDocPick(e: PointerEvent) { const t = e.target as HTMLElement | null; if (!t || !t.closest('.picker')) this.docOpen.set(false); }
  protected book = signal<Record<string, any> | null>(null);
  protected visit = signal<Appt | null>(null);
  protected inv = signal<Appt | null>(null);
  protected busy = signal(false);
  protected weekday = computed(() => weekdayAr(parseDay(this.date())));
  shift(n: number) { this.date.set(dayKey(addDays(parseDay(this.date()), n))); }
  protected rows = computed(() => this.d.appts.items().filter((a) => a.date === this.date() && (!this.docFilter() || a.doctorId === this.docFilter()) && (!this.d.scopeDoctorId() || a.doctorId === this.d.scopeDoctorId())).sort((a, b) => a.time.localeCompare(b.time)));
  /** المدير يرى كل الأطباء؛ الطبيب المرتبط بحساب يرى نفسه فقط. */
  protected doctorOptions = computed(() => { const s = this.d.scopeDoctorId(); return s ? this.d.doctors.items().filter((x) => x.id === s) : this.d.doctors.items(); });
  protected cols: Col<Appt>[] = [
    { label: 'الوقت', val: (a) => timeAr(a.time), raw: (a) => a.time },
    { label: 'المريض', val: (a) => a.patientName },
    { label: 'الهاتف', val: (a) => a.patientPhone, cls: 'ltr' },
    { label: 'الطبيب', val: (a) => a.doctorName },
    { label: 'النوع', val: (a) => a.type },
    { label: 'الحالة', badge: (a) => APPT_STATUS[a.status] },
  ];
  protected acts = computed<RowAction<Appt>[]>(() => {
    const edit = this.auth.can('appointments.edit');
    return [
      ...(edit ? [
        { label: 'وصل', icon: '🙋', show: (a: Appt) => a.status === 'booked', run: (a: Appt) => this.setStatus(a, 'arrived') },
      ] : []),
      ...(this.auth.can('medical.edit') ? [{ label: 'الكشف', icon: '🩺', kind: 'primary' as const, show: (a: Appt) => ['booked', 'arrived'].includes(a.status), run: (a: Appt) => this.visit.set(a) }] : []),
      ...(this.auth.can('billing.edit') ? [{ label: 'فاتورة', icon: '🧾', show: (a: Appt) => a.status !== 'cancelled' && !this.d.invoices.items().some((i) => i.apptId === a.id), run: (a: Appt) => this.inv.set(a) }] : []),
      ...(edit ? [
        { label: 'لم يحضر', icon: '🚫', show: (a: Appt) => a.status === 'booked' || a.status === 'arrived', run: (a: Appt) => this.setStatus(a, 'noshow') },
        { label: 'حذف', icon: '🗑', kind: 'danger' as const, run: (a: Appt) => this.del(a) },
        { label: 'إلغاء', icon: '✖', kind: 'danger' as const, show: (a: Appt) => a.status === 'booked' || a.status === 'arrived', run: (a: Appt) => this.cancel(a) },
      ] : []),
    ];
  });
  protected slots = computed(() => { const f = this.book(); return f ? this.d.freeSlots(f['doctorId'], f['date']) : []; });
  protected fields = computed<Field[]>(() => [
    { key: 'patientId', label: 'المريض', type: 'select', required: true, full: true, options: this.d.patients.items().map((p) => ({ v: p.id, l: `${p.name} — ${p.phone}` })) },
    { key: 'doctorId', label: 'الطبيب', type: 'select', required: true, options: this.d.doctors.items().filter((x) => x.active && (!this.d.scopeDoctorId() || x.id === this.d.scopeDoctorId())).map((x) => ({ v: x.id, l: x.name + ' — ' + x.specialty })) },
    { key: 'date', label: 'التاريخ', type: 'date', required: true, validate: (v) => (v['date'] < dayKey() ? 'لا يمكن الحجز في تاريخ سابق' : null) },
    { key: 'time', label: 'الموعد المتاح', type: 'select', required: true, options: this.slots().map((t) => ({ v: t, l: timeAr(t) })) },
    { key: 'type', label: 'نوع الزيارة', type: 'select', required: true, options: TYPES },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]);
  async saveBook(v: Record<string, any>) {
    const patient = this.d.patients.get(v['patientId']), doctor = this.d.doctors.get(v['doctorId']);
    if (!patient || !doctor) return;
    if (this.d.appts.items().some((a) => a.patientId === patient.id && a.date === v['date'] && a.doctorId === doctor.id && ['booked', 'arrived'].includes(a.status))) return this.ui.toast('لدى المريض حجز آخر مع نفس الطبيب في نفس اليوم', 'err');
    this.busy.set(true);
    try { await this.d.book({ patient, doctor, date: v['date'], time: v['time'], type: v['type'], notes: v['notes'] }); this.date.set(v['date']); this.book.set(null); this.ui.toast('تم الحجز'); }
    catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
  async setStatus(a: Appt, s: Appt['status']) { await this.d.appts.update(a.id, { status: s }); this.ui.toast('تم التحديث'); }
  async cancel(a: Appt) { if (await this.ui.confirm(`إلغاء موعد ${a.patientName}؟`, 'إلغاء الموعد', true)) await this.setStatus(a, 'cancelled'); }
}
