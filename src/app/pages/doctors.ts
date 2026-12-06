import { Component, computed, inject, signal } from '@angular/core';
import { Auth, type Profile } from '../core/auth';
import { Coll } from '../core/store';
import { docName, money, num, timeAr } from '../core/fmt';
import { AppForm, AppTable, Modal, Ui, type Col, type RowAction } from '../core/ui';
import { DAYS, Data, defaultSchedule, type Doctor } from '../data';

@Component({
  selector: 'app-doctors',
  imports: [AppTable, AppForm, Modal],
  template: `
    <div class="card">
      <div class="page-head"><h2>الأطباء وجداول العمل</h2>
        @if (auth.can('doctors.edit')) { <button class="btn primary" (click)="open({ active: true, slotMin: 20, schedule: sched() })"><i class="ic ic-plus"></i> طبيب جديد</button> }
      </div>
      <app-table [rows]="d.doctors.items()" [cols]="cols()" [actions]="acts()" csv="doctors" [title]="'الأطباء'" [searchable]="false" />
    </div>
    @if (form(); as f) {
      <app-modal [title]="f['id'] ? 'تعديل طبيب' : 'طبيب جديد'" width="760px" (closed)="form.set(null)">
        <app-form [fields]="[
          { key: 'name', label: 'اسم الطبيب', required: true, minLen: 4 },
          { key: 'specialty', label: 'التخصص', required: true },
          { key: 'phone', label: 'الهاتف', type: 'tel' },
          { key: 'room', label: 'الغرفة / العيادة' },
          { key: 'fee', label: 'سعر الكشف', type: 'number', required: true, min: 0 },
          { key: 'slotMin', label: 'مدة الموعد (دقيقة)', type: 'number', required: true, min: 5, max: 120 },
          { key: 'uid', label: 'حساب الدخول (اختياري)', type: 'select', full: true, hint: 'اربط حساب الطبيب بحساب دخوله ليشاهد مواعيده ومرضاه فقط.', options: userOptions() }
        ]" [value]="f" [busy]="busy()" (save)="save($event)" (cancel)="form.set(null)">
        </app-form>
        <h3 style="margin:16px 0 8px">جدول العمل الأسبوعي</h3>
        @for (day of days; track $index) {
          <div class="row" style="padding:6px 0;border-bottom:1px solid var(--border);flex-wrap:wrap">
            <label class="check" style="padding-top:0;width:120px"><input type="checkbox" [checked]="sc()[$index + ''].on" (change)="setDay($index, 'on', $any($event.target).checked)" /> {{ day }}</label>
            @if (sc()[$index + ''].on) {
              <span class="muted small">من</span><input class="input" style="width:130px" type="time" [value]="sc()[$index + ''].from" (change)="setDay($index, 'from', $any($event.target).value)" />
              <span class="muted small">إلى</span><input class="input" style="width:130px" type="time" [value]="sc()[$index + ''].to" (change)="setDay($index, 'to', $any($event.target).value)" />
            } @else { <span class="muted small">إجازة</span> }
          </div>
        }
        <p class="muted small" style="margin-top:8px">اضغط «حفظ» في نموذج البيانات بالأعلى لحفظ البيانات والجدول معاً.</p>
      </app-modal>
    }
  `,
})
export class Doctors {
  protected d = inject(Data);
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected days = DAYS;
  protected form = signal<Record<string, any> | null>(null);
  protected sc = signal<Record<string, { on: boolean; from: string; to: string }>>(defaultSchedule());
  protected busy = signal(false);
  private users = new Coll<Profile & { id: string }>('clinicsys_users', 'users.view');
  protected userOptions = computed(() => this.users.items().filter((u) => u.role === 'doctor').map((u) => ({ v: u.id, l: u.name + (u.username ? ' — ' + u.username : '') })));
  protected userName(uid?: string) { return uid ? (this.users.items().find((u) => u.id === uid)?.name ?? 'مرتبط') : '—'; }
  protected sched = () => defaultSchedule();
  protected allCols: Col<Doctor>[] = [
    { label: 'الطبيب', val: (x) => docName(x.name) },
    { label: 'التخصص', val: (x) => x.specialty },
    { label: 'الغرفة', val: (x) => x.room || '—' },
    { label: 'سعر الكشف', val: (x) => money(x.fee), raw: (x) => x.fee },
    { label: 'أيام العمل', val: (x) => DAYS.filter((_, i) => x.schedule?.[i]?.on).map((n, _i) => n).join('، ') },
    { label: 'الدوام', val: (x) => {
        const on = Object.values(x.schedule ?? {}).filter((v) => v.on) as { from: string; to: string }[];
        if (!on.length) return '—';
        const same = on.every((v) => v.from === on[0].from && v.to === on[0].to);
        if (same) return `${timeAr(on[0].from)} - ${timeAr(on[0].to)}`;
        return 'متفاوت حسب اليوم';
      } },
    { label: 'الحالة', badge: (x) => (x.active ? { t: 'يعمل', k: 'success' } : { t: 'موقوف', k: 'muted' }) },
    { label: 'حساب الدخول', val: (x) => this.userName(x.uid) },
  ];
  /** سعر الكشف وحساب الدخول للمدير فقط. */
  protected cols = computed(() => (this.auth.isAdmin ? this.allCols : this.allCols.filter((c) => c.label !== 'سعر الكشف' && c.label !== 'حساب الدخول')));
  protected acts = computed<RowAction<Doctor>[]>(() => this.auth.can('doctors.edit') ? [
    { label: 'تعديل', icon: '✏', run: (x) => this.open({ ...x }) },
      { label: 'حذف', icon: '🗑', kind: 'danger' as const, run: (x) => this.remove(x) },
    { label: 'إيقاف', icon: '⛔', kind: 'danger', show: (x) => x.active, run: (x) => this.setActive(x, false) },
    { label: 'تفعيل', icon: '✅', show: (x) => !x.active, run: (x) => this.setActive(x, true) },
  ] : []);
  async remove(x: Doctor) {
    if (!(await this.ui.confirm('حذف الطبيب ' + x.name + '؟ سيختفي من قوائم الحجز.', 'حذف', true))) return;
    try { await this.d.doctors.remove(x.id); this.ui.toast('تم حذف الطبيب'); } catch (e) { this.ui.error(e); }
  }
  open(f: Record<string, any>) { this.sc.set(JSON.parse(JSON.stringify(f['schedule'] ?? defaultSchedule()))); this.form.set(f); }
  setDay(i: number, k: 'on' | 'from' | 'to', v: any) { this.sc.update((s) => ({ ...s, [i]: { ...s[i], [k]: v } })); }
  async save(v: Record<string, any>) {
    const bad = Object.values(this.sc()).find((s) => s.on && s.from >= s.to);
    if (bad) return this.ui.toast('وقت البداية يجب أن يسبق وقت النهاية', 'err');
    if (!Object.values(this.sc()).some((s) => s.on)) return this.ui.toast('حدد يوم عمل واحداً على الأقل', 'err');
    const cur = this.form()!;
    this.busy.set(true);
    try {
      const data = { ...v, schedule: this.sc(), active: cur['active'] ?? true };
      if (cur['id']) await this.d.doctors.update(cur['id'], data); else await this.d.doctors.add(data);
      this.form.set(null); this.ui.toast('تم الحفظ');
    } catch (e) { this.ui.error(e); }
    this.busy.set(false);
  }
  async setActive(x: Doctor, a: boolean) { await this.d.doctors.update(x.id, { active: a }); }
}
void num;
