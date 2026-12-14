import { collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { PREFIX } from '../meta';
import { currentStore, whoami } from './store';

/**
 * عزل بيانات العيادة: كل مستند في كل مجموعة بياخد storeId، وخريطة الأعضاء في مستند العيادة
 * هي اللي بتحدد مين يشوف العيادة دي. القواعد على السيرفر بتقرا نفس الخريطة، فأي حد من برّه بياخد 403.
 */
export const STORE_ID = 'main';

/** المجموعات اللي بتترحّل عند تجهيز عيادة جديدة. */
export const STORE_COLLECTIONS = [
  'doctors', 'services', 'patients', 'appointments', 'visits', 'prescriptions',
  'invoices', 'payments', 'users', 'roles', 'meta',
];

/** بيضيف مستخدم لخريطة أعضاء العيادة — بتتنادى بعد إنشاء أي مستخدم جديد عشان يقدر يشتغل. */
export async function addStoreMember(uid: string, role: string) {
  const sid = currentStore.id || STORE_ID;
  try {
    await setDoc(doc(db, `${PREFIX}_stores`, sid), { members: { [uid]: role } }, { merge: true });
  } catch {
    /* مستند العيادة لسه ما اتعملش أو الحساب مش مدير: التجهيز الأول هو اللي بيضيف الكل */
  }
}

/**
 * تجهيز العيادة على مشروع جديد أو ترحيل بيانات قديمة: بيعمل مستند العيادة بخريطة الأعضاء
 * وبيمشي على كل مستند قديم من غير storeId وبيختمه. بيرجّع عدد اللي اتختم واللي فشل.
 */
export async function setupStore(storeName: string, uid: string, userName: string) {
  const sid = STORE_ID;
  const members: Record<string, string> = { [uid]: 'admin' };
  try {
    const users = await getDocs(collection(db, `${PREFIX}_users`));
    for (const d of users.docs) {
      if (d.id === uid) continue;
      const row = d.data() as Record<string, unknown>;
      members[d.id] = String(row['role'] ?? 'staff');
    }
  } catch {
    /* من غير صلاحية عرض المستخدمين: المدير لوحده عضو */
  }
  await setDoc(doc(db, `${PREFIX}_stores`, sid), {
    name: storeName || 'عيادتي', members, ownerId: uid, ownerName: userName, storeId: sid,
    at: new Date().toISOString(),
  }, { merge: true });
  await setDoc(doc(db, `${PREFIX}_users`, uid), { storeId: sid }, { merge: true });

  const stamped: Record<string, number> = {};
  const failed: string[] = [];
  for (const name of STORE_COLLECTIONS) {
    try {
      const snap = await getDocs(collection(db, `${PREFIX}_${name}`));
      const missing = snap.docs.filter((d) => !(d.data() as Record<string, unknown>)['storeId']);
      let n = 0;
      for (let i = 0; i < missing.length; i += 400) {
        const b = writeBatch(db);
        for (const d of missing.slice(i, i + 400)) b.set(doc(db, `${PREFIX}_${name}`, d.id), { storeId: sid }, { merge: true });
        await b.commit();
        n += Math.min(400, missing.length - i);
      }
      stamped[name] = n;
    } catch {
      failed.push(name);
    }
  }
  return { storeId: sid, stamped, failed, by: whoami.id || uid };
}
