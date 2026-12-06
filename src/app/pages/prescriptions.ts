import { Component, computed, inject } from '@angular/core';
import { dateAr, docName, esc, num } from '../core/fmt';
import { logoTag, printDoc } from '../core/print';
import { AppTable, type Col } from '../core/ui';
import { Data, type Rx } from '../data';

export function printRx(r: Rx, set: Record<string, any>) {
  const items = r.items.map((i, n) => `<div class="rx"><b>${num(n + 1)}. ${esc(i.drug)}</b> ${esc(i.dose)} — ${esc(i.freq)} ${i.duration ? '· لمدة ' + esc(i.duration) : ''}</div>`).join('');
  printDoc('روشتة ' + r.no, `
    ${logoTag(set['logo'])}<h1>${esc(set['clinicName'])}</h1><div class="c muted">${esc(set['address'] ?? '')} ${set['phone'] ? '· ' + esc(set['phone']) : ''}</div><hr>
    <div class="row"><span>الاسم: <b>${esc(r.patientName)}</b></span><span>التاريخ: ${dateAr(r.date)}</span></div>
    <div class="row"><span>الطبيب: ${esc(docName(r.doctorName))}</span><span>روشتة رقم ${num(r.no)}</span></div><hr>
    <div style="font-size:26px;margin:10px 0">℞</div>${items}
    ${r.notes ? `<div class="box">${esc(r.notes)}</div>` : ''}
    <div class="sig"><div>توقيع الطبيب</div><div>الختم</div></div>`, 'A5');
}

@Component({
  selector: 'app-prescriptions',
  imports: [AppTable],
  template: `<div class="card"><div class="page-head"><h2>الروشتات</h2></div>
    <app-table [rows]="rows()" [cols]="cols" [actions]="[{ label: 'طباعة', icon: '🖨', run: print }]" csv="prescriptions" [title]="'الروشتات'" placeholder="بحث باسم المريض أو الدواء…" [searchKeys]="key" /></div>`,
})
export class Prescriptions {
  private d = inject(Data);
  protected rows = computed(() => this.d.rxs.items().filter((r) => !this.d.scopeDoctorId() || this.d.scopeDoctorIds().has(r.doctorId)).sort((a, b) => b.no - a.no));
  protected key = (r: Rx) => `${r.patientName} ${r.doctorName} ${r.items.map((i) => i.drug).join(' ')}`;
  protected cols: Col<Rx>[] = [
    { label: 'رقم', val: (r) => num(r.no), raw: (r) => r.no }, { label: 'التاريخ', val: (r) => dateAr(r.date), raw: (r) => r.date },
    { label: 'المريض', val: (r) => r.patientName }, { label: 'الطبيب', val: (r) => r.doctorName },
    { label: 'الأدوية', val: (r) => r.items.map((i) => i.drug).join('، ') },
  ];
  protected print = (r: Rx) => printRx(r, this.d.meta.settings());
}
