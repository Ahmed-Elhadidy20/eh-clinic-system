# نشر قواعد Firestore — الخطوات المتكررة

القواعد ملفان في الريبو: `firestore.rules` (المشددة، هي المعتمدة) و`firestore.rules.expand`
(نسخة وسيطة تقبل الشكل القديم والجديد، تُستخدم فقط لو احتجنا نشراً بدون تعطيل نسخة تطبيق قديمة).

## الطريقة اليدوية من الكونسول (المستخدمة فعلياً، بدون Blaze وبدون CLI)

1. افتح `https://console.firebase.google.com/project/<PROJECT_ID>/firestore/databases/-default-/security/rules`
   واستبدل `<PROJECT_ID>` بـ `eh-clinic-system` أو `eh-pos-system`.
2. انسخ كل محتوى `firestore.rules` من الريبو.
3. في المحرر: `Ctrl+A` ثم الصق. **مهم:** المحرر لا يستبدل النص عند اللصق البرمجي؛
   لازم التحديد أولاً، وإلا يلصق النسخة الجديدة فوق القديمة ويظهر الخطأ
   `Unexpected 'rules_version'` لأن الملف صار فيه نسختان.
4. اضغط **Publish** ثم أكد في النافذة.
5. تحقق من الخارج: قراءة بدون تسجيل دخول يجب أن تُرفض:
   ```
   curl "https://firestore.googleapis.com/v1/projects/<PROJECT_ID>/databases/(default)/documents/<collection>?key=<API_KEY>"
   ```
   المتوقع: `403 PERMISSION_DENIED`.

## تحقق وظيفي بعد النشر (حساب طبيب)

سجّل دخول بحساب طبيب مربوط بسجل طبيب (`doctorId` على البروفايل) ثم:

| المحاولة | المتوقع |
|---|---|
| قراءة كل مجموعة المرضى بدون فلتر | 403 |
| قراءة مريض مسجّل في `doctorIds` بتاعه | 200 |
| قراءة مريض دكتور تاني | 403 |
| استعلام `doctorIds array-contains <doctorId>` | 200 |
| قراءة كل المواعيد بدون فلتر | 403 |
| استعلام المواعيد بفلتر `doctorId ==` | 200 |
| كتابة كشف لمريضه | 200 |
| كتابة كشف لمريض دكتور تاني | 403 |

## الترتيب الآمن لأي نشر

1. انشر نسخة التطبيق اللي فيها الفلاتر أولاً (GitHub → Cloudflare Pages يبني تلقائياً).
2. بعد ما تتأكد إن البناء الجديد شغال، انشر القواعد.
3. لو حصلت مشكلة: أعد نشر `firestore.rules.expand` — التطبيق الجديد شغال عليه برضه،
   فمفيش نافذة تعطل.

## بديل لما يكون Blaze مفعّل

```bash
firebase deploy --only firestore:rules --project <PROJECT_ID>
```
