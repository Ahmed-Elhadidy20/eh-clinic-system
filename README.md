# نظام إدارة العيادة | Clinic Management System

**Live demo:** https://eh-clinic-system.pages.dev

A complete, Arabic-first (RTL) clinic management system built with Angular 20 and Firebase (Firestore + Email/Password authentication). It runs entirely in the browser as a single-page app and keeps all data in Firestore, so several users can work on the same data at the same time.

---

## Modules

| Module | What it does |
| --- | --- |
| **لوحة التحكم (Home)** | Today's appointments, patient counts, daily revenue, low-stock and unpaid-invoice alerts. |
| **المرضى (Patients)** | Patient registration with a medical file number, search by name/phone/number, full history: visits, prescriptions, invoices, appointments. |
| **ملف المريض (Patient file)** | One screen with the patient's demographics, visit history, prescriptions, invoices and balance. |
| **المواعيد (Appointments)** | Day/week calendar, booking against each doctor's working schedule (working days, hours, slot length), status flow (booked → confirmed → done / cancelled / no-show). |
| **الأطباء (Doctors)** | Doctors with specialty, consultation fee, schedule and share percentage. |
| **الخدمات (Services)** | Service catalogue with price and duration. |
| **الزيارات والروشتة (Visits & prescriptions)** | Visit record with diagnosis, notes, vitals; prescription lines (drug, dose, duration) with a printable A5 prescription. |
| **الفواتير والمدفوعات (Billing)** | Invoice per visit with services, discount, paid amount, remaining balance; take payments (cash/card/wallet), printable A5 invoice. |
| **التقارير (Reports)** | Revenue by day/doctor/service, patient visits, outstanding balances, date-range filters, print/export. |
| **المستخدمون والأدوار (Users & roles)** | Create staff logins (email + password), assign a role, deactivate a user; role editor with per-permission checkboxes. |
| **الإعدادات (Settings)** | Clinic name, address, phone, currency, invoice/prescription footer, working hours defaults. |

## Roles and permissions

| Role | Default permissions |
| --- | --- |
| `admin` (مدير النظام) | Everything, including users, roles and settings. |
| `doctor` (طبيب) | Patients, appointments, medical records, prescriptions, own schedule. |
| `reception` (استقبال) | Patient registration, appointments, billing view and payment taking. |
| `accountant` (محاسب) | Billing, payments, reports. |

Permissions are stored per role in Firestore (`clinicsys_roles/{role}.perms`). The UI hides menus, routes and buttons the role cannot use, and `firestore.rules` in this repo enforces the same permission strings on the server **once it is published to the Firebase project** (Firestore -> Rules -> paste -> Publish). Until that file is published, the project's existing rules apply and the UI check is the only gate.

## Tech

- Angular 20, standalone components, signals, hash-based routing (no server rewrite rules needed).
- Firestore for data, Firebase Auth (Email/Password) for sign-in.
- SCSS theme with full RTL layout, responsive down to 360 px, print styles for A5 invoices and prescriptions.
- No build-time secrets: the Firebase web config is a public client config (safe to expose; access is controlled by rules).

## Run locally

```bash
npm install
npm start            # http://localhost:4200
npm run build        # production build in dist/clinic
```

## Backend setup (Firebase)

The app talks to the Firebase project configured in `src/app/core/firebase-config.ts`.

1. Create a Firebase project (Spark/free plan is enough) and add a **Web app**.
2. Put the web app config into `src/app/core/firebase-config.ts`.
3. **Authentication → Sign-in method → Email/Password → Enable.**
4. **Firestore Database → Create database** (production mode, pick a region).
5. **Firestore → Rules**: paste `firestore.rules` from this repo and publish.
6. Open the app and sign in with the owner email set in `src/app/meta.ts` (`ADMIN_EMAIL`). On that first sign-in the app creates the admin profile and the four default roles automatically. Any other account needs a profile created from **المستخدمون**.

### Using a client's own Firebase project

Nothing in the code is tied to a specific project: change `firebase-config.ts`, publish `firestore.rules`, enable Email/Password, and set `ADMIN_EMAIL` in `src/app/meta.ts` to the client's email. The first sign-in with that email bootstraps the admin account and the default roles.

### Security rules model

`firestore.rules` is generated from `rules.config.json` by `gen-rules.mjs` (`node gen-rules.mjs`). Every collection is namespaced with the `clinicsys_` prefix:

- `clinicsys_users/{uid}` — staff profiles (role, active flag). A signed-in user needs an active profile.
- `clinicsys_roles/{role}` — permission lists per role.
- `clinicsys_meta/settings` — clinic settings; `clinicsys_meta/counters` — document number sequences.
- `clinicsys_patients`, `clinicsys_doctors`, `clinicsys_services`, `clinicsys_appointments`, `clinicsys_visits`, `clinicsys_prescriptions`, `clinicsys_invoices`, `clinicsys_payments`.

In `firestore.rules`, each read/write checks the permission string for that action, and partial updates (for example a doctor marking an appointment as done, or reception taking a payment) are limited to the fields that action needs.

## Deploy (Cloudflare Pages)

`npm run build` then upload `dist/clinic` as a static site (Cloudflare Pages direct upload, Netlify, GitHub Pages, or any static host). Routing is hash-based, so no SPA rewrite rules are required.

## Notes and limits

- All data in the demo is fictional sample data (generic Arabic names and random phone numbers).
- Deleting a staff member is done by deactivating the profile; their Firebase Auth login is left in place so historical records keep their author.
- Invoice and receipt numbers come from a Firestore transaction, so they need a network connection.
- No SMS/WhatsApp sending and no hardware device drivers; printing uses the browser's print dialog.
