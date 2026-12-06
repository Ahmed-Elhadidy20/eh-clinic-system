import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { Data } from '../data';
import { Meta } from '../core/meta-store';
import { AppForm, Ui, type Field } from '../core/ui';
import { clearDemo, demoCount, demoTotal, resetDemo, seedDemo } from '../seed';
import { shrinkImage } from '../core/img';

@Component({
  selector: 'app-settings',
  imports: [AppForm],
  template: `
    <div class="card" style="max-width:720px"><h3><i class="ic ic-settings"></i> إعدادات العيادة</h3>
      <app-form [fields]="fields" [value]="meta.settings()" [cancelable]="false" [busy]="busy()" (save)="save($event)" /></div>


    <div class="card" style="max-width:720px;margin-top:16px">
      <h3><i class="ic ic-settings"></i> شعار العيادة</h3>
      <p class="muted">يظهر أعلى الفاتورة والروشتة المطبوعة. تُصغَّر الصورة تلقائياً إلى 320 بكسل حتى لا تثقل النظام.</p>
      @if (logo()) { <img [src]="logo()" alt="شعار العيادة" style="max-height:72px;max-width:200px;display:block;margin:0 0 10px" /> }
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <label class="btn" style="cursor:pointer">اختيار صورة<input type="file" accept="image/*" style="display:none" (change)="pickLogo($event)" /></label>
        @if (logo()) { <button class="btn danger" (click)="removeLogo()">إزالة الشعار</button> }
      </div>
    </div>
    <div class="card" style="max-width:720px;margin-top:16px">
      <h3><i class="ic ic-flask"></i> بيانات تجريبية</h3>
      <p class="muted">
        بيانات وهمية (أطباء، مرضى، مواعيد، روشتات وفواتير) لعرض النظام على العميل.
        كل سجل يحمل علامة «تجريبي»، والحذف يمسح هذه السجلات فقط ولا يقترب من أي بيانات حقيقية.
      </p>
      <p>الحالة:
        @if (count() > 0) { <b>البيانات التجريبية محمّلة ({{ count() }} مريض · {{ total() }} سجل)</b> }
        @else { <b>لا توجد بيانات تجريبية</b> }
      </p>
      @if (prog(); as p) { <div class="hint-box" style="margin-bottom:10px">جارٍ المسح… {{ p.done }} من {{ p.total }}</div> }
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn primary" [disabled]="busy()" (click)="reset()"><i class="ic ic-refresh"></i> إعادة ضبط الديمو</button>
        <button class="btn" [disabled]="busy() || count() > 0" (click)="seed()">تحميل بيانات تجريبية</button>
        <button class="btn danger" [disabled]="busy() || total() === 0" (click)="clear()">مسح البيانات التجريبية</button>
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
  protected total = computed(() => demoTotal(this.data));
  protected prog = signal<{ done: number; total: number } | null>(null);

  protected logo = computed(() => String(this.meta.settings()['logo'] ?? ''));
  async pickLogo(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) return this.ui.error('الصورة كبيرة — اختر صورة أصغر من 3 ميجابايت');
    try {
      const data = await shrinkImage(f, 320, 320, 0.85);
      await this.meta.save({ logo: data });
      this.ui.toast('تم حفظ الشعار');
    } catch (err) { this.ui.error(err); }
    (e.target as HTMLInputElement).value = '';
  }
  async removeLogo() { await this.meta.save({ logo: '' }); this.ui.toast('تم إزالة الشعار'); }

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
  /** زر واحد للعرض على العميل: يمسح كل التجريبي ثم يحمّله من جديد بحالة نظيفة. */
  async reset() {
    if (!(await this.ui.confirm('إعادة ضبط الديمو: يمسح كل السجلات التجريبية ثم يحمّلها من جديد. البيانات الحقيقية لا تُمس.', 'إعادة الضبط', true))) return;
    this.busy.set(true);
    this.prog.set({ done: 0, total: 1 });
    try {
      const r = await resetDemo(this.data, this.auth.profile()?.name ?? 'المدير', (done, total) => this.prog.set({ done, total }));
      this.ui.toast(`تمت إعادة الضبط: ${r.cleared.deleted} سجل قديم، و${r.patients} مرضى في الديمو الجديد`);
    } catch (e) { this.ui.error(e); }
    this.prog.set(null);
    this.busy.set(false);
  }
  async clear() {
    if (!(await this.ui.confirm(`مسح كل السجلات التجريبية مرة واحدة؟ (مرضى، مواعيد، روشتات، فواتير، أطباء وخدمات). لن تُمس أي بيانات أدخلتها بنفسك.`, 'مسح', true))) return;
    this.busy.set(true);
    try {
      const r = await clearDemo(this.data, (done, total) => this.prog.set({ done, total }));
      if (r.failed) this.ui.error(`تم مسح ${r.deleted} سجل، وتعذر مسح ${r.failed} سجل بسبب صلاحيات القواعد`);
      else this.ui.toast('تم مسح ' + r.deleted + ' سجل تجريبي. النظام فاضي وجاهز للتسليم');
    } catch (e) { this.ui.error(e); }
    this.prog.set(null);
    this.busy.set(false);
  }
}
