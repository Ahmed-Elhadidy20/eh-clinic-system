import { Component, inject, signal, computed } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet, type CanActivateFn } from '@angular/router';
import { filter } from 'rxjs';
import { Auth, authMessage } from './auth';
import { AppForm, Modal, Ui, UiHost, type Field } from './ui';
import { APP_ICON, APP_TITLE, NAV, PREFIX, ROLE_LABELS } from '../meta';
import { Coll } from './store';
import { icoClass } from './icons';
import { Landing } from '../pages/landing';
import { startDeviceBackupTimer } from './device-backup';
import { backupAll } from './export';

/** Route guard: requires the permission in route data (`data: { perm: 'patients.view' }`). */
export const permGuard: CanActivateFn = async (route) => {
  const auth = inject(Auth), router = inject(Router);
  await auth.whenReady();
  if (auth.state() !== 'in') return true;
  const p = route.data['perm'] as string | undefined;
  return auth.can(p) ? true : router.parseUrl('/');
};
/** Sends '/' to the first page the user is allowed to open. */
export const homeGuard: CanActivateFn = async () => {
  const auth = inject(Auth), router = inject(Router);
  await auth.whenReady();
  const first = NAV.find((n) => auth.can(n.perm));
  return router.parseUrl(first ? first.path : '/denied');
};

@Component({
  selector: 'app-login',
  imports: [AppForm],
  template: `
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-logo"><i [class]="icoClass(icon)"></i></div>
        <h1>{{ title }}</h1>
        @if (auth.expired()) { <p class="notice warn">انتهت الجلسة تلقائياً بعد فترة عدم نشاط. سجّل الدخول مرة أخرى.</p> }
        @if (auth.state() === 'noprofile') { <p class="notice warn">هذا الحساب لا يملك صلاحية دخول للنظام. اطلب من المدير إضافتك كمستخدم.</p> }
        @if (auth.state() === 'inactive') { <p class="notice warn">تم إيقاف هذا الحساب. تواصل مع المدير.</p> }
        @if (auth.state() === 'noprofile' || auth.state() === 'inactive') {
          <button class="btn block" (click)="auth.logout()">تسجيل الخروج</button>
        } @else if (mode() === 'login') {
          <app-form [fields]="fields" submitLabel="دخول" [cancelable]="false" [busy]="busy()" (save)="login($event)" />
          <button class="btn block" [disabled]="busy()" (click)="demoLogin()"><i class="ic ic-user"></i> دخول سريع كزائر (ديمو)</button>
          <div class="small muted" style="margin-top:8px">للتجربة السريعة من غير حساب: الزائر بيشوف المواعيد والمرضى والروشتات والفواتير والتقارير في وضع العرض، وأي إضافة أو تعديل مرفوضة من السيرفر.</div>
          <button class="link" (click)="mode.set('reset')">نسيت كلمة المرور؟</button>
        } @else {
          <p class="muted small" style="margin-bottom:10px">سنرسل رابط إعادة تعيين كلمة المرور إلى بريدك.</p>
          <app-form [fields]="[fields[0]]" submitLabel="إرسال الرابط" [cancelable]="false" [busy]="busy()" (save)="reset($event)" />
          <button class="link" (click)="mode.set('login')">العودة لتسجيل الدخول</button>
        }
        @if (msg()) { <p class="notice" [class.err]="isErr()">{{ msg() }}</p> }
        <a class="link" href="#/welcome" style="display:block;margin-top:8px">تعرّف على النظام والأسعار</a>
      </div>
    </div>
  `,
})
export class LoginPage {
  protected auth = inject(Auth);
  private router = inject(Router);
  protected title = APP_TITLE; protected icon = APP_ICON; protected icoClass = icoClass;
  protected mode = signal<'login' | 'reset'>('login');
  protected busy = signal(false);
  protected msg = signal(''); protected isErr = signal(false);
  protected fields: Field[] = [
    { key: 'email', label: 'البريد الإلكتروني أو اسم المستخدم', type: 'text', required: true, full: true },
    { key: 'password', label: 'كلمة المرور', type: 'password', required: true, full: true },
  ];
  async login(v: Record<string, any>) {
    this.busy.set(true); this.msg.set('');
    try { await this.auth.login(v['email'], v['password']); await this.router.navigateByUrl('/'); }
    catch (e) { this.msg.set(authMessage(e)); this.isErr.set(true); }
    this.busy.set(false);
  }
  /** لينك ?demo=1 من كارت المشروع: بيدخل بحساب العرض لوحده من غير كتابة، ويشيل الباراميتر من اللينك. */
  constructor() {
    if (new URLSearchParams(location.search).get('demo') === '1') {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* تجاهل */ }
      void this.demoLogin();
    }
  }
  /** دخول سريع بحساب العرض (ديمو) — دور «عرض تجريبي» للقراءة فقط، والقواعد على السيرفر بترفض أي تعديل. */
  async demoLogin() {
    this.busy.set(true); this.msg.set('');
    try { await this.auth.login('demo@ehclinic.app', 'Demo2026!'); await this.router.navigateByUrl('/'); }
    catch (e) { this.msg.set(authMessage(e)); this.isErr.set(true); }
    this.busy.set(false);
  }
  async reset(v: Record<string, any>) {
    this.busy.set(true);
    try { await this.auth.reset(v['email']); this.msg.set('تم إرسال رابط إعادة التعيين إذا كان البريد مسجلاً.'); this.isErr.set(false); }
    catch (e) { this.msg.set(authMessage(e)); this.isErr.set(true); }
    this.busy.set(false);
  }
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Modal, AppForm],
  template: `
    <div class="shell">
      <aside class="sidebar no-print" [class.open]="open()">
        <div class="brand"><span class="logo"><i [class]="icoClass(icon)"></i></span> {{ title }}</div>
        @for (l of links(); track l.path) {
          <a class="nav-link" [routerLink]="l.path" routerLinkActive="active"><i [class]="icoClass(l.ico)" class="nav-ic"></i> {{ l.label }}</a>
        }
        <div class="spacer"></div>
        <div class="demo-note"><div class="bold">{{ auth.profile()?.name }}</div>{{ roleLabel() }}</div>
      </aside>
      <div class="scrim" [class.show]="open()" (click)="open.set(false)"></div>
      <div class="main">
        @if (!online()) { <div class="offline no-print">لا يوجد اتصال بالإنترنت. التغييرات ستُحفظ عند عودة الاتصال.</div> }
        <header class="topbar no-print">
          <button class="menu-btn" (click)="open.set(true)" aria-label="القائمة"><i class="ic ic-menu"></i></button>
          <h1>{{ pageTitle() }}</h1>
          <button class="btn sm tb-act" (click)="pw.set(true)" title="تغيير كلمة المرور" aria-label="تغيير كلمة المرور"><i class="ic ic-key"></i><span class="lbl">كلمة المرور</span></button>
          <button class="btn sm tb-act out" (click)="auth.logout()" title="تسجيل الخروج" aria-label="تسجيل الخروج"><i class="ic ic-logout"></i><span class="lbl">خروج</span></button>
        </header>
        <main class="page"><router-outlet /></main>
      </div>
    </div>
    @if (pw()) {
      <app-modal title="تغيير كلمة المرور" width="440px" (closed)="pw.set(false)">
        <app-form [fields]="pwFields" (save)="changePw($event)" (cancel)="pw.set(false)" />
      </app-modal>
    }
  `,
})
export class Shell {
  protected auth = inject(Auth);
  private ui = inject(Ui);
  protected title = APP_TITLE; protected icon = APP_ICON; protected icoClass = icoClass;
  protected open = signal(false);
  protected pw = signal(false);
  protected online = signal(navigator.onLine);
  protected pageTitle = signal('');
  protected links = computed(() => NAV.filter((n) => this.auth.can(n.perm)));
  /** الأدوار المخصصة (زي دور العرض التجريبي) اسمها في clinicsys_roles، مش في القايمة الثابتة. */
  private roles = new Coll<{ id: string; name: string }>(`${PREFIX}_roles`, '');
  protected roleLabel = computed(() => {
    const r = this.auth.profile()?.role ?? '';
    return this.roles.items().find((x) => x.id === r)?.name ?? ROLE_LABELS[r] ?? r;
  });
  protected pwFields: Field[] = [
    { key: 'cur', label: 'كلمة المرور الحالية', type: 'password', required: true, full: true },
    { key: 'next', label: 'كلمة المرور الجديدة', type: 'password', required: true, minLen: 6, full: true },
    { key: 'again', label: 'تأكيد الكلمة الجديدة', type: 'password', required: true, full: true, validate: () => null },
  ];
  constructor(router: Router) {
    addEventListener('online', () => this.online.set(true));
    addEventListener('offline', () => this.online.set(false));
    const upd = () => {
      this.open.set(false);
      this.pageTitle.set(NAV.find((l) => router.url.startsWith(l.path))?.label ?? '');
    };
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(upd);
    // نسخة تلقائية على جهاز العميل (تنزيلات أو فولدر/هارد مختار)
    const devSource = async () => {
      const f = await backupAll();
      return { json: JSON.stringify(f), rows: Object.values(f.collections).reduce((n, c) => n + c.length, 0) };
    };
    const devTimer = () => {
      if (this.auth.state() !== 'in' || !this.auth.can('settings.edit')) return;
      startDeviceBackupTimer(devSource);
    };
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(devTimer);
    upd();
  }
  async changePw(v: Record<string, any>) {
    if (v['next'] !== v['again']) return this.ui.toast('كلمتا المرور غير متطابقتين', 'err');
    try { await this.auth.changeOwnPassword(v['cur'], v['next']); this.pw.set(false); this.ui.toast('تم تغيير كلمة المرور'); }
    catch (e) { this.ui.toast(authMessage(e), 'err'); }
  }
}

@Component({
  selector: 'app-denied',
  template: `<div class="card empty">ليس لديك صلاحية لفتح أي صفحة. تواصل مع المدير لمنحك صلاحيات.</div>`,
})
export class Denied {}

@Component({
  selector: 'app-root',
  imports: [LoginPage, Shell, UiHost, Landing],
  template: `
    @if (welcome()) {
      <app-clinic-landing />
    } @else {
      @switch (auth.state()) {
        @case ('loading') { <div class="splash"><div class="spinner"></div></div> }
        @case ('in') { <app-shell /> }
        @default { <app-login /> }
      }
    }
    <ui-host />
  `,
})
export class App {
  protected auth = inject(Auth);
  /** صفحة الهبوط مستقلة عن النظام: بتظهر على #/welcome حتى قبل الدخول. */
  protected welcome = signal(typeof location !== 'undefined' && location.hash.startsWith('#/welcome'));
  constructor() {
    addEventListener('hashchange', () => this.welcome.set(location.hash.startsWith('#/welcome')));
  }
}
