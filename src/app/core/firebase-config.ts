/**
 * Firebase web config. It is public by design (it only identifies the project);
 * access is controlled by firestore.rules, not by hiding these values.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyAmgReuzrph1vnewgNXxroC3fIIeleAii4',
  authDomain: 'eh-clinic-system.firebaseapp.com',
  projectId: 'eh-clinic-system',
  storageBucket: 'eh-clinic-system.firebasestorage.app',
  messagingSenderId: '524518935610',
  appId: '1:524518935610:web:555e537f2e7d785ddbb903',
  /**
   * App Check site key (reCAPTCHA v3 / Fraud Defense). فاضي = App Check مش متفعّل.
   * لما المفتاح يتحط هنا، التطبيق يبعت توكنات App Check تلقائياً.
   */
  appCheckSiteKey: '',
};
