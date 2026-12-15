import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { docName, money, round2, sumBy } from '../core/fmt';
import { Modal, Ui } from '../core/ui';
import { Data, type Doctor, type InvItem, type Patient } from '../data';

@Component({
  selector: 'app-invoice-modal',
  imports: [Modal],
  template: `
    <app-modal title="فاتورة جديدة" width="760px" (closed)="closed.emit()">
      <div class="form-grid">
        <div class="field"><label>المريض <b class="req">*</b></label>
          @if (fixedPatient()) { <input class="input" [value]="fixedPatient()!.name" readonly /> }
          @else {
            <div class="picker">
              <input class="input" [value]="patName()" (input)="patSearch($any($event.target).value)" placeholder="اكتب اسم المريض أو رقمه…" autocomplete="off" />
              @if (patOpen()) {
                <div class="pick-list">
                  @for (x of patHits(); track x.id) { <button type="button" class="pick-item" (click)="pickPat(x)">{{ x.name }} — {{ x.phone }}</button> }
                  @if (!patHits().length) { <div class="pick-empty">مفيش مريض بالاسم ده — سجّله من شاشة المرضى</div> }
                </div>
              }
            </div>
          }</div>
        <div class="field"><label>الطبيب</label>
          <div class="picker">
            <input class="input" [value]="docName()" (input)="docSearch($any($event.target).value)" placeholder="اكتب اسم الطبيب…" autocomplete="off" />
            @if (docOpen()) {
              <div class="pick-list">
                @for (x of docHits(); track x.id) { <button type="button" class="pick-item" (click)="pickDoc(x)">{{ x.name }}</button> }
                <button type="button" class="pick-item" (click)="pickDoc(null)">— بدون طبيب</button>
              </div>
            }
          </div></div>
      </div>
      <h3 style="margin:12px 0 8px">البنود</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <div class="picker" style="flex:1;min-width:200px">
          <input class="input" [value]="svcQ()" (input)="svcQ.set($any($event.target).value)" placeholder="اكتب اسم الخدمة لإضافتها…" autocomplete="off" />
          @if (svcQ().trim()) {
            <div class="pick-list">
              @for (x of svcHits(); track x.id) { <button type="button" class="pick-item" (click)="addService(x.id); svcQ.set('')">{{ x.name }} — {{ money(x.price) }}</button> }
              @if (!svcHits().length) { <div class="pick-empty">مفيش خدمة مطابقة</div> }
            </div>
          }
        </div>
        <button class="btn" type="button" (click)="addCustom()"><i class="ic ic-plus"></i> بند حر</button>
      </div>
      <div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>البند</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th></th></tr></thead><tbody>
        @for (l of items(); track $index) {
          <tr><td><input class="input" [value]="l.name" (input)="upd($index, 'name', $any($event.target).value)" /></td>
            <td><input class="input" style="width:80px" type="number" min="1" [value]="l.qty" (input)="upd($index, 'qty', $any($event.target).value)" /></td>
            <td><input class="input" style="width:110px" type="number" min="0" [value]="l.price" (input)="upd($index, 'price', $any($event.target).value)" /></td>
            <td>{{ money(l.qty * l.price) }}</td><td><button class="btn sm danger" (click)="del($index)"><i class="ic ic-x"></i></button></td></tr>
        } @empty { <tr><td colspan="5" class="empty">أضف بنداً واحداً على الأقل</td></tr> }
      </tbody></table></div>
      <div class="form-grid" style="margin-top:12px">
        <div class="field"><label>خصم</label><input class="input" type="number" min="0" [value]="discount()" (input)="discount.set(+$any($event.target).value || 0)" /></div>
        <div class="field"><label>المدفوع الآن</label><input class="input" type="number" min="0" [value]="paid()" (input)="paid.set(+$any($event.target).value || 0)" /></div>
        <div class="field"><label>طريقة الدفع</label>
          <div class="seg">
            <button type="button" class="seg-btn" [class.on]="method() === 'cash'" (click)="method.set('cash')">نقداً</button>
            <button type="button" class="seg-btn" [class.on]="method() === 'card'" (click)="method.set('card')">بطاقة</button>
            <button type="button" class="seg-btn" [class.on]="method() === 'transfer'" (click)="method.set('transfer')">تحويل / محفظة</button>
          </div></div>
        <div class="field"><label>ملاحظة</label><input class="input" [value]="note()" (input)="note.set($any($event.target).value)" /></div>
      </div>
      <div class="grid g-2" style="margin-top:12px"><div class="hint-box">الإجمالي: {{ money(total()) }}</div><div class="warn-box">المتبقي: {{ money(total() - paid()) }}</div></div>
      @if (err()) { <div class="warn-box" style="margin-top:10px;background:var(--danger-soft);color:var(--danger)">{{ err() }}</div> }
      <div class="actions" style="display:flex;gap:10px;margin-top:14px">
        <button class="btn primary" [disabled]="!!err() || busy()" (click)="save()">{{ busy() ? 'جارٍ الحفظ…' : 'إصدار الفاتورة' }}</button><button class="btn" (click)="closed.emit()">إلغاء</button>
      </div>
    </app-modal>
  `,
})
export class InvoiceModal {
  fixedPatient = input<Patient | undefined>();
  presetDoctor = input<Doctor | undefined>();
  apptId = input('');
  closed = output();
  created = output<{ id: string; no: number }>();
  protected d = inject(Data);
  private ui = inject(Ui);
  private auth = inject(Auth);
  protected money = money;
  protected pid = signal('');
  /** اختيار المريض والطبيب والخدمة بالكتابة والبحث بدل القوائم المنسدلة. */
  protected patQuery = signal(''); protected patOpen = signal(false);
  protected patHits = computed(() => {
    const q = this.patQuery().trim().toLowerCase();
    const all = this.d.patients.items();
    if (!q) return all.slice(0, 10);
    return all.filter((x) => (x.name || '').toLowerCase().includes(q) || (x.phone || '').includes(q)).slice(0, 10);
  });
  protected patName = computed(() => { const id = this.pid(); const x = id ? this.d.patients.get(id) : null; return x ? `${x.name} — ${x.phone}` : ''; });
  patSearch(v: string) { this.patQuery.set(v); this.patOpen.set(true); }
  pickPat(x: { id: string; name: string; phone: string }) { this.pid.set(x.id); this.patQuery.set(''); this.patOpen.set(false); }

  protected docQuery = signal(''); protected docOpen = signal(false);
  protected docHits = computed(() => {
    const q = this.docQuery().trim().toLowerCase();
    const all = this.d.doctors.items();
    return (q ? all.filter((x) => (x.name || '').toLowerCase().includes(q)) : all).slice(0, 10);
  });
  protected docName = computed(() => { const id = this.docId(); const x = id ? this.d.doctors.get(id) : null; return x ? x.name : ''; });
  docSearch(v: string) { this.docQuery.set(v); this.docOpen.set(true); }
  pickDoc(x: { id: string; name: string } | null) { this.setDoc(x?.id ?? ''); this.docQuery.set(''); this.docOpen.set(false); }

  protected svcQ = signal('');
  protected svcHits = computed(() => {
    const q = this.svcQ().trim().toLowerCase();
    if (!q) return [];
    return this.d.services.items().filter((x) => x.active && (x.name || '').toLowerCase().includes(q)).slice(0, 10);
  });
  protected docId = signal('');
  protected items = signal<InvItem[]>([]);
  protected discount = signal(0); protected paid = signal(0); protected method = signal('cash'); protected note = signal('');
  protected busy = signal(false);
  protected total = computed(() => round2(sumBy(this.items(), (i) => i.qty * i.price) - this.discount()));
  protected err = computed(() => {
    if (!(this.fixedPatient() ?? this.d.patients.get(this.pid()))) return 'اختر المريض';
    if (!this.items().length) return 'أضف بنداً واحداً على الأقل';
    if (this.items().some((i) => !i.name.trim() || !(i.qty > 0) || i.price < 0)) return 'راجع بيانات البنود';
    if (this.total() < 0) return 'الخصم أكبر من الإجمالي';
    if (this.paid() > this.total()) return 'المدفوع أكبر من الإجمالي';
    return '';
  });
  constructor() {
    queueMicrotask(() => {
      const doc = this.presetDoctor();
      if (doc) { this.docId.set(doc.id); this.items.set([{ name: 'كشف - ' + docName(doc.name), qty: 1, price: doc.fee }]); }
    });
  }
  setDoc(id: string) { this.docId.set(id); }
  addService(id: string) { const s = this.d.services.get(id); if (s) this.items.update((x) => [...x, { name: s.name, qty: 1, price: s.price }]); }
  addCustom() { this.items.update((x) => [...x, { name: '', qty: 1, price: 0 }]); }
  upd(i: number, k: keyof InvItem, v: string) { this.items.update((x) => x.map((l, n) => (n === i ? { ...l, [k]: k === 'name' ? v : Number(v) || 0 } : l))); }
  del(i: number) { this.items.update((x) => x.filter((_, n) => n !== i)); }
  async save() {
    const patient = (this.fixedPatient() ?? this.d.patients.get(this.pid()))!;
    this.busy.set(true);
    try {
      const r = await this.d.createInvoice({ patient, doctor: this.d.doctors.get(this.docId()), apptId: this.apptId(), items: this.items(), discount: this.discount(), note: this.note(), paid: this.paid(), method: this.method() });
      this.ui.toast(`تم إصدار الفاتورة #${r.no}`); this.created.emit(r); this.closed.emit();
    } catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
}
void 0;
