import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { Data } from '../data';
import { Meta } from '../core/meta-store';
import { AppForm, Ui, type Field } from '../core/ui';
import { clearDemo, demoCount, seedDemo } from '../seed';

@Component({
  selector: 'app-settings',
  imports: [AppForm],
  template: `
    <div class="card" style="max-width:720px"><h3><i class="ic ic-settings"></i> إعدادات العيادة</h3>
      <app-form [fields]="fields" [value]="meta.settings()" [cancelable]="false" [busy]="busy()" (save)="save($event)" /></div>

    <div class="card" style="max-width:720px;margin-top:16px">
      <h3><i class="ic ic-flask"></i> بيانات تجريبية</h3>
      <p class="muted">
        بيانات وهمية (أطباء، مرضى، مواعيد، روشتات وفواتير) لعرض النظام على العميل.
        كل سجل يحمل علامة «تجريبي»، والحذف يمسح هذه السجلات فقط ولا يقترب من أي بيانات حقيقية.
      </p>
      <p>الحالة:
        @if (count() > 0) { <b>البيانات التجريبية محمّلة ({{ count() }} مريض)</b> }
        @else { <b>لا توجد بيانات تجريبية</b> }
      </p>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn" [disabled]="busy() || count() > 0" (click)="seed()">تحميل بيانات تجريبية</button>
        <button class="btn danger" [disabled]="busy() || count() === 0" (click)="clear()">حذف البيانات التجريبية والبدء من جديد</button>
      </div>
    </div>
  `,
})
export class Settings {
  protected meta = inject(Meta);
  private ui = inject(Ui);
  private data = inject(Data);
  private auth = inject(Auth);
  protected busy = signal(false);
  protected count = computed(() => demoCount(this.data));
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
  async seed() {
    if (!(await this.ui.confirm('تحميل بيانات تجريبية وهمية لعرض النظام؟'))) return;
    this.busy.set(true);
    try { await seedDemo(this.data, this.auth.profile()?.name ?? 'المدير'); this.ui.toast('تم تحميل البيانات التجريبية'); }
    catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
  async clear() {
    if (!(await this.ui.confirm('حذف كل السجلات التجريبية؟ لن تُحذف أي بيانات أدخلتها بنفسك.', 'حذف', true))) return;
    this.busy.set(true);
    try { const n = await clearDemo(this.data); this.ui.toast('تم حذف ' + n + ' سجل تجريبي'); }
    catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
}
