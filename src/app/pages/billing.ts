import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { addDays, dateAr, dateTimeAr, dayKey, docName, esc, money, num, sumBy } from '../core/fmt';
import { logoTag, printDoc } from '../core/print';
import { AppForm, AppTable, Modal, Ui, type Col, type RowAction } from '../core/ui';
import { Data, invStatus, type Invoice, type Payment } from '../data';
import { InvoiceModal } from './invoice-modal';

const STATUS = { paid: { t: 'مدفوعة', k: 'success' as const }, part: { t: 'مدفوعة جزئياً', k: 'warn' as const }, unpaid: { t: 'غير مدفوعة', k: 'danger' as const } };
const METHOD: Record<string, string> = { cash: 'نقداً', card: 'بطاقة', transfer: 'تحويل / محفظة' };

@Component({
  selector: 'app-billing',
  imports: [AppTable, AppForm, Modal, InvoiceModal],
  template: `
    <div class="grid g-3">
      <div class="card stat"><div class="icon"><i class="ic ic-receipt"></i></div><div><div class="label">إجمالي الفواتير (الفترة)</div><div class="value">{{ money(total()) }}</div></div></div>
      <div class="card stat"><div class="icon"><i class="ic ic-check"></i></div><div><div class="label">المحصّل</div><div class="value up">{{ money(paid()) }}</div></div></div>
      <div class="card stat"><div class="icon"><i class="ic ic-clock"></i></div><div><div class="label">المتبقي</div><div class="value down">{{ money(total() - paid()) }}</div></div></div>
    </div>
    <div class="tabs no-print"><button [class.on]="tab() === 'i'" (click)="tab.set('i')">الفواتير</button><button [class.on]="tab() === 'p'" (click)="tab.set('p')">المدفوعات</button></div>
    <div class="card">
      <div class="page-head"><h2>{{ tab() === 'i' ? 'الفواتير' : 'سجل المدفوعات' }}</h2>
        @if (auth.can('billing.edit') && tab() === 'i') { <button class="btn primary" (click)="nw.set(true)"><i class="ic ic-plus"></i> فاتورة جديدة</button> }
      </div>
      <div class="toolbar" style="margin:10px 0">
        <label class="small muted">من</label><input class="input" style="width:160px" type="date" [value]="from()" (change)="from.set($any($event.target).value)" />
        <label class="small muted">إلى</label><input class="input" style="width:160px" type="date" [value]="to()" (change)="to.set($any($event.target).value)" />
        @if (tab() === 'i') {
          <div class="seg">
            <button type="button" class="seg-btn" [class.on]="st() === ''" (click)="st.set('')">الكل</button>
            <button type="button" class="seg-btn" [class.on]="st() === 'unpaid'" (click)="st.set('unpaid')">غير مدفوعة</button>
            <button type="button" class="seg-btn" [class.on]="st() === 'part'" (click)="st.set('part')">جزئي</button>
            <button type="button" class="seg-btn" [class.on]="st() === 'paid'" (click)="st.set('paid')">مدفوعة</button>
          </div>
        }
      </div>
      @if (tab() === 'i') { <app-table [rows]="invRows()" [cols]="cols" [actions]="acts()" csv="invoices" [title]="'الفواتير'" placeholder="بحث باسم المريض أو رقم الفاتورة…" [searchKeys]="key" /> }
      @else { <app-table [rows]="payRows()" [cols]="pCols" csv="payments" [title]="'المدفوعات'" placeholder="بحث…" /> }
    </div>
    @if (nw()) { <app-invoice-modal (closed)="nw.set(false)" /> }
    @if (pay(); as inv) {
      <app-modal [title]="'تحصيل على فاتورة #' + num(inv.no)" width="440px" (closed)="pay.set(null)">
        <p class="muted small" style="margin-bottom:10px">{{ inv.patientName }} · المتبقي <b>{{ money(inv.total - inv.paid) }}</b></p>
        <app-form [fields]="[{ key: 'amount', label: 'المبلغ', type: 'number', required: true, min: 0.01, max: inv.total - inv.paid, full: true }, { key: 'method', label: 'طريقة الدفع', type: 'select', required: true, full: true, options: [{ v: 'cash', l: 'نقداً' }, { v: 'card', l: 'بطاقة' }, { v: 'transfer', l: 'تحويل / محفظة' }] }]"
          [value]="{ amount: inv.total - inv.paid, method: 'cash' }" submitLabel="تأكيد التحصيل" (save)="doPay(inv, $event)" (cancel)="pay.set(null)" />
      </app-modal>
    }
  `,
})
export class Billing {
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected money = money; protected num = num;
  protected tab = signal<'i' | 'p'>('i');
  protected nw = signal(false);
  protected pay = signal<Invoice | null>(null);
  protected from = signal(dayKey(addDays(new Date(), -30)));
  protected to = signal(dayKey());
  protected st = signal('');
  protected invRows = computed(() => this.d.invoices.items().filter((i) => i.date >= this.from() && i.date <= this.to() && (!this.st() || invStatus(i) === this.st())).sort((a, b) => b.no - a.no));
  protected payRows = computed(() => this.d.payments.items().filter((p) => p.date >= this.from() && p.date <= this.to()).sort((a, b) => b.at.localeCompare(a.at)));
  protected total = computed(() => sumBy(this.d.invoices.items().filter((i) => i.date >= this.from() && i.date <= this.to()), (i) => i.total));
  protected paid = computed(() => sumBy(this.d.invoices.items().filter((i) => i.date >= this.from() && i.date <= this.to()), (i) => i.paid));
  protected key = (i: Invoice) => `${i.no} ${i.patientName} ${i.doctorName}`;
  protected cols: Col<Invoice>[] = [
    { label: 'رقم', val: (i) => num(i.no), raw: (i) => i.no }, { label: 'التاريخ', val: (i) => dateAr(i.date), raw: (i) => i.date },
    { label: 'المريض', val: (i) => i.patientName }, { label: 'الطبيب', val: (i) => i.doctorName || '—' },
    { label: 'الإجمالي', val: (i) => money(i.total), raw: (i) => i.total }, { label: 'المدفوع', val: (i) => money(i.paid), raw: (i) => i.paid },
    { label: 'الحالة', badge: (i) => STATUS[invStatus(i)] },
  ];
  protected pCols: Col<Payment>[] = [
    { label: 'الوقت', val: (p) => dateTimeAr(p.at), raw: (p) => p.at }, { label: 'المريض', val: (p) => p.patientName }, { label: 'فاتورة', val: (p) => num(p.invoiceNo) },
    { label: 'المبلغ', val: (p) => money(p.amount), raw: (p) => p.amount }, { label: 'الطريقة', val: (p) => METHOD[p.method] ?? p.method }, { label: 'بواسطة', val: (p) => p.byName },
  ];
  protected acts = computed<RowAction<Invoice>[]>(() => [
    ...(this.auth.can('payments.take') ? [{ label: 'تحصيل', icon: '💵', kind: 'success' as const, show: (i: Invoice) => i.paid < i.total, run: (i: Invoice) => this.pay.set(i) }] : []),
    { label: 'طباعة', icon: '🖨', run: (i: Invoice) => this.print(i) },
    // الحذف للبيانات التجريبية فقط (تشترطه قواعد الأمان: demo == true + settings.edit)
    { label: 'حذف', icon: '🗑', kind: 'danger' as const, show: (i: Invoice) => (i as any).demo === true && this.auth.can('settings.edit'), run: (i: Invoice) => void this.delDemo(i) },
  ]);
  /** يمسح فاتورة تجريبية مع مدفوعاتها التجريبية (لا يمس أي سجل حقيقي). */
  async delDemo(inv: Invoice) {
    const ok = await this.ui.confirm(`حذف الفاتورة #${inv.no} (${inv.patientName}) ومدفوعاتها التجريبية؟ الحذف للبيانات التجريبية فقط.`, 'حذف الفاتورة', true);
    if (!ok) return;
    try {
      for (const p of this.d.payments.items().filter((x) => x.invoiceId === inv.id && (x as any).demo === true)) await this.d.payments.remove(p.id);
      await this.d.invoices.remove(inv.id);
      this.ui.toast('تم حذف الفاتورة التجريبية');
    } catch (e) { this.ui.error(e); }
  }
  async doPay(inv: Invoice, v: Record<string, any>) {
    try { await this.d.pay(inv, v['amount'], v['method']); this.pay.set(null); this.ui.toast('تم التحصيل'); } catch (e) { this.ui.error(e); }
  }
  print(i: Invoice) {
    const s = this.d.meta.settings();
    const rows = i.items.map((x) => `<tr><td>${esc(x.name)}</td><td>${num(x.qty)}</td><td>${money(x.price)}</td><td>${money(x.qty * x.price)}</td></tr>`).join('');
    const pays = this.d.payments.items().filter((p) => p.invoiceId === i.id).map((p) => `<tr><td>${dateTimeAr(p.at)}</td><td>${METHOD[p.method] ?? p.method}</td><td>${money(p.amount)}</td></tr>`).join('');
    printDoc('فاتورة ' + i.no, `${logoTag(s['logo'])}<h1>${esc(s['clinicName'])}</h1><div class="c muted">${esc(s['address'] ?? '')} ${s['phone'] ? '· ' + esc(s['phone']) : ''}</div><hr>
      <div class="row"><span>فاتورة رقم <b>${num(i.no)}</b></span><span>${dateAr(i.date)}</span></div>
      <div class="row"><span>المريض: <b>${esc(i.patientName)}</b></span><span>${i.doctorName ? 'الطبيب: ' + esc(docName(i.doctorName)) : ''}</span></div>
      <table><thead><tr><th>البند</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="row"><span>المجموع</span><b>${money(i.subtotal)}</b></div>${i.discount ? `<div class="row"><span>الخصم</span><b>- ${money(i.discount)}</b></div>` : ''}
      <div class="row b" style="font-size:16px"><span>الإجمالي</span><span>${money(i.total)}</span></div>
      <div class="row"><span>المدفوع</span><b>${money(i.paid)}</b></div><div class="row"><span>المتبقي</span><b>${money(i.total - i.paid)}</b></div>
      ${pays ? `<h2>الدفعات</h2><table><thead><tr><th>الوقت</th><th>الطريقة</th><th>المبلغ</th></tr></thead><tbody>${pays}</tbody></table>` : ''}
      <p class="c muted">${esc(s['invoiceFooter'] ?? '')}</p>`, 'A5');
  }
}
