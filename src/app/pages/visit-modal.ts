import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { dayKey } from '../core/fmt';
import { AppForm, Modal, Ui, type Field } from '../core/ui';
import { Data, type Appt, type Doctor, type Patient, type RxItem } from '../data';

/** Visit (كشف) form: complaint, vitals, diagnosis, optional prescription, and an optional follow-up date. */
@Component({
  selector: 'app-visit-modal',
  imports: [AppForm, Modal],
  template: `
    <app-modal [title]="'كشف: ' + patient().name" width="760px" (closed)="closed.emit()">
      <app-form [fields]="fields()" [value]="init()" submitLabel="حفظ الكشف" [busy]="busy()" (save)="save($event)" (cancel)="closed.emit()">
      </app-form>
      <h3 style="margin:16px 0 8px"><i class="ic ic-pill"></i> الروشتة (اختياري)</h3>
      @for (r of rx(); track $index) {
        <div class="rx-row">
          <input class="input" placeholder="الدواء" [value]="r.drug" (input)="upd($index, 'drug', $any($event.target).value)" />
          <input class="input" placeholder="الجرعة" [value]="r.dose" (input)="upd($index, 'dose', $any($event.target).value)" />
          <input class="input" placeholder="التكرار (مثال: 3 مرات يومياً)" [value]="r.freq" (input)="upd($index, 'freq', $any($event.target).value)" />
          <input class="input" placeholder="المدة" [value]="r.duration" (input)="upd($index, 'duration', $any($event.target).value)" />
          <button class="btn sm danger" type="button" (click)="del($index)"><i class="ic ic-x"></i></button>
        </div>
      }
      <button class="btn sm" type="button" (click)="addRx()"><i class="ic ic-plus"></i> إضافة دواء</button>
      @if (rx().length) { <div class="field" style="margin-top:10px"><label>ملاحظات الروشتة</label><input class="input" [value]="rxNotes()" (input)="rxNotes.set($any($event.target).value)" /></div> }
      <p class="muted small" style="margin-top:10px">يُحفظ الكشف والروشتة معاً. اضغط «حفظ الكشف» في الأعلى.</p>
    </app-modal>
  `,
  styles: [`.rx-row { display: grid; grid-template-columns: 2fr 1fr 2fr 1fr auto; gap: 6px; margin-bottom: 6px; } @media (max-width: 640px) { .rx-row { grid-template-columns: 1fr 1fr; } }`],
})
export class VisitModal {
  patient = input.required<Patient>();
  appt = input<Appt | undefined>();
  doctor = input<Doctor | undefined>();
  closed = output();
  saved = output();
  private d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected busy = signal(false);
  protected rx = signal<RxItem[]>([]);
  protected rxNotes = signal('');
  protected init = computed(() => ({ date: dayKey() }));
  protected fields = computed<Field[]>(() => [
    { key: 'complaint', label: 'الشكوى', type: 'textarea', required: true, full: true },
    { key: 'bp', label: 'الضغط (مثال 120/80)', pattern: /^\d{2,3}\/\d{2,3}$/, patternMsg: 'الصيغة: 120/80' },
    { key: 'pulse', label: 'النبض (ن/د)', type: 'number', min: 20, max: 250 },
    { key: 'temp', label: 'الحرارة °م', type: 'number', min: 30, max: 45 },
    { key: 'weight', label: 'الوزن (كجم)', type: 'number', min: 1, max: 400 },
    { key: 'height', label: 'الطول (سم)', type: 'number', min: 20, max: 250 },
    { key: 'sugar', label: 'سكر (مجم/دل)', type: 'number', min: 10, max: 900 },
    { key: 'diagnosis', label: 'التشخيص', type: 'textarea', required: true, full: true },
    { key: 'notes', label: 'ملاحظات وخطة العلاج', type: 'textarea', full: true },
    { key: 'followUp', label: 'موعد المتابعة (اختياري)', type: 'date', min: undefined },
  ]);
  addRx() { this.rx.update((r) => [...r, { drug: '', dose: '', freq: '', duration: '', notes: '' }]); }
  del(i: number) { this.rx.update((r) => r.filter((_, x) => x !== i)); }
  upd(i: number, k: keyof RxItem, v: string) { this.rx.update((r) => r.map((x, n) => (n === i ? { ...x, [k]: v } : x))); }
  async save(v: Record<string, any>) {
    const items = this.rx().filter((r) => r.drug.trim());
    if (this.rx().some((r) => !r.drug.trim() && (r.dose || r.freq))) return this.ui.toast('اكتب اسم الدواء في كل سطر', 'err');
    // سجل الطبيب هو المرجع: معرّف حساب الدخول ليس معرّف طبيب، والقواعد ترفض أي سجل مختوم به.
    const doc = this.doctor() ?? this.d.myDoctor();
    if (!doc) return this.ui.toast('حسابك غير مرتبط بسجل طبيب، فلا يمكن حفظ كشف باسمك. اطلب من المدير ربط الحساب.', 'err');
    this.busy.set(true);
    try {
      await this.d.saveVisit({
        appt: this.appt(), patient: this.patient(), doctor: { id: doc.id, name: doc.name },
        visit: {
          patientId: this.patient().id, doctorId: doc.id, doctorName: doc.name, apptId: this.appt()?.id ?? '', date: dayKey(),
          complaint: v['complaint'], diagnosis: v['diagnosis'], notes: v['notes'], followUp: v['followUp'],
          vitals: { bp: v['bp'], pulse: v['pulse'] || null, temp: v['temp'] || null, weight: v['weight'] || null, height: v['height'] || null, sugar: v['sugar'] || null },
        } as any,
        rx: items, rxNotes: this.rxNotes(),
      });
      this.ui.toast('تم حفظ الكشف'); this.saved.emit(); this.closed.emit();
    } catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
}
