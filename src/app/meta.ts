/** System identity, navigation and permission catalogue. Core code imports these names. */
export const PREFIX = 'clinicsys';
export const USER_DOMAIN = 'users.' + PREFIX + '.app';
export const APP_TITLE = 'نظام إدارة العيادة';
export const APP_ICON = '🩺';
export const ADMIN_EMAIL = 'elhaddidiahmed@gmail.com';

export const PERMS = [
  { group: 'المرضى', key: 'patients.view', label: 'عرض المرضى' },
  { group: 'المرضى', key: 'patients.edit', label: 'تسجيل وتعديل بيانات المرضى' },
  { group: 'الملف الطبي', key: 'medical.view', label: 'عرض الملف الطبي والروشتات' },
  { group: 'الملف الطبي', key: 'medical.edit', label: 'تسجيل الكشف وكتابة الروشتات' },
  { group: 'المواعيد', key: 'appointments.view', label: 'عرض المواعيد' },
  { group: 'المواعيد', key: 'appointments.edit', label: 'الحجز وتعديل المواعيد' },
  { group: 'الأطباء', key: 'doctors.view', label: 'عرض الأطباء وجداولهم' },
  { group: 'الأطباء', key: 'doctors.edit', label: 'إدارة الأطباء والجداول والخدمات' },
  { group: 'الحسابات', key: 'billing.view', label: 'عرض الفواتير والمدفوعات' },
  { group: 'الحسابات', key: 'billing.edit', label: 'إنشاء الفواتير' },
  { group: 'الحسابات', key: 'payments.take', label: 'تحصيل المدفوعات' },
  { group: 'التقارير', key: 'reports.view', label: 'عرض التقارير' },
  { group: 'الإدارة', key: 'users.view', label: 'عرض المستخدمين والأدوار' },
  { group: 'الإدارة', key: 'users.edit', label: 'إدارة المستخدمين والأدوار' },
  { group: 'الإدارة', key: 'settings.edit', label: 'تعديل إعدادات العيادة' },
];
const all = PERMS.map((p) => p.key);
export const DEFAULT_ROLES: Record<string, { name: string; perms: string[] }> = {
  admin: { name: 'مدير النظام', perms: all },
  doctor: { name: 'طبيب', perms: ['patients.view', 'medical.view', 'medical.edit', 'appointments.view', 'doctors.view'] },
  reception: { name: 'استقبال', perms: ['patients.view', 'patients.edit', 'appointments.view', 'appointments.edit', 'doctors.view', 'billing.view', 'billing.edit', 'payments.take'] },
  accountant: { name: 'محاسب', perms: ['patients.view', 'billing.view', 'billing.edit', 'payments.take', 'reports.view', 'doctors.view'] },
};
export const ROLE_LABELS: Record<string, string> = Object.fromEntries(Object.entries(DEFAULT_ROLES).map(([k, v]) => [k, v.name]));

export const NAV: { path: string; label: string; ico: string; perm?: string }[] = [
  { path: '/home', label: 'الرئيسية', ico: '🏠' },
  { path: '/appointments', label: 'المواعيد والحجز', ico: '📅', perm: 'appointments.view' },
  { path: '/patients', label: 'المرضى', ico: '🧑‍⚕️', perm: 'patients.view' },
  { path: '/prescriptions', label: 'الروشتات', ico: '💊', perm: 'medical.view' },
  { path: '/doctors', label: 'الأطباء والجداول', ico: '👨‍⚕️', perm: 'doctors.view' },
  { path: '/services', label: 'الخدمات والأسعار', ico: '🏷️', perm: 'doctors.view' },
  { path: '/billing', label: 'الفواتير والمدفوعات', ico: '🧾', perm: 'billing.view' },
  { path: '/reports', label: 'التقارير', ico: '📈', perm: 'reports.view' },
  { path: '/users', label: 'المستخدمون', ico: '🔐', perm: 'users.view' },
  { path: '/roles', label: 'الأدوار والصلاحيات', ico: '🛡️', perm: 'users.view' },
  { path: '/audit', label: 'سجل التغييرات', ico: '📜', perm: 'users.view' },
  { path: '/settings', label: 'الإعدادات', ico: '⚙️', perm: 'settings.edit' },
];

export const ORG_KEY = 'clinicName';

export const SETTINGS_DEFAULTS = {
  clinicName: 'عيادة النور التخصصية',
  phone: '01001234567',
  address: 'شارع الجيش، المنصورة',
  slotMinutes: 20,
  invoiceFooter: 'نتمنى لكم دوام الصحة',
  logo: '',
};
