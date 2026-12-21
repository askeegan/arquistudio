/* ARQUI Brand & Growth Audit: everything commercial lives here, so it can change without touching the page.
   Every "Book" / "Get your audit" button goes straight to the checkout below; Anna follows up personally after payment.

   Before launch, check every line marked CONFIRM with Anna and set its *Confirmed flag to true.
   While a flag is false the page leaves that promise out instead of publishing an unconfirmed term. */
window.AUDIT_CONFIG = {
  // Google Apps Script web app URL (ends in /exec). Empty = the form shows an error and an email
  // fallback; it never pretends an application was sent.
  endpoint: '',

  // Checkout for the audit. Every booking button on the page uses this.
  paymentUrl: 'https://pay.airwallex.com/sgeltnmp894lwxamxuqmlc5lrr1',

  price: 495,
  currency: 'USD',

  // Delivery timeline, shown in the FAQ ("Usually 1 to 2 business days from when we have ...")
  deliveryDays: '1 to 2',
  deliveryConfirmed: true,

  // Testimonials, shown above the price. Real client quotes only, word for word.
  // name, brand and rating are optional: without a name the quote is signed "ARQUI client".
  // rating shows stars (1 to 5): only set it to the rating that client actually gave.
  // brand can also describe them anonymously, e.g. 'Founder, skincare brand'.
  //   { quote: 'What they said.', name: 'First Last', brand: 'Their brand', rating: 5 },
  testimonials: [
    { quote: 'The roadmap finally showed me where to start making the right changes in my business!', rating: 5 },
    { quote: 'Anna and team have been nothing but excellent brand partners.', rating: 5 },
    { quote: 'A premium service, I would recommend anyone wanting to increase their revenue.', rating: 5 },
  ],

  // CONFIRM: strategy session length
  sessionMinutes: 60,
  sessionConfirmed: false,

  // The short credit line under the price ("Your investment can be credited towards a qualifying ARQUI project.").
  // Set false to hide it everywhere. The exact terms below stay hidden until creditConfirmed is true.
  creditTeaser: true,

  // CONFIRM: audit fee credit
  creditMinProject: 3000,
  creditWindowDays: 30,
  creditConfirmed: false,

  // CONFIRM: cancellation, refund and rescheduling terms (link shown in the pricing block and FAQ once set)
  refundTermsUrl: '',

  contactEmail: 'anna@arquistudio.co'
};
