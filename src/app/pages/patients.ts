import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../core/auth';
import { ageFrom, dateAr } from '../core/fmt';
import { AppForm, AppTable, Modal, Ui, type Col, type Field } from '../core/ui';
import { Data, type Patient } from '../data';
import { num } from '../core/fmt';

export const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ v: b, l: b }));

@Component({
  selector: 'app-patients',
  imports: [AppTable, AppForm, Modal],
  template: `
    <div class="card">
      <div class="page-head"><h2>المرضى ({{ num(rows().length) }})</h2>
        @if (auth.can('patients.edit')) { <button class="btn primary" (click)="form.set({ gender: 'ذكر' })"><i class="ic ic-plus"></i> تسجيل مريض جديد</button> }
      </div>
      <app-table [rows]="rows()" [cols]="cols" csv="patients" [title]="'المرضى'" [clickable]="true" (rowClick)="open($event)" placeholder="بحث بالاسم أو الهاتف أو الرقم القومي أو رقم الملف…" [searchKeys]="key" />
    </div>
    @if (form(); as f) {
      <app-modal title="تسجيل مريض جديد" width="720px" (closed)="form.set(null)">
        <app-form [fields]="fields" [value]="f" [busy]="busy()" (save)="save($event)" (cancel)="form.set(null)" />
      </app-modal>
    }
  `,
})
export class Patients {
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  private router = inject(Router);
  protected num = num;
  protected form = signal<Record<string, any> | null>(null);
  protected busy = signal(false);
  protected rows = computed(() => { const ids = this.d.myPatientIds(); return [...this.d.patients.items()].filter((p) => !this.d.scopeDoctorId() || ids.has(p.id)).sort((a, b) => b.fileNo - a.fileNo); });
  protected key = (p: Patient) => `${p.name} ${p.phone} ${p.phone2} ${p.nationalId} ${p.fileNo}`;
  protected cols: Col<Patient>[] = [
    { label: 'ملف', val: (p) => num(p.fileNo), raw: (p) => p.fileNo },
    { label: 'الاسم', val: (p) => p.name },
    { label: 'السن', val: (p) => (p.birth ? num(ageFrom(p.birth)!) : '—'), raw: (p) => ageFrom(p.birth) ?? 0 },
    { label: 'النوع', val: (p) => p.gender },
    { label: 'الهاتف', val: (p) => p.phone, cls: 'ltr' },
    { label: 'حساسية', badge: (p) => (p.allergies ? { t: p.allergies.slice(0, 18), k: 'danger' } : null) },
    { label: 'سُجل', val: (p) => dateAr(p.createdAt?.slice(0, 10)) },
  ];
  protected fields: Field[] = [
    { key: 'name', label: 'الاسم الرباعي', required: true, minLen: 6, full: true, validate: (v) => (String(v['name']).trim().split(/\s+/).length < 2 ? 'أدخل الاسم الأول والأخير على الأقل' : null) },
    { key: 'gender', label: 'النوع', type: 'select', required: true, options: [{ v: 'ذكر', l: 'ذكر' }, { v: 'أنثى', l: 'أنثى' }] },
    { key: 'birth', label: 'تاريخ الميلاد', type: 'date', required: true, max: undefined, validate: (v) => (v['birth'] > new Date().toISOString().slice(0, 10) ? 'التاريخ في المستقبل' : null) },
    { key: 'phone', label: 'الهاتف', type: 'tel', required: true, validate: (v) => (this.d.patients.items().some((p) => p.phone === v['phone'] && p.name === v['name']) ? 'هذا المريض مسجل بنفس الاسم والهاتف' : null) },
    { key: 'phone2', label: 'هاتف آخر', type: 'tel' },
    { key: 'nationalId', label: 'الرقم القومي', pattern: /^\d{14}$/, patternMsg: 'الرقم القومي 14 رقماً', validate: (v) => (v['nationalId'] && this.d.patients.items().some((p) => p.nationalId === v['nationalId']) ? 'الرقم القومي مسجل لمريض آخر' : null) },
    { key: 'bloodType', label: 'فصيلة الدم', type: 'select', options: BLOOD },
    { key: 'address', label: 'العنوان', full: true },
    { key: 'allergies', label: 'الحساسية (أدوية / أطعمة)', full: true, hint: 'تظهر كتنبيه أحمر في الملف' },
    { key: 'chronic', label: 'أمراض مزمنة', full: true },
    { key: 'emergencyName', label: 'اسم شخص للطوارئ' },
    { key: 'emergencyPhone', label: 'هاتفه', type: 'tel' },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
  ];
  open(p: Patient) { void this.router.navigate(['/patients', p.id]); }
  async save(v: Record<string, any>) {
    this.busy.set(true);
    try { const id = await this.d.registerPatient(v); this.form.set(null); this.ui.toast('تم تسجيل المريض'); void this.router.navigate(['/patients', id]); }
    catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
}
