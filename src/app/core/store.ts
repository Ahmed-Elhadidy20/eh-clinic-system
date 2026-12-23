import { signal } from '@angular/core';
import {
  addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where, type QueryConstraint, type Unsubscribe,
} from 'firebase/firestore';
import { db, fbAuth } from './firebase';
import { demo, demoRows, persistDemo } from './demo';

export interface Base { id: string; createdAt?: string; createdBy?: string; updatedAt?: string }

/** مين اللي بيكتب: بيتظبط من Auth بعد تحميل الملف الشخصي، عشان سجل التغييرات يكتب الاسم مش الـ uid بس. */
export const whoami = { id: '', name: '' };

/**
 * العيادة الحالية: معرّف العميل اللي كل مستند بيخصه. بيتظبط من الملف الشخصي بعد الدخول،
 * وكل استعلام وكل كتابة بياخدوه معاهم — والقواعد على السيرفر بترفض أي حاجة خارجه.
 */
export const currentStore = { id: '', name: '' };


/** حقول إدارية مش جزء من التغيير الحقيقي — مش بتتحفظ في السجل. */
const AUDIT_NOISE = new Set(['id', 'storeId', 'updatedAt', 'createdAt', 'createdBy']);

/** صورة المستند من غير الحقول الإدارية، للحفظ في سجل التغييرات. */
export function auditSnapshot(doc: Record<string, any> | undefined) {
  if (!doc) return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc)) if (!AUDIT_NOISE.has(k) && v !== undefined) out[k] = v;
  return out;
}

/** الحقول اللي اتغيرت بس: القيمة القديمة والجديدة — عشان السجل يقول إيه اللي اتغير فعلاً. */
export function changeSet(before: Record<string, any> | undefined, patch: Record<string, any>) {
  const b: Record<string, any> = {}, a: Record<string, any> = {};
  for (const k of Object.keys(patch)) {
    if (AUDIT_NOISE.has(k)) continue;
    const prev = before ? before[k] : undefined;
    const next = patch[k];
    if (JSON.stringify(prev) === JSON.stringify(next)) continue;
    b[k] = prev === undefined ? null : prev;
    a[k] = next === undefined ? null : next;
  }
  return Object.keys(a).length ? { before: b, after: a } : {};
}

/** حقول المتجر اللي بتتضاف على كل كتابة (سجل التغييرات مستقل ومفيهوش متجر). */
export function storeFields(): { storeId?: string } {
  return currentStore.id ? { storeId: currentStore.id } : {};
}

/** A query constraint the signed-in account must apply. `null` from a scope means "may not query at all". */
export type Where = { field: string; op: '==' | 'array-contains' | 'in'; value: string };

/** Wait for a write but do not hang the screen when offline: queued writes sync later. */
export function settle<T>(p: Promise<T>, ms = 6000): Promise<T | void> {
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))]);
}

/**
 * Realtime Firestore collection exposed as a signal. Starts only after sign-in and only when the
 * user holds the `perm` view permission (the security rules enforce the same check on the server).
 * `scope` adds the query filters the security rules require for a doctor's account: the server
 * denies a whole-collection read, so every query a doctor makes must carry the filter.
 */
export class Coll<T extends Base> {
  static registry = new Set<Coll<any>>();
  static ready = false;
  static can: (p: string) => boolean = () => false;
  static setReady(v: boolean) {
    Coll.ready = v;
    for (const c of Coll.registry) (v ? c.start() : c.stop());
  }
  /** Restart every collection, e.g. after the signed-in account's doctor link changed. */
  static restart() { for (const c of Coll.registry) { c.stop(); if (Coll.ready) c.start(); } }

  readonly items = signal<T[]>([]);
  readonly loaded = signal(false);
  readonly error = signal('');
  private unsub?: Unsubscribe;

  constructor(
    readonly name: string,
    private perm: string,
    private since?: { field: string; days: number },
    private scope?: () => Where[] | null,
  ) {
    Coll.registry.add(this);
    if (Coll.ready) this.start();
  }

  /** Query constraints for the current account, or null when it may not query this collection. */
  private constraints(): QueryConstraint[] | null {
    const out: QueryConstraint[] = [];
    // فلتر العيادة أول حاجة: من غيره القواعد بترفض الاستعلام كله.
    if (currentStore.id) out.push(where('storeId', '==', currentStore.id));
    if (this.scope) {
      const w = this.scope();
      if (w === null) return null;
      for (const x of w) out.push(where(x.field, x.op as never, x.value));
    }
    if (this.since) {
      const d = new Date(); d.setDate(d.getDate() - this.since.days);
      out.push(where(this.since.field, '>=', d.toISOString().slice(0, 10)));
    }
    return out;
  }

  start() {
    if (this.unsub) return;
    // وضع الديمو: مفيش أي قائمة على السيرفر — السجلات بتيجي من الذاكرة بس.
    if (demo.on) {
      this.items.set(demoRows(this.name).map((x) => ({ ...x })));
      this.loaded.set(true); this.error.set('');
      return;
    }
    if (this.perm && !Coll.can(this.perm)) { this.loaded.set(true); return; }
    const c = this.constraints();
    if (c === null) {
      this.items.set([]);
      this.error.set('هذا الحساب غير مرتبط بسجل طبيب، لذلك لا يمكن عرض هذه البيانات. اطلب من المدير ربط الحساب بطبيب.');
      this.loaded.set(true);
      return;
    }
    this.unsub = onSnapshot(
      query(collection(db, this.name), ...c),
      (snap) => {
        this.items.set(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T));
        this.loaded.set(true);
        this.error.set('');
      },
      (e) => { this.error.set(e.message); this.loaded.set(true); },
    );
  }
  stop() {
    this.unsub?.(); this.unsub = undefined;
    this.items.set([]); this.loaded.set(false);
  }

  get(id: string | null | undefined) { return id ? this.items().find((x) => x.id === id) : undefined; }
  newId() { return doc(collection(db, this.name)).id; }
  ref(id: string) { return doc(db, this.name, id); }

  async add(data: Omit<T, 'id'> | Record<string, unknown>, id = this.newId()) {
    if (demo.on) {
      demoRows(this.name).push({ ...(data as object), id, createdAt: new Date().toISOString(), createdBy: 'demo' });
      this.items.set(demoRows(this.name).map((x) => ({ ...x })));
      persistDemo();
      return id;
    }
    await settle(setDoc(this.ref(id), { ...data, ...storeFields(), createdAt: new Date().toISOString(), createdBy: fbAuth.currentUser?.uid ?? '' }));
    this.log('create', id, { after: auditSnapshot(data as Record<string, unknown>) });
    return id;
  }
  async set(id: string, data: Record<string, unknown>) {
    if (demo.on) { this.demoWrite(id, data, true); return; }
    const before = this.get(id) as Record<string, unknown> | undefined;
    await settle(setDoc(this.ref(id), { ...data, ...storeFields() }, { merge: true }));    this.log('update', id, changeSet(before, data));
  }
  async update(id: string, patch: Record<string, unknown>) {
    if (demo.on) { this.demoWrite(id, patch, true); return; }
    const before = this.get(id) as Record<string, unknown> | undefined;
    await settle(updateDoc(this.ref(id), { ...patch, ...storeFields(), updatedAt: new Date().toISOString() }));    this.log('update', id, changeSet(before, patch));
  }
  async remove(id: string) {
    if (demo.on) {
      const rows = demoRows(this.name);
      const i = rows.findIndex((x) => x.id === id);
      if (i >= 0) rows.splice(i, 1);
      this.items.set(rows.map((x) => ({ ...x })));
      persistDemo();
      return;
    }
    const before = this.get(id) as Record<string, unknown> | undefined;
    await settle(deleteDoc(this.ref(id)));
    this.log('delete', id, { before: auditSnapshot(before) });
  }
  /** كتابة في الديمو: بتعدّل السجل في الذاكرة وبس، والسجل مش بيتحفظ على السيرفر. */
  private demoWrite(id: string, data: Record<string, unknown>, merge: boolean) {
    const rows = demoRows(this.name);
    const row = rows.find((x) => x.id === id);
    if (row) Object.assign(row, merge ? data : { ...data, id });
    else rows.push({ ...data, id } as any);
    this.items.set(rows.map((x) => ({ ...x })));
    persistDemo();
  }
  /** سجل التغييرات: بيتكتب بعد نجاح العملية، وفشله ما يفشّلش العملية نفسها. */
  private log(action: string, id: string, details: Record<string, unknown> = {}) {
    if (demo.on || !whoami.id) return;
    const audit = this.name.split('_')[0] + '_audit';
    void addDoc(collection(db, audit), { ...storeFields(), at: new Date().toISOString(), byId: whoami.id, byName: whoami.name, action, entity: this.name, entityId: id, details }).catch(() => undefined);
  }
  /** كل مستندات المجموعة مع بياناتها، بغض النظر عن نافذة التاريخ المحمّلة في الشاشة. */
  async allDocs(): Promise<{ id: string; data: any }[]> {
    if (demo.on) return demoRows(this.name).map((x) => ({ id: x.id, data: { ...x } }));
    const c = this.constraints();
    if (c === null) return [];
    const snap = await getDocs(query(collection(db, this.name), ...c));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }
}
