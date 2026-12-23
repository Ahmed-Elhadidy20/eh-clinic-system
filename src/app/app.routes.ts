import { Routes } from '@angular/router';
import { Denied, homeGuard, permGuard } from './core/shell';

const g = (perm: string) => ({ canActivate: [permGuard], data: { perm } });
export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
  { path: 'welcome', loadComponent: () => import('./pages/welcome').then((m) => m.Welcome) },
  { path: 'demo', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', loadComponent: () => import('./pages/home').then((m) => m.Home) },
  { path: 'appointments', ...g('appointments.view'), loadComponent: () => import('./pages/appointments').then((m) => m.Appointments) },
  { path: 'patients', ...g('patients.view'), loadComponent: () => import('./pages/patients').then((m) => m.Patients) },
  { path: 'patients/:id', ...g('patients.view'), loadComponent: () => import('./pages/patient-file').then((m) => m.PatientFile) },
  { path: 'prescriptions', ...g('medical.view'), loadComponent: () => import('./pages/prescriptions').then((m) => m.Prescriptions) },
  { path: 'doctors', ...g('doctors.view'), loadComponent: () => import('./pages/doctors').then((m) => m.Doctors) },
  { path: 'services', ...g('doctors.view'), loadComponent: () => import('./pages/services').then((m) => m.Services) },
  { path: 'billing', ...g('billing.view'), loadComponent: () => import('./pages/billing').then((m) => m.Billing) },
  { path: 'reports', ...g('reports.view'), loadComponent: () => import('./pages/reports').then((m) => m.Reports) },
  { path: 'users', ...g('users.view'), loadComponent: () => import('./core/admin-pages').then((m) => m.UsersPage) },
  { path: 'roles', ...g('users.view'), loadComponent: () => import('./core/admin-pages').then((m) => m.RolesPage) },
  { path: 'audit', ...g('users.view'), loadComponent: () => import('./pages/audit').then((m) => m.Audit) },
  { path: 'settings', ...g('settings.edit'), loadComponent: () => import('./pages/settings').then((m) => m.Settings) },
  { path: 'denied', component: Denied },
  { path: '**', redirectTo: '' },
];
