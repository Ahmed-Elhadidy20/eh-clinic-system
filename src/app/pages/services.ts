import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { money } from '../core/fmt';
import { AppForm, AppTable, Modal, Ui, type Col, type RowAction } from '../core/ui';
import { Data, type Service } from '../data';

@Component({
  selector: 'app-services',
  imports: [AppTable, AppForm, Modal],
  template: `
    <div class="card">
      <div class="page-head"><h2>الخدمات والأسعار</h2>
        @if (auth.can('doctors.edit')) { <button class="btn primary" (click)="form.set({ active: true, price: 0 })"><i class="ic ic-plus"></i> خدمة جديدة</button> }
      </div>
      <app-table [rows]="d.services.items()" [cols]="cols" [actions]="acts()" csv="services" [title]="'الخدمات'" />
    </div>
    @if (form(); as f) {
      <app-modal [title]="f['id'] ? 'تعديل خدمة' : 'خدمة جديدة'" width="440px" (closed)="form.set(null)">
        <app-form [fields]="[{ key: 'name', label: 'اسم الخدمة', required: true, full: true }, { key: 'price', label: 'السعر', type: 'number', required: true, min: 0, full: true }]" [value]="f" (save)="save($event)" (cancel)="form.set(null)" />
      </app-modal>
    }
  `,
})
export class Services {
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected form = signal<Record<string, any> | null>(null);
  protected cols: Col<Service>[] = [
    { label: 'الخدمة', val: (s) => s.name }, { label: 'السعر', val: (s) => money(s.price), raw: (s) => s.price },
    { label: 'الحالة', badge: (s) => (s.active ? { t: 'متاحة', k: 'success' } : { t: 'موقوفة', k: 'muted' }) },
  ];
  protected acts = computed<RowAction<Service>[]>(() => this.auth.can('doctors.edit') ? [
    { label: 'تعديل', icon: '✏', run: (s) => this.form.set({ ...s }) },
    { label: 'تبديل الحالة', icon: '🔁', run: (s) => this.d.services.update(s.id, { active: !s.active }) },
  ] : []);
  async save(v: Record<string, any>) {
    const cur = this.form()!;
    try { if (cur['id']) await this.d.services.update(cur['id'], v); else await this.d.services.add({ ...v, active: true }); this.form.set(null); this.ui.toast('تم الحفظ'); } catch (e) { this.ui.error(e); }
  }
}
