import { Component } from '@angular/core';

const WA = 'https://wa.me/201000412617?text=' + encodeURIComponent('أهلاً أحمد، عايز أعرف تفاصيل نظام إدارة العيادة وأشوف عرض سعر.');
const WA_DEMO = 'https://wa.me/201000412617?text=' + encodeURIComponent('أهلاً أحمد، عايز أجرب نظام إدارة العيادة (ديمو).');

/** صفحة هبوط مستقلة لنظام العيادة — عربي RTL، موبايل أول، دارك بلمسة بنفسجي. */
@Component({
  selector: 'app-clinic-landing',
  template: `
    <div class="cl">
      <header class="cl-top">
        <div class="cl-brand"><span class="dot">🩺</span> نظام إدارة العيادة</div>
        <div class="cl-top-act">
          <a class="btn ghost" href="#/login">دخول</a>
          <a class="btn solid" [href]="waDemo" target="_blank" rel="noopener">جرّب الديمو</a>
        </div>
      </header>

      <section class="cl-hero">
        <span class="pill">عربي بالكامل · يشتغل من الموبايل</span>
        <h1>مواعيد وملفات مرضى وروشتات وفواتير<br />في مكان واحد</h1>
        <p class="sub">
          نظام عيادة كامل: حجز المواعيد، ملف طبي لكل مريض، روشتة تطبعها أو تبعتها، فواتير ومدفوعات،
          تقارير يومية، وصلاحيات لكل موظف. من متصفح الموبايل أو الكمبيوتر بنفس الحساب.
        </p>
        <div class="cl-cta">
          <a class="btn solid lg" [href]="wa" target="_blank" rel="noopener">كلّمنا على واتساب</a>
          <a class="btn ghost lg" [href]="waDemo" target="_blank" rel="noopener">اطلب بيانات الديمو</a>
        </div>
        <div class="cl-chips">
          <span class="chip">ملف مريض واحد لكل زيارات</span>
          <span class="chip">طباعة روشتة وفاتورة</span>
          <span class="chip">صلاحيات دكتور / استقبال / محاسب</span>
        </div>
      </section>

      <section class="cl-sec">
        <h2>النظام بيعمل إيه</h2>
        <div class="cl-grid">
          @for (f of features; track f.t) {
            <div class="cl-card">
              <div class="ic">{{ f.i }}</div>
              <div class="t">{{ f.t }}</div>
              <div class="d">{{ f.d }}</div>
            </div>
          }
        </div>
      </section>

      <section class="cl-sec">
        <h2>شوف النظام من موبايلك</h2>
        <div class="cl-shots">
          @for (s of shots; track s.src) {
            <figure class="phone">
              <img [src]="s.src" [alt]="s.alt" loading="lazy" />
              <figcaption>{{ s.alt }}</figcaption>
            </figure>
          }
        </div>
        <p class="muted small center">لقطات حقيقية من النظام على شاشة موبايل ٣٩٠ بكسل — مش صور تصميم.</p>
      </section>

      <section class="cl-sec">
        <h2>بيشتغل إزاي مع العيادة</h2>
        <div class="cl-grid steps">
          @for (s of steps; track s.t) {
            <div class="cl-card">
              <div class="num">{{ s.n }}</div>
              <div class="t">{{ s.t }}</div>
              <div class="d">{{ s.d }}</div>
            </div>
          }
        </div>
      </section>

      <section class="cl-sec" id="price">
        <h2>الأسعار</h2>
        <div class="cl-card price">
          <div class="t">السعر بيتحدد على مقاس العيادة</div>
          <div class="d">
            السعر بيعتمد على عدد الأطباء والغرف وعدد المستخدمين اللي هيدخلوا النظام. بنبعتلك عرض مكتوب
            بالتفاصيل قبل أي دفع، ومفيش أي رسوم مخفية.
          </div>
          <a class="btn solid" [href]="wa" target="_blank" rel="noopener">اطلب عرض سعر على واتساب</a>
        </div>
      </section>

      <section class="cl-sec faq">
        <h2>أسئلة شائعة</h2>
        @for (q of faq; track q.q) {
          <details>
            <summary>{{ q.q }}</summary>
            <p>{{ q.a }}</p>
          </details>
        }
      </section>

      <section class="cl-band">
        <div>
          <div class="bt">تحب تشوفه شغال بنفسك؟</div>
          <div class="bd">ابعتلنا على واتساب وإحنا نفتحلك جلسة ديمو أو نجاوبك على أي سؤال.</div>
        </div>
        <a class="btn solid" [href]="wa" target="_blank" rel="noopener">01000412617</a>
      </section>

      <footer class="cl-foot">
        نظام إدارة العيادة · أحمد علي مسعد الحديدي · واتساب 01000412617
      </footer>

      <a class="cl-float" [href]="wa" target="_blank" rel="noopener" aria-label="واتساب">واتساب</a>
    </div>
  `,
  styles: [`
    :host { display: block; background: #0b0f19; color: #e8ecf6; }
    .cl { max-width: 1040px; margin-inline: auto; padding: 0 16px 90px; font-family: 'Cairo', 'Tajawal', system-ui, sans-serif; }
    .cl-top { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 12px 4px; background: rgba(11,15,25,.86); backdrop-filter: blur(10px); border-bottom: 1px solid #1e2740; }
    .cl-brand { font-weight: 800; font-size: 16px; display: flex; align-items: center; gap: 8px; }
    .dot { width: 34px; height: 34px; border-radius: 11px; background: linear-gradient(135deg,#7c5cff,#4f2fd0); display: grid; place-items: center; font-size: 17px; }
    .cl-top-act { display: flex; gap: 8px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 16px; border-radius: 12px;
      font-weight: 700; font-size: 14px; text-decoration: none; border: 1px solid #2a3552; color: #e8ecf6; background: #141b2c; }
    .btn.solid { background: linear-gradient(135deg,#7c5cff,#5b34e6); border-color: transparent; color: #fff; }
    .btn.ghost { background: transparent; }
    .btn.lg { padding: 13px 24px; font-size: 15px; }
    .cl-hero { text-align: center; padding: 40px 4px 26px; }
    .pill { display: inline-block; padding: 6px 14px; border-radius: 999px; background: #16203a; color: #b9a7ff; font-size: 12.5px; font-weight: 700; border: 1px solid #26315a; }
    .cl-hero h1 { font-size: 30px; line-height: 1.45; margin: 16px 0 12px; background: linear-gradient(180deg,#fff,#b9a7ff);
      -webkit-background-clip: text; background-clip: text; color: transparent; }
    .sub { max-width: 660px; margin: 0 auto 22px; color: #a3aec6; line-height: 2; font-size: 15px; }
    .cl-cta { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    .cl-chips { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 20px; }
    .chip { padding: 6px 12px; border-radius: 999px; background: #131a2b; border: 1px solid #232d47; color: #9fb0cf; font-size: 12.5px; }
    .cl-sec { margin-top: 44px; }
    .cl-sec h2 { font-size: 21px; margin-bottom: 16px; text-align: center; }
    .cl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .cl-card { background: #121a2b; border: 1px solid #1f2a43; border-radius: 16px; padding: 16px; }
    .cl-card .ic { font-size: 20px; margin-bottom: 8px; }
    .cl-card .t { font-weight: 800; font-size: 15px; margin-bottom: 6px; }
    .cl-card .d { color: #97a3bd; font-size: 13.5px; line-height: 1.9; }
    .num { width: 30px; height: 30px; border-radius: 9px; background: #241a4d; color: #b9a7ff; display: grid; place-items: center; font-weight: 800; margin-bottom: 8px; }
    .cl-shots { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; justify-items: center; }
    .phone { margin: 0; background: #0f1524; border: 1px solid #232d47; border-radius: 26px; padding: 10px; max-width: 260px; }
    .phone img { width: 100%; border-radius: 18px; display: block; }
    .phone figcaption { text-align: center; color: #97a3bd; font-size: 12.5px; padding: 8px 2px 2px; }
    .muted { color: #8b97b2; }
    .small { font-size: 12.5px; }
    .center { text-align: center; margin-top: 14px; }
    .price { text-align: center; }
    .price .btn { margin-top: 14px; }
    .faq { max-width: 780px; margin-inline: auto; }
    .faq details { background: #121a2b; border: 1px solid #1f2a43; border-radius: 14px; padding: 13px 15px; margin-bottom: 9px; }
    .faq summary { cursor: pointer; font-weight: 700; font-size: 14.5px; }
    .faq p { margin: 9px 0 0; color: #97a3bd; line-height: 1.95; font-size: 13.5px; }
    .cl-band { margin-top: 44px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
      background: linear-gradient(135deg,#1b1440,#131a2b); border: 1px solid #33276b; border-radius: 18px; padding: 20px; }
    .cl-band .bt { font-weight: 800; font-size: 17px; margin-bottom: 6px; }
    .cl-band .bd { color: #a3aec6; font-size: 13.5px; }
    .cl-foot { text-align: center; color: #6f7c99; font-size: 12.5px; margin-top: 34px; }
    .cl-float { position: fixed; inset-inline-start: 16px; bottom: 18px; z-index: 60; background: #25d366; color: #06210f;
      padding: 12px 18px; border-radius: 999px; font-weight: 800; text-decoration: none; box-shadow: 0 10px 26px rgba(0,0,0,.4); }
    @media (max-width: 520px) {
      .cl-hero h1 { font-size: 24px; }
      .cl-hero { padding-top: 28px; }
      .cl-top-act .btn { padding: 8px 12px; font-size: 13px; }
    }
  `],
})
export class Landing {
  protected wa = WA;
  protected waDemo = WA_DEMO;

  protected features = [
    { i: '📅', t: 'مواعيد وحجز', d: 'حجز بالميعاد والمدة والدكتور، وحالة كل ميعاد (محجوز، وصل، تم الكشف، ملغي، لم يحضر).' },
    { i: '🧑‍⚕️', t: 'ملف المريض', d: 'بيانات المريض وتاريخه كله: الزيارات، الروشتات، الفواتير، والحساسية وأمراضه المزمنة في مكان واحد.' },
    { i: '💊', t: 'روشتات', d: 'روشتة بترويسة العيادة تطبعها أو تحفظها، بجرعة ومدة وملاحظات لكل دواء.' },
    { i: '🧾', t: 'فواتير ومدفوعات', d: 'فاتورة بالخدمات والخصم، وتحصيل كامل أو جزئي، ورصيد متبقي لكل مريض.' },
    { i: '📈', t: 'تقارير', d: 'تحصيل اليوم والفترة، الأكثر تكراراً، وإيرادات كل دكتور — من غير ما تفتح دفتر.' },
    { i: '🔐', t: 'صلاحيات لكل موظف', d: 'الدكتور يشوف ملفاته، الاستقبال يحجز ويفوتر، المحاسب يشوف الحسابات — والقواعد على السيرفر تمنع أي تعديل بره الصلاحية.' },
    { i: '📜', t: 'سجل تغييرات', d: 'مين عمل إيه وإمتى، بأسماء المستخدمين مش أرقام.' },
    { i: '💾', t: 'نسخ احتياطي', d: 'نسخة كاملة تنزلها بنفسك، ونسخة تلقائية على الجهاز، وبياناتك تقدر تصدّرها في أي وقت.' },
  ];

  protected shots = [
    { src: 'shots/dashboard.png', alt: 'لوحة التحكم' },
    { src: 'shots/patients.png', alt: 'المرضى' },
    { src: 'shots/billing.png', alt: 'الفواتير والمدفوعات' },
  ];

  protected steps = [
    { n: '١', t: 'بنفتحلك حساب العيادة', d: 'اسم العيادة، الأطباء، الخدمات وأسعارها، وحساب دخول لكل موظف بصلاحيته.' },
    { n: '٢', t: 'بندرّب الاستقبال', d: 'الحجز والصرف والفواتير في جلسة واحدة على النظام الحقيقي.' },
    { n: '٣', t: 'بتشتغل من أول يوم', d: 'ومعاك دعم على واتساب، وأي تعديل في إعدادات العيادة من غير كود.' },
  ];

  protected faq = [
    { q: 'البيانات بتتحفظ فين؟', a: 'على قاعدة بيانات سحابية (Firebase من جوجل)، ومش على جهاز الاستقبال. يعني لو الجهاز اتكسر أو اتغير، بيانات العيادة بتفضل موجودة وبتفتح من أي جهاز بنفس الحساب.' },
    { q: 'بيشتغل على الموبايل؟', a: 'أيوه. النظام متصمم للموبايل أول حاجة، وبيشتغل من متصفح الموبايل والتابلت والكمبيوتر بنفس الحساب، والبيانات بتظهر على كل الأجهزة في نفس اللحظة.' },
    { q: 'محتاج نت شغال طول الوقت؟', a: 'الشاشات اللي اتفتحت بتفضل تعرض آخر بيانات محمّلة، وأول تحميل للنظام بس محتاج نت.' },
    { q: 'الدكتور يقدر يشوف ملفات دكاترة تانية؟', a: 'لأ. الدكتور بيشوف المرضى اللي عالجهم بس، والقواعد على السيرفر بترفض أي قراءة بره النطاق ده — مش مجرد إخفاء في الشاشة.' },
    { q: 'أقدر أطبع روشتة أو فاتورة؟', a: 'أيوه، طباعة من المتصفح بترويسة العيادة وشعارها، وتقدر تصدّر أي قائمة Excel أو PDF أو CSV.' },
    { q: 'بياناتي ملك مين؟ ولو سبت النظام؟', a: 'البيانات ملك العيادة بالكامل. في أي وقت تطلب تصدير كامل (مرضى، مواعيد، روشتات، فواتير) وتاخده، ولو قررت تسيب النظام بنسلّمك نسخة كاملة ونقفل الحساب بعد تأكيدك.' },
    { q: 'السعر إزاي؟', a: 'بيتحدد حسب عدد الأطباء والغرف والمستخدمين. بنبعت عرض مكتوب بالتفاصيل قبل أي دفع، وكلّمنا على واتساب ونظبطه معاك.' },
    { q: 'مين اللي عمل النظام؟', a: 'أحمد علي مسعد الحديدي، مطوّر واجهات Angular وخبرة عملية في التيار الخفيف والأنظمة. النظام مبني من الصفر ومخصص لعيادات مصرية بالعربي.' },
  ];
}
