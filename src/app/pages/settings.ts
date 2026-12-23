import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { Trial } from '../core/trial';
import { isDemoSession } from '../core/demo';
import { Data } from '../data';
import { Meta } from '../core/meta-store';
import { AppForm, Ui, type Field } from '../core/ui';
import { clearDemo, demoCount, demoTotal, resetDemo, seedDemo } from '../seed';
import { shrinkImage } from '../core/img';
import { backupFileName, cfgSignal, refreshState, daysSinceLast, downloadCopy, folderPermission, forgetFolder, listCopies, loadCfg, pickFolder, runDeviceBackup, saveCfg, stateSignal, supportsFolder, type BackupSource, type LocalCopy } from '../core/device-backup';
import { backupAll, backupCounts, closeRestoreWindow, openRestoreWindow, restoreAll, RESTORE_WINDOW_MINUTES, type BackupFile } from '../core/export';


@Component({
  selector: 'app-settings',
  imports: [AppForm],
  template: `
    <div class="card" style="max-width:720px"><h3><i class="ic ic-settings"></i> إعدادات العيادة</h3>
      <app-form [fields]="fields" [value]="meta.settings()" [cancelable]="false" [busy]="busy()" (save)="save($event)" /></div>

    @if (admin) {
      <div class="card" style="max-width:720px;margin-top:16px">
        <h3><i class="ic ic-clock"></i> حساب التجربة</h3>
        @if (trial.isTrial()) {
          <p>
            الحساب ده حساب تجربة. فاضل <b>{{ trial.daysLeft() }} يوم</b> من أصل {{ trial.days }}،
            وبعد آخر يوم شاشات النظام بتتقفل لحد ما يتم التكميل — والبيانات بتفضل زي ما هي.
          </p>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn primary" (click)="startTrial()">تجديد التجربة {{ trial.days }} يوم</button>
            <button class="btn danger" (click)="endTrial()">إنهاء التجربة (حساب مدفوع)</button>
          </div>
        } @else {
          <p class="muted">
            الحساب ده مش حساب تجربة، فمفيش أي قفل عليه. لو العميل في تجربة، ابدأها من هنا:
            {{ trial.days }} يوم من النهاردة، وبتتقفل لوحدها بعد آخر يوم.
          </p>
          <button class="btn primary" (click)="startTrial()">ابدأ تجربة {{ trial.days }} يوم</button>
        }
      </div>
    }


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
      <h3><i class="ic ic-download"></i> نسخة تلقائية على جهازك</h3>
      <p class="muted small">
        نسخة إضافية على الجهاز نفسه: في فولدر التنزيلات، أو في فولدر/هارد خارجي تختاره مرة واحدة والنظام يكتب عليه لوحده.
        البيانات الأصلية بتفضل في السحابة زي ما هي.
      </p>
      <label class="row" style="gap:8px;align-items:center;margin-bottom:10px">
        <input type="checkbox" [checked]="devCfg().enabled" (change)="devEnable($event)" />
        <span><b>تشغيل النسخ التلقائي على الجهاز</b></span>
      </label>
      <div class="row" style="gap:14px;flex-wrap:wrap;margin-bottom:10px">
        <label class="row" style="gap:6px;align-items:center"><input type="radio" name="devmode" [checked]="devCfg().mode === 'downloads'" (change)="devMode('downloads')" /><span>فولدر التنزيلات</span></label>
        <label class="row" style="gap:6px;align-items:center"><input type="radio" name="devmode" [checked]="devCfg().mode === 'folder'" (change)="devMode('folder')" /><span>فولدر/هارد أختاره</span></label>
        <button class="btn sm" (click)="chooseFolder()">اختيار فولدر</button>
        @if (devCfg().mode === 'folder' && devState().folderName) { <button class="btn sm danger" (click)="forgetDevFolder()">إلغاء الفولدر</button> }
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <span class="chip">الفولدر: {{ devState().folderName || 'مافيش' }}</span>
        <span class="chip">{{ devPermLabel() }}</span>
        @if (!devFolderSupported) { <span class="chip">المتصفح ده مش بيدعم الفولدر</span> }
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">
        <span>كل</span>
        <input class="input" type="number" min="1" max="30" style="max-width:90px" [value]="devCfg().every" (change)="devEvery($event)" />
        <div class="seg" role="group" aria-label="وحدة المدة">
          <button type="button" class="seg-btn" [class.on]="devCfg().unit === 'hours'" (click)="devUnit('hours')">ساعة</button>
          <button type="button" class="seg-btn" [class.on]="devCfg().unit === 'days'" (click)="devUnit('days')">يوم</button>
        </div>
        <span>· نحتفظ بآخر</span>
        <input class="input" type="number" min="1" max="60" style="max-width:90px" [value]="devCfg().keep" (change)="devKeep($event)" />
        <span>نسخة</span>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <button class="btn" [disabled]="devBusy()" (click)="backupDeviceNow()">{{ devBusy() ? 'جارٍ…' : 'نسخة على الجهاز الآن' }}</button>
        @if (devCopies().length) { <button class="btn sm" (click)="downloadLocalDevCopy()">تنزيل أحدث نسخة محلية</button> }
      </div>
      @if (devLastLabel()) {
        <div class="hint-box small">
          آخر نسخة على الجهاز: {{ devLastLabel() }} — {{ devState().lastFile }} ({{ devSize() }}) — {{ devState().lastWhere === 'folder' ? 'على الفولدر' : 'في التنزيلات' }}
        </div>
      } @else {
        <div class="warn-box small">مافيش نسخة على الجهاز لسه — شغّل النسخ التلقائي أو اضغط «نسخة على الجهاز الآن».</div>
      }
      @if (devStale()) { <div class="warn-box small" style="margin-top:8px">آخر نسخة على الجهاز بقالها {{ devDays() }} يوم — خُد نسخة النهاردة.</div> }
      @if (devState().failReason) { <div class="warn-box small" style="margin-top:8px">آخر محاولة: {{ devState().failReason }} — النسخة اتنزلت في التنزيلات وفضلت محفوظة في المخزن المحلي، مفيش نسخة ضاعت.</div> }
      <p class="muted small" style="margin-top:10px">
        النسخ القديمة بتتشال تلقائي من الفولدر فوق العدد اللي تحدده. فولدر التنزيلات المتصفح مش بيسمح للنظام يمسح منه ملفات، فبتنزل كل مرة من غير مسح.
      </p>
    </div>

    <div class="card" style="max-width:720px;margin-top:16px">
      <h3><i class="ic ic-upload"></i> استرجاع نسخة احتياطية</h3>
      <p class="muted">
        اختار ملف نسخة (.json) نزلته من «نسخة على الجهاز» أو من تنزيل نسخة. الاسترجاع بيرجّع السجلات اللي في الملف
        فوق اللي موجود بنفس الرقم، وما بيمسحش أي حاجة تانية. الفواتير والمدفوعات والزيارات محتاجة إذن استرجاع مؤقت
        ({{ restoreMinutes }} دقيقة) بيتفتح وبيتقفل لوحده.
      </p>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <label class="btn" style="cursor:pointer">اختيار ملف النسخة<input type="file" accept="application/json,.json" style="display:none" (change)="pickRestore($event)" /></label>
        <button class="btn primary" [disabled]="!restoreFile() || restoreBusy()" (click)="doRestore()">{{ restoreBusy() ? 'جارٍ الاسترجاع…' : 'استرجاع' }}</button>
      </div>
      @if (restoreName()) {
        <p class="muted small" style="margin-top:8px">الملف: {{ restoreName() }} — {{ restoreRows() }} سجل في {{ restoreColls() }} مجموعة{{ restoreAt() ? ' — اتعمل ' + restoreAt() : '' }}</p>
      }
      @if (restoreProg(); as rp) { <div class="hint-box" style="margin-top:8px">جارٍ الاسترجاع… {{ rp.done }} من {{ rp.total }} ({{ rp.name }})</div> }
      @if (restoreResult()) { <div class="hint-box" style="margin-top:8px">{{ restoreResult() }}</div> }
    </div>

    @if (!demo) {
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
    }
  `,
})
export class Settings {
  protected meta = inject(Meta);
  private ui = inject(Ui);
  private data = inject(Data);
  private auth = inject(Auth);
  protected busy = signal(false);
  protected demo = isDemoSession();
  protected trial = inject(Trial);
  protected admin = inject(Auth).isAdmin;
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

  // ── النسخ التلقائي على جهاز العميل ──
  protected devCfg = cfgSignal;
  protected devState = stateSignal;
  protected devPerm = signal<'granted' | 'prompt' | 'denied' | 'none'>('none');
  protected devBusy = signal(false);
  protected readonly restoreMinutes = RESTORE_WINDOW_MINUTES;
  protected restoreFile = signal<BackupFile | null>(null);
  protected restoreName = signal('');
  protected restoreBusy = signal(false);
  protected restoreProg = signal<{ done: number; total: number; name: string } | null>(null);
  protected restoreResult = signal('');
  protected restoreRows = computed(() => { const f = this.restoreFile(); return f ? backupCounts(f).reduce((n, c) => n + c.count, 0) : 0; });
  protected restoreColls = computed(() => { const f = this.restoreFile(); return f ? backupCounts(f).length : 0; });
  protected restoreAt = computed(() => { const f = this.restoreFile(); return f?.at ? new Date(f.at).toLocaleString('ar-EG') : ''; });
  protected devCopies = signal<LocalCopy[]>([]);
  protected devFolderSupported = supportsFolder();
  protected devLastLabel = computed(() => { const s = this.devState(); return s.lastAt ? new Date(s.lastAt).toLocaleString('ar-EG') : ''; });
  protected devDays = computed(() => { const d = daysSinceLast(this.devState()); return d === null ? null : Math.floor(d); });
  protected devStale = computed(() => { const d = this.devDays(); return d !== null && d >= 7; });
  protected devPermLabel = computed(() => { const p = this.devPerm(); return p === 'granted' ? 'الإذن شغال' : p === 'prompt' ? 'محتاج إذن جديد' : p === 'denied' ? 'الإذن مرفوض' : 'مافيش فولدر متسجل'; });
  protected devSize = computed(() => { const b = this.devState().lastBytes; return b ? Math.max(1, Math.round(b / 1024)) + ' ك.ب' : ''; });
  private async refreshDev() {
    refreshState();
    try { this.devPerm.set(await folderPermission()); } catch { this.devPerm.set('none'); }
    this.devCopies.set(await listCopies());
  }
  private async devSrc(): Promise<BackupSource> {
    const f = await backupAll();
    return { json: JSON.stringify(f), rows: Object.values(f.collections).reduce((n, c) => n + c.length, 0) };
  }
  protected devEnable(e: Event) { const c = loadCfg(); c.enabled = (e.target as HTMLInputElement).checked; saveCfg(c); }
  protected devMode(m: 'downloads' | 'folder') { const c = loadCfg(); c.mode = m; saveCfg(c); }
  protected devEvery(e: Event) { const c = loadCfg(); c.every = Math.max(1, Number((e.target as HTMLInputElement).value) || 1); saveCfg(c); }
  protected devUnit(u: 'hours' | 'days') { const c = loadCfg(); c.unit = u; saveCfg(c); }
  protected devKeep(e: Event) { const c = loadCfg(); c.keep = Math.max(1, Number((e.target as HTMLInputElement).value) || 7); saveCfg(c); }
  async chooseFolder() {
    try { const n = await pickFolder(); await this.refreshDev(); this.ui.toast(`تم اختيار الفولدر: ${n}`); }
    catch (e) { this.ui.error(e); }
  }
  async forgetDevFolder() {
    await forgetFolder();
    const c = loadCfg(); c.mode = 'downloads'; saveCfg(c);
    await this.refreshDev();
    this.ui.toast('تم إلغاء الفولدر — النسخ هتنزل في التنزيلات');
  }
  /** اختيار ملف النسخة: بيتقرأ ويتعرض ملخصه قبل ما المدير يضغط استرجاع. */
  async pickRestore(e: Event) {
    const inp = e.target as HTMLInputElement;
    const f = inp.files?.[0];
    inp.value = '';
    if (!f) return;
    this.restoreResult.set('');
    try {
      const parsed = JSON.parse(await f.text()) as BackupFile;
      if (!parsed || !parsed.collections) throw new Error('الملف مش نسخة احتياطية للنظام');
      this.restoreFile.set(parsed);
      this.restoreName.set(f.name);
    } catch (err) {
      this.restoreFile.set(null); this.restoreName.set('');
      this.ui.toast('الملف مش نسخة احتياطية صالحة (JSON)', 'err');
      void err;
    }
  }

  /** الاسترجاع: نافذة إذن مؤقتة للقواعد، كتابة الملف، قفل النافذة، وتقرير باللي فشل. */
  async doRestore() {
    const f = this.restoreFile();
    if (!f) return;
    const p = this.auth.profile();
    if (!(await this.ui.confirm('استرجاع النسخة هيعدّل السجلات اللي في الملف فوق اللي موجود. تكمل؟', 'استرجاع', true))) return;
    this.restoreBusy.set(true); this.restoreResult.set('');
    let win = false;
    try {
      await openRestoreWindow({ id: p?.uid ?? '', name: p?.name ?? '' });
      win = true;
      const r = await restoreAll(f, (done, total, name) => this.restoreProg.set({ done, total, name }));
      const okCount = r.written;
      const failed = r.failed.length ? ' — فشل: ' + r.failed.map((x) => `${x.name} (${x.error})`).join('، ') : '';
      this.restoreResult.set(`تم استرجاع ${okCount} سجل في ${r.collections} مجموعة${failed}`);
      this.ui.toast(r.failed.length ? 'الاسترجاع خلص مع أخطاء — شوف التفاصيل' : 'تم الاسترجاع بنجاح', r.failed.length ? 'err' : 'ok');
    } catch (err) {
      this.ui.error(err);
      this.restoreResult.set('الاسترجاع وقف: ' + String((err as Error)?.message ?? err));
    } finally {
      if (win) await closeRestoreWindow();
      this.restoreBusy.set(false); this.restoreProg.set(null);
    }
  }

  async backupDeviceNow() {
    this.devBusy.set(true);
    try {
      const r = await runDeviceBackup(() => this.devSrc(), true);
      await this.refreshDev();
      if (r && r.where === 'folder') this.ui.toast(`تم حفظ النسخة على الفولدر: ${r.file}`);
      else if (r?.error) this.ui.error(`${r.error} (${r.file})`);
      else this.ui.toast(`تم تنزيل النسخة: ${r?.file ?? ''}`);
    } catch (e) { this.ui.error(e); }
    this.devBusy.set(false);
  }
  async downloadLocalDevCopy() {
    const c = this.devCopies()[0];
    if (!c) return this.ui.toast('مافيش نسخة محلية', 'err');
    if (await downloadCopy(c.key)) this.ui.toast('تم تنزيل النسخة');
    else this.ui.error('تعذر تنزيل النسخة المحلية');
  }

  constructor() { void this.refreshDev(); }

  /** المدير بيبدأ أو يجدّد التجربة من هنا: ١٤ يوم من النهاردة. */
  async startTrial() {
    const msg = this.trial.isTrial()
      ? `تجديد التجربة بيبدأ ${this.trial.days} يوم من النهاردة. تكمل؟`
      : `هيبدأ حساب تجربة ${this.trial.days} يوم من النهاردة. تكمل؟`;
    if (!(await this.ui.confirm(msg, 'تجربة', true))) return;
    try { await this.trial.start(); this.ui.toast('التجربة شغالة — الحساب اتظبط'); }
    catch (e) { this.ui.error(e); }
  }

  /** إنهاء التجربة: الحساب بيكمل مدفوع من غير أي قفل. */
  async endTrial() {
    if (!(await this.ui.confirm('إنهاء التجربة بيحوّل الحساب لحساب مدفوع بدون أي قفل. تكمل؟', 'إنهاء التجربة', true))) return;
    try { await this.trial.end(); this.ui.toast('التجربة اتلغت — الحساب مدفوع'); }
    catch (e) { this.ui.error(e); }
  }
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
