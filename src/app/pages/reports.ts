import { Component, computed, inject, signal } from '@angular/core';
import { BarChart, Donut } from '../core/charts';
import { addDays, dateAr, dayKey, groupBy, money, num, sumBy, whatsappShare } from '../core/fmt';
import { AppTable, type Col } from '../core/ui';
import { APPT_STATUS, Data, invStatus } from '../data';

interface Agg { name: string; count: number; amount: number }

@Component({
  selector: 'app-reports',
  imports: [AppTable, BarChart, Donut],
  template: `
    <div class="card no-print"><div class="toolbar">
      <label class="small muted">من</label><input class="input" style="width:160px" type="date" [value]="from()" (change)="from.set($any($event.target).value)" />
      <label class="small muted">إلى</label><input class="input" style="width:160px" type="date" [value]="to()" (change)="to.set($any($event.target).value)" />
      <button class="btn sm" (click)="range(0)">اليوم</button><button class="btn sm" (click)="range(6)">7 أيام</button><button class="btn sm" (click)="range(29)">30 يوماً</button>
      <span class="sp"></span><button class="btn" (click)="whatsapp()">تقرير واتساب</button><button class="btn" (click)="print()"><i class="ic ic-printer"></i> طباعة</button></div></div>
    <div class="grid g-4">
      <div class="card stat"><div class="icon"><i class="ic ic-money"></i></div><div><div class="label">الإيرادات المحصّلة</div><div class="value up">{{ money(collected()) }}</div></div></div>
      <div class="card stat"><div class="icon"><i class="ic ic-receipt"></i></div><div><div class="label">إجمالي الفواتير</div><div class="value">{{ money(billed()) }}</div></div></div>
      <div class="card stat"><div class="icon"><i class="ic ic-calendar"></i></div><div><div class="label">المواعيد</div><div class="value">{{ num(appts().length) }}</div></div></div>
      <div class="card stat"><div class="icon"><i class="ic ic-stethoscope"></i></div><div><div class="label">مرضى جدد</div><div class="value">{{ num(newPatients()) }}</div></div></div>
    </div>
    <div class="grid g-21">
      <div class="card"><h3>الإيراد اليومي</h3>@if (days().labels.length) { <app-bar-chart [labels]="days().labels" [values]="days().values" /> } @else { <div class="empty">لا مدفوعات في الفترة</div> }</div>
      <div class="card"><h3>حالات المواعيد</h3><app-donut [labels]="stLabels()" [values]="stValues()" /></div>
    </div>
    <div class="grid g-2">
      <div class="card"><h3>الإيراد حسب الطبيب</h3><app-table [rows]="byDoctor()" [cols]="cols" [searchable]="false" csv="by-doctor" [title]="'الإيراد حسب الطبيب'" /></div>
      <div class="card"><h3>الإيراد حسب الخدمة</h3><app-table [rows]="byService()" [cols]="cols" [searchable]="false" csv="by-service" [title]="'الإيراد حسب الخدمة'" /></div>
    </div>
    <div class="card"><h3>الفواتير غير المسددة ({{ money(debt()) }})</h3><app-table [rows]="unpaid()" [cols]="debtCols" csv="debts" [title]="'الفواتير غير المسددة'" /></div>
  `,
})
export class Reports {
  protected d = inject(Data);
  protected money = money; protected num = num;
  protected from = signal(dayKey(addDays(new Date(), -29)));
  protected to = signal(dayKey());
  range(n: number) { this.from.set(dayKey(addDays(new Date(), -n))); this.to.set(dayKey()); }
  print() { window.print(); }
  /** ملخص الفترة جاهز للإرسال على واتساب بضغطة واحدة. */
  whatsapp() {
    const lines = [
      `تقرير العيادة · ${dateAr(this.to())}`,
      `الفترة: ${dateAr(this.from())} — ${dateAr(this.to())}`,
      `المحصّل: ${money(this.collected())}`,
      `إجمالي الفواتير: ${money(this.billed())}`,
      `عدد المواعيد: ${num(this.appts().length)}`,
      `مرضى جدد: ${num(this.newPatients())}`,
      `غير مسدد: ${money(this.debt())}`,
    ];
    const top = this.byDoctor().filter((x) => x.amount > 0).slice(0, 3).map((x) => `${x.name}: ${money(x.amount)}`);
    if (top.length) lines.push('أعلى الأطباء إيراداً — ' + top.join(' · '));
    whatsappShare(lines.join('\n'));
  }
  private inR = (d: string) => d >= this.from() && d <= this.to();
  protected pays = computed(() => this.d.payments.items().filter((p) => this.inR(p.date)));
  protected invs = computed(() => this.d.invoices.items().filter((i) => this.inR(i.date)));
  protected appts = computed(() => this.d.appts.items().filter((a) => this.inR(a.date)));
  protected collected = computed(() => sumBy(this.pays(), (p) => p.amount));
  protected billed = computed(() => sumBy(this.invs(), (i) => i.total));
  protected newPatients = computed(() => this.d.patients.items().filter((p) => this.inR((p.createdAt ?? '').slice(0, 10))).length);
  protected days = computed(() => {
    const m = groupBy(this.pays(), (p) => p.date); const k = [...m.keys()].sort().slice(-31);
    return { labels: k.map((x) => x.slice(8) + '/' + x.slice(5, 7)), values: k.map((x) => sumBy(m.get(x)!, (p) => p.amount)) };
  });
  protected stCounts = computed(() => { const m = groupBy(this.appts(), (a) => a.status); return Object.keys(APPT_STATUS).map((k) => ({ l: APPT_STATUS[k].t, v: m.get(k)?.length ?? 0 })).filter((x) => x.v > 0); });
  protected stLabels = computed(() => this.stCounts().map((x) => x.l));
  protected stValues = computed(() => this.stCounts().map((x) => x.v));
  protected byDoctor = computed<Agg[]>(() => [...groupBy(this.invs(), (i) => i.doctorName || 'بدون طبيب')].map(([name, l]) => ({ name, count: l.length, amount: sumBy(l, (i) => i.total) })).sort((a, b) => b.amount - a.amount));
  protected byService = computed<Agg[]>(() => {
    const m = new Map<string, Agg>();
    for (const i of this.invs()) { const r = i.subtotal ? (i.total / i.subtotal) : 1; for (const x of i.items) { const a = m.get(x.name) ?? { name: x.name, count: 0, amount: 0 }; a.count += x.qty; a.amount += x.qty * x.price * r; m.set(x.name, a); } }
    return [...m.values()].map((a) => ({ ...a, amount: Math.round(a.amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
  });
  protected cols: Col<Agg>[] = [{ label: 'البند', val: (a) => a.name }, { label: 'العدد', val: (a) => num(a.count), raw: (a) => a.count }, { label: 'القيمة', val: (a) => money(a.amount), raw: (a) => a.amount }];
  protected unpaid = computed(() => this.d.invoices.items().filter((i) => invStatus(i) !== 'paid').sort((a, b) => a.date.localeCompare(b.date)));
  protected debt = computed(() => sumBy(this.unpaid(), (i) => i.total - i.paid));
  protected debtCols: Col<any>[] = [
    { label: 'فاتورة', val: (i) => num(i.no) }, { label: 'التاريخ', val: (i) => i.date }, { label: 'المريض', val: (i) => i.patientName },
    { label: 'الإجمالي', val: (i) => money(i.total) }, { label: 'المتبقي', val: (i) => money(i.total - i.paid), raw: (i) => i.total - i.paid },
  ];
}
