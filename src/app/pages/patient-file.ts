import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Auth } from '../core/auth';
import { ageFrom, dateAr, docName, esc, money, num, sumBy, timeAr } from '../core/fmt';
import { logoTag, printDoc } from '../core/print';
import { AppForm, AppTable, Modal, Ui, type Col, type Field } from '../core/ui';
import { APPT_STATUS, Data, invStatus, type Patient, type Rx } from '../data';
import { VisitModal } from './visit-modal';
import { BLOOD } from './patients';
import { printRx } from './prescriptions';

@Component({
  selector: 'app-patient-file',
  imports: [RouterLink, AppTable, AppForm, Modal, VisitModal],
  template: `
    @if (p(); as p) {
      <div class="card">
        <div class="page-head">
          <div class="row"><span class="avatar" style="width:54px;height:54px;font-size:22px">{{ p.name[0] }}</span>
            <div><h2>{{ p.name }}</h2><div class="muted small">ملف رقم {{ num(p.fileNo) }} · {{ p.gender }} @if (p.birth) { · {{ num(age(p)!) }} سنة }</div></div></div>
          <div class="row" style="flex-wrap:wrap">
            @if (auth.can('medical.edit')) { <button class="btn primary" (click)="visit.set(true)"><i class="ic ic-stethoscope"></i> كشف جديد</button> }
            @if (auth.can('patients.edit')) { <button class="btn" (click)="edit.set({ ...p })"><i class="ic ic-edit"></i> تعديل البيانات</button> }
            @if (auth.can('patients.edit')) { <button class="btn danger" (click)="remove(p)"><i class="ic ic-trash"></i> حذف المريض</button> }
            <button class="btn" (click)="printFile(p)"><i class="ic ic-printer"></i> طباعة الملف</button>
            <a class="btn" routerLink="/patients"><i class="ic ic-arrow-left"></i> المرضى</a>
          </div>
        </div>
        @if (p.allergies) { <div class="warn-box" style="margin-top:12px;background:var(--danger-soft);color:var(--danger)"><i class="ic ic-alert"></i> حساسية: {{ p.allergies }}</div> }
        @if (p.chronic) { <div class="warn-box" style="margin-top:8px">أمراض مزمنة: {{ p.chronic }}</div> }
      </div>
      <div class="tabs no-print">
        @for (t of tabs(); track t.k) { <button [class.on]="tab() === t.k" (click)="tab.set(t.k)">{{ t.l }}</button> }
      </div>
      @switch (tab()) {
        @case ('info') {
          <div class="card"><dl class="kv">
            <dt>الهاتف</dt><dd class="ltr">{{ p.phone }} {{ p.phone2 ? ' / ' + p.phone2 : '' }}</dd>
            <dt>الرقم القومي</dt><dd class="ltr">{{ p.nationalId || '—' }}</dd>
            <dt>تاريخ الميلاد</dt><dd>{{ p.birth ? dateAr(p.birth) : '—' }}</dd>
            <dt>فصيلة الدم</dt><dd>{{ p.bloodType || '—' }}</dd>
            <dt>العنوان</dt><dd>{{ p.address || '—' }}</dd>
            <dt>للطوارئ</dt><dd>{{ p.emergencyName || '—' }} <span class="ltr">{{ p.emergencyPhone }}</span></dd>
            <dt>ملاحظات</dt><dd>{{ p.notes || '—' }}</dd>
            <dt>تاريخ التسجيل</dt><dd>{{ dateAr(p.createdAt?.slice(0, 10)) }}</dd>
          </dl></div>
        }
        @case ('visits') {
          @for (v of visits(); track v.id) {
            <div class="card">
              <h3>{{ dateAr(v.date) }} · {{ docName(v.doctorName) }} @if (v.followUp) { <span class="badge b-info">متابعة {{ dateAr(v.followUp) }}</span> }</h3>
              <dl class="kv"><dt>الشكوى</dt><dd>{{ v.complaint }}</dd><dt>التشخيص</dt><dd class="bold">{{ v.diagnosis }}</dd>
                @if (v.notes) { <dt>الخطة</dt><dd>{{ v.notes }}</dd> }
                <dt>العلامات الحيوية</dt><dd>{{ vitals(v) }}</dd></dl>
            </div>
          } @empty { <div class="card empty">لا توجد زيارات مسجلة</div> }
        }
        @case ('rx') { <div class="card"><app-table [rows]="rxs()" [cols]="rxCols" csv="patient-prescriptions" [title]="'روشتات المريض'" [actions]="[{ label: 'طباعة', icon: '🖨', run: printRxRow }]" [searchable]="false" /></div> }
        @case ('appts') { <div class="card"><app-table [rows]="appts()" [cols]="apCols" csv="patient-appointments" [title]="'مواعيد المريض'" [searchable]="false" /></div> }
        @case ('bill') {
          <div class="grid g-3">
            <div class="card stat"><div><div class="label">إجمالي الفواتير</div><div class="value">{{ money(billTotal()) }}</div></div></div>
            <div class="card stat"><div><div class="label">المدفوع</div><div class="value up">{{ money(billPaid()) }}</div></div></div>
            <div class="card stat"><div><div class="label">المتبقي على المريض</div><div class="value down">{{ money(billTotal() - billPaid()) }}</div></div></div>
          </div>
          <div class="card"><app-table [rows]="invs()" [cols]="invCols" csv="patient-invoices" [title]="'فواتير المريض'" [searchable]="false" /></div>
        }
      }
      @if (visit()) { <app-visit-modal [patient]="p" (closed)="visit.set(false)" /> }
      @if (edit(); as f) {
        <app-modal title="تعديل بيانات المريض" width="720px" (closed)="edit.set(null)">
          <app-form [fields]="fields" [value]="f" (save)="saveEdit(p, $event)" (cancel)="edit.set(null)" />
        </app-modal>
      }
    } @else {
      <div class="card empty">{{ d.patients.loaded() ? 'المريض غير موجود' : 'جارٍ التحميل…' }}</div>
    }
  `,
})
export class PatientFile {
  protected docName = docName;
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  private router = inject(Router);
  protected num = num; protected dateAr = dateAr; protected money = money;
  private id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((m) => m.get('id') ?? '')), { initialValue: '' });
  protected p = computed(() => { const x = this.d.patients.get(this.id()); return x && (!this.d.scopeDoctorId() || this.d.myPatientIds().has(x.id)) ? x : undefined; });
  private mine = (docId: string) => !this.d.scopeDoctorId() || this.d.scopeDoctorIds().has(docId);
  protected tab = signal<'info' | 'visits' | 'rx' | 'appts' | 'bill'>('info');
  protected visit = signal(false);
  protected edit = signal<Record<string, any> | null>(null);
  protected tabs = computed(() => [
    { k: 'info', l: 'البيانات' },
    ...(this.auth.can('medical.view') ? [{ k: 'visits', l: 'الزيارات والتشخيص' }, { k: 'rx', l: 'الروشتات' }] : []),
    ...(this.auth.can('appointments.view') ? [{ k: 'appts', l: 'المواعيد' }] : []),
    ...(this.auth.can('billing.view') ? [{ k: 'bill', l: 'الحسابات' }] : []),
  ] as { k: 'info' | 'visits' | 'rx' | 'appts' | 'bill'; l: string }[]);
  protected visits = computed(() => this.d.visits.items().filter((v) => v.patientId === this.id() && this.mine(v.doctorId)).sort((a, b) => b.date.localeCompare(a.date)));
  protected rxs = computed(() => this.d.rxs.items().filter((v) => v.patientId === this.id() && this.mine(v.doctorId)).sort((a, b) => b.no - a.no));
  protected appts = computed(() => this.d.appts.items().filter((v) => v.patientId === this.id() && this.mine(v.doctorId)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)));
  protected invs = computed(() => this.d.invoices.items().filter((v) => v.patientId === this.id()).sort((a, b) => b.no - a.no));
  protected billTotal = computed(() => sumBy(this.invs(), (i) => i.total));
  protected billPaid = computed(() => sumBy(this.invs(), (i) => i.paid));
  protected rxCols: Col<Rx>[] = [
    { label: 'رقم', val: (r) => num(r.no) }, { label: 'التاريخ', val: (r) => dateAr(r.date), raw: (r) => r.date },
    { label: 'الطبيب', val: (r) => r.doctorName }, { label: 'الأدوية', val: (r) => r.items.map((i) => i.drug).join('، ') },
  ];
  protected apCols: Col<any>[] = [
    { label: 'التاريخ', val: (a) => dateAr(a.date), raw: (a) => a.date }, { label: 'الوقت', val: (a) => timeAr(a.time), raw: (a) => a.time }, { label: 'الطبيب', val: (a) => a.doctorName },
    { label: 'النوع', val: (a) => a.type }, { label: 'الحالة', badge: (a) => APPT_STATUS[a.status] },
  ];
  protected invCols: Col<any>[] = [
    { label: 'رقم', val: (i) => num(i.no) }, { label: 'التاريخ', val: (i) => dateAr(i.date) }, { label: 'الإجمالي', val: (i) => money(i.total) },
    { label: 'المدفوع', val: (i) => money(i.paid) },
    { label: 'الحالة', badge: (i) => ({ paid: { t: 'مدفوعة', k: 'success' as const }, part: { t: 'جزئي', k: 'warn' as const }, unpaid: { t: 'غير مدفوعة', k: 'danger' as const } })[invStatus(i)] },
  ];
  protected fields: Field[] = [
    { key: 'name', label: 'الاسم', required: true, minLen: 6, full: true },
    { key: 'gender', label: 'النوع', type: 'select', required: true, options: [{ v: 'ذكر', l: 'ذكر' }, { v: 'أنثى', l: 'أنثى' }] },
    { key: 'birth', label: 'تاريخ الميلاد', type: 'date', required: true },
    { key: 'phone', label: 'الهاتف', type: 'tel', required: true }, { key: 'phone2', label: 'هاتف آخر', type: 'tel' },
    { key: 'nationalId', label: 'الرقم القومي', pattern: /^\d{14}$/, patternMsg: 'الرقم القومي 14 رقماً' },
    { key: 'bloodType', label: 'فصيلة الدم', type: 'select', options: BLOOD },
    { key: 'address', label: 'العنوان', full: true },
    { key: 'allergies', label: 'الحساسية', full: true }, { key: 'chronic', label: 'أمراض مزمنة', full: true },
    { key: 'emergencyName', label: 'اسم شخص للطوارئ' }, { key: 'emergencyPhone', label: 'هاتفه', type: 'tel' },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
  ];
  age(p: Patient) { return ageFrom(p.birth); }
  vitals(v: any) {
    const x = v.vitals ?? {}; const o: string[] = [];
    if (x.bp) o.push('ضغط ' + x.bp); if (x.pulse) o.push('نبض ' + x.pulse); if (x.temp) o.push('حرارة ' + x.temp); if (x.weight) o.push('وزن ' + x.weight);
    if (x.height) o.push('طول ' + x.height); if (x.sugar) o.push('سكر ' + x.sugar);
    return o.join(' · ') || '—';
  }
  printRxRow = (r: Rx) => printRx(r, this.d.meta.settings());
  async saveEdit(p: Patient, v: Record<string, any>) {
    try { await this.d.patients.update(p.id, v); this.edit.set(null); this.ui.toast('تم التحديث'); } catch (e) { this.ui.error(e); }
  }
  async remove(p: Patient) {
    if (!(await this.ui.confirm('حذف ملف المريض ' + p.name + ' مع مواعيده وزياراته وروشتاته؟ الفواتير والمدفوعات لا تُحذف مع الملف؛ إن كانت له فاتورة يُرفض الحذف.', 'حذف نهائي', true))) return;
    try { await this.d.deletePatient(p.id); this.ui.toast('تم حذف ملف المريض'); this.router.navigate(['/patients']); }
    catch (e) { this.ui.error(e); }
  }
  printFile(p: Patient) {
    const rows = this.visits().map((v) => `<tr><td>${dateAr(v.date)}</td><td>${esc(v.doctorName)}</td><td>${esc(v.complaint)}</td><td>${esc(v.diagnosis)}</td></tr>`).join('');
    printDoc('ملف ' + p.name, `${logoTag(this.d.meta.get('logo'))}<h1>${esc(this.d.meta.get('clinicName'))}</h1><div class="c muted">ملف مريض</div>
      <div class="box"><div class="b">${esc(p.name)} — ملف رقم ${num(p.fileNo)}</div><div>${p.gender} · ${p.birth ? num(ageFrom(p.birth)!) + ' سنة' : ''} · ${esc(p.phone)}</div>
      <div>فصيلة الدم: ${esc(p.bloodType || '—')} · حساسية: ${esc(p.allergies || 'لا يوجد')} · أمراض مزمنة: ${esc(p.chronic || 'لا يوجد')}</div></div>
      <h2>الزيارات</h2><table><thead><tr><th>التاريخ</th><th>الطبيب</th><th>الشكوى</th><th>التشخيص</th></tr></thead><tbody>${rows}</tbody></table>`);
  }
}
void RouterLink;
