import { Component, inject, signal } from '@angular/core';
import { Meta } from '../core/meta-store';
import { AppForm, Ui, type Field } from '../core/ui';

@Component({
  selector: 'app-settings',
  imports: [AppForm],
  template: `<div class="card" style="max-width:720px"><h3>⚙️ إعدادات العيادة</h3>
    <app-form [fields]="fields" [value]="meta.settings()" [cancelable]="false" [busy]="busy()" (save)="save($event)" /></div>`,
})
export class Settings {
  protected meta = inject(Meta);
  private ui = inject(Ui);
  protected busy = signal(false);
  protected fields: Field[] = [
    { key: 'clinicName', label: 'اسم العيادة (يظهر في الروشتة والفاتورة)', required: true, full: true },
    { key: 'phone', label: 'هاتف العيادة', type: 'tel' }, { key: 'address', label: 'العنوان' },
    { key: 'invoiceFooter', label: 'نص أسفل الفاتورة', full: true },
  ];
  async save(v: Record<string, any>) {
    this.busy.set(true);
    try { await this.meta.save(v); this.ui.toast('تم حفظ الإعدادات'); } catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
}
