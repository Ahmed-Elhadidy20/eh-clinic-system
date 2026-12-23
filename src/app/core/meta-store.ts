import { Injectable, signal } from '@angular/core';
import { doc, onSnapshot, runTransaction, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import { Coll, currentStore, storeFields } from './store';
import { ORG_KEY, PREFIX, SETTINGS_DEFAULTS } from '../meta';
import { OrgName } from './export';
import { demo, persistDemo } from './demo';

/** Per-system settings document + gap-free-ish sequence counters (receipt numbers, invoice numbers...). */
@Injectable({ providedIn: 'root' })
export class Meta {
  readonly settings = signal<Record<string, any>>({ ...SETTINGS_DEFAULTS });
  private unsub?: Unsubscribe;
  constructor() {
    // follow the same lifecycle as collections: live while signed in
    const poll = setInterval(() => {
      if (Coll.ready && !this.unsub) this.start();
      if (!Coll.ready && this.unsub) { this.unsub(); this.unsub = undefined; }
    }, 400);
    void poll;
  }
  /** مستند الإعدادات بيتخص كل عيادة لوحدها، عشان عيادتين في نفس المشروع مايشوفوش إعدادات بعض. */
  private get settingsId() { return 'settings_' + (currentStore.id || 'default'); }
  private get countersId() { return 'counters_' + (currentStore.id || 'default'); }
  private start() {
    if (demo.on) {
      const v = { ...SETTINGS_DEFAULTS, ...demo.state.settings };
      this.settings.set(v);
      OrgName.value = String(v[ORG_KEY] ?? '');
      return;
    }
    this.unsub = onSnapshot(doc(db, `${PREFIX}_meta`, this.settingsId), (s) => {
      const v = { ...SETTINGS_DEFAULTS, ...(s.data() ?? {}) };
      this.settings.set(v);
      OrgName.value = String(v[ORG_KEY] ?? '');
    }, () => undefined);
  }
  get<T = any>(k: string): T { return this.settings()[k] as T; }
  save(v: Record<string, any>) {
    if (demo.on) {
      demo.state.settings = { ...demo.state.settings, ...v };
      this.settings.set({ ...SETTINGS_DEFAULTS, ...demo.state.settings });
      OrgName.value = String(this.settings()[ORG_KEY] ?? '');
      persistDemo();
      return Promise.resolve();
    }
    return setDoc(doc(db, `${PREFIX}_meta`, this.settingsId), { ...v, ...storeFields() }, { merge: true });
  }

  /** Atomically take the next number of a named sequence. Needs a connection. */
  next(seq: string): Promise<number> {
    if (demo.on) {
      const n = (demo.state.counters[seq] ?? 0) + 1;
      demo.state.counters[seq] = n;
      persistDemo();
      return Promise.resolve(n);
    }
    const ref = doc(db, `${PREFIX}_meta`, this.countersId);
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const n = ((snap.data()?.[seq] as number) ?? 0) + 1;
      tx.set(ref, { [seq]: n, ...storeFields() }, { merge: true });
      return n;
    });
  }
}
