/* ARQUI Brand & Growth Audit: everything commercial lives here, so it can change without touching the page.
   The payment link is NOT here on purpose: it only goes out in the approval email (see the Apps Script setup).

   Before launch, check every line marked CONFIRM with Anna and set its *Confirmed flag to true.
   While a flag is false the page leaves that promise out instead of publishing an unconfirmed term. */
window.AUDIT_CONFIG = {
  // Google Apps Script web app URL (ends in /exec). Empty = the form shows an error and an email
  // fallback; it never pretends an application was sent.
  endpoint: '',

  price: 495,
  currency: 'USD',

  // CONFIRM: delivery timeline
  deliveryDays: 5,
  deliveryConfirmed: false,

  // CONFIRM: strategy session length
  sessionMinutes: 60,
  sessionConfirmed: false,

  // CONFIRM: audit fee credit
  creditMinProject: 3000,
  creditWindowDays: 30,
  creditConfirmed: false,

  // CONFIRM: cancellation, refund and rescheduling terms (link shown in the pricing block and FAQ once set)
  refundTermsUrl: '',

  contactEmail: 'anna@arquistudio.co'
};
