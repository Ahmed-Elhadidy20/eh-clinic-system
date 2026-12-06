import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { dayKey, docName, money, num, sumBy, timeAr } from '../core/fmt';
import { APPT_STATUS, Data } from '../data';
import { clearDemo, demoTotal } from '../seed';
import { Ui } from '../core/ui';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <div class="card"><h3><i class="ic ic-user-check"></i> أهلاً {{ auth.profile()?.name }}</h3><div class="muted small">{{ d.meta.get('clinicName') }}</div></div>

    <div class="grid g-4">
      @if (auth.can('appointments.view')) {
        <div class="card stat"><div class="icon"><i class="ic ic-calendar"></i></div><div><div class="label">مواعيد اليوم</div><div class="value">{{ num(today().length) }}</div></div></div>
        <div class="card stat"><div class="icon"><i class="ic ic-user-check"></i></div><div><div class="label">في الانتظار</div><div class="value">{{ num(waiting()) }}</div></div></div>
      }
      @if (auth.can('patients.view')) { <div class="card stat"><div class="icon"><i class="ic ic-stethoscope"></i></div><div><div class="label">{{ d.scopeDoctorId() ? 'مرضاي' : 'إجمالي المرضى' }}</div><div class="value">{{ num(patientCount()) }}</div></div></div> }
      @if (auth.can('billing.view')) { <div class="card stat"><div class="icon"><i class="ic ic-money"></i></div><div><div class="label">تحصيل اليوم</div><div class="value up">{{ money(collected()) }}</div></div></div> }
    </div>
    @if (auth.can('appointments.view')) {
      <div class="card"><h3>مواعيد اليوم <a routerLink="/appointments" class="link small">كل المواعيد</a></h3>
        @for (a of today(); track a.id) {
          <div class="row" style="padding:8px 0;border-bottom:1px solid var(--border)"><b style="width:70px">{{ timeAr(a.time) }}</b><span class="sp">{{ a.patientName }} <span class="muted small">· {{ docName(a.doctorName) }}</span></span><span class="badge b-{{ st[a.status].k }}">{{ st[a.status].t }}</span></div>
        } @empty { <div class="empty">لا مواعيد اليوم</div> }
      </div>
    }
  `,
})
export class Home {
  protected docName = docName;
  protected d = inject(Data);
  protected auth = inject(Auth);
  protected num = num; protected money = money; protected timeAr = timeAr; protected st = APPT_STATUS;
  protected today = computed(() => this.d.appts.items().filter((a) => a.date === dayKey() && a.status !== 'cancelled' && (!this.d.scopeDoctorId() || a.doctorId === this.d.scopeDoctorId())).sort((a, b) => a.time.localeCompare(b.time)));
  protected waiting = computed(() => this.today().filter((a) => a.status === 'arrived').length);
  protected patientCount = computed(() => (this.d.scopeDoctorId() ? this.d.myPatientIds().size : this.d.patients.items().length));
  protected total = computed(() => demoTotal(this.d));
  protected busy = signal(false);
  protected prog = signal<{ done: number; total: number } | null>(null);
  private ui = inject(Ui);
  async wipe() {
    if (!(await this.ui.confirm(`مسح كل السجلات التجريبية مرة واحدة؟ (مرضى، مواعيد، روشتات، فواتير، أطباء وخدمات). لن تُمس أي بيانات أدخلتها بنفسك.`, 'مسح', true))) return;
    this.busy.set(true);
    try {
      const r = await clearDemo(this.d, (done, total) => this.prog.set({ done, total }));
      if (r.failed) this.ui.error(`تم مسح ${r.deleted} سجل، وتعذر مسح ${r.failed} سجل بسبب صلاحيات القواعد`);
      else this.ui.toast('تم مسح ' + r.deleted + ' سجل تجريبي. النظام فاضي وجاهز للتسليم');
    } catch (e) { this.ui.error(e); }
    this.prog.set(null);
    this.busy.set(false);
  }
  protected collected = computed(() => sumBy(this.d.payments.items().filter((p) => p.date === dayKey()), (p) => p.amount));
}
