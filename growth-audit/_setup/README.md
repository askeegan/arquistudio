# Brand & Growth Audit funnel: setup and launch

This folder starts with `_`, so GitHub Pages (Jekyll) does not publish it. Nothing here goes on the website.

Nothing in it is secret either. All keys and the payment link live in Script Properties.

## What's in the funnel

| Piece | File | What it does |
|---|---|---|
| Landing page | `growth-audit/index.html` | The sales page and the four-step application, at arquistudio.co/growth-audit/ |
| Commercial terms | `growth-audit/config.js` | Price, delivery time, session length, credit, refund link and backend URL. Unconfirmed terms stay hidden. |
| Page styles and logic | `assets/audit.css`, `assets/audit.js` | Layout, form validation, saved progress, UTM capture, tracking events |
| Onboarding | `growth-audit/onboarding/index.html` | The questionnaire for paid clients. It only opens with a valid link from the payment confirmation email. Not indexed. |
| Backend | `_setup/growth-audit.gs` | Google Apps Script: validation, spam filtering, the Sheet pipeline, Klaviyo events, notifications, optional Notion |
| Email copy | `_setup/klaviyo-flows.md` | The six Klaviyo flows with their copy |
| Share image | `assets/img/audit/og.jpg` | The 1200×630 social preview |

## How an application moves

1. **The application is sent.** The Sheet gets a row with status New Application. Anna gets an email notification. Klaviyo receives *Audit Application Submitted*, which triggers the confirmation email.
2. **Anna reviews it.** She sets the status to Under Review if she wants to, then to **Approved**. The script sends *Approved* and *Payment Pending* with the payment link, then moves the row to Payment Pending. Klaviyo emails the link.
   - Applicants under $500k are not rejected automatically. Anna decides.
   - Choose **Closed** for a no. No automatic email goes out; Anna replies personally.
3. **The client pays** through the Airwallex link.
4. **Anna confirms the payment:**
   - In Airwallex, she checks that the payment exists and matches the email.
   - She pastes the payment reference into the row's Payment Reference cell, then chooses **Paid**.
   - The script refuses Paid if there's no reference.
   - It then sends *Audit Payment Confirmed* (value 495 USD) with a personal onboarding link and moves the row to Onboarding Pending.
5. **The client fills in onboarding.** The answers land in the Onboarding tab. The status moves to Audit In Progress, *Audit Onboarding Completed* is sent and Anna gets an email.
6. **The report is ready.** Anna adds the Report URL (and optionally a booking link in Strategy Session), then chooses **Audit Delivered**. Klaviyo sends the delivery email.
7. **After the session:** Strategy Session Completed, then Proposal Sent, then **Converted to Client** (sends *Audit Converted to Project*), or Closed.

Only people with edit access to the Sheet can change a status. There is no public admin URL.

## Setup, once

### 1. Google Sheet and Apps Script (about 15 minutes)

1. Create a Google Sheet, for example "ARQUI growth audit pipeline". Share it only with the team.
2. Open Extensions, then Apps Script. Paste in all of `growth-audit.gs` and save.
3. Open Project Settings, then Script Properties, and add these:

| Property | Value |
|---|---|
| `KLAVIYO_PRIVATE_KEY` | Klaviyo private key (see step 2) |
| `KLAVIYO_LIST_ID` | The ID of the list for people who opt in to marketing (optional) |
| `PAYMENT_URL` | `https://pay.airwallex.com/sgeltnmp894lwxamxuqmlc5lrr1` |
| `ONBOARDING_URL` | `https://arquistudio.co/growth-audit/onboarding/` |
| `NOTIFY_EMAIL` | Who gets notifications (defaults to you) |
| `NOTION_TOKEN`, `NOTION_DATABASE_ID` | Optional (see step 4) |

4. In the editor, choose the function **setup** and run it. Allow the permissions it asks for: the Sheet, sending email, outside requests and triggers. This creates the tabs, the status dropdown and the edit trigger.
5. Optional: run **testSubmit**. You should get a test row, a notification email and a Klaviyo profile. Delete them afterwards.
6. Deploy it: choose Deploy, then New deployment, then Web app.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Copy the URL that ends in `/exec`.
7. Paste that URL into `endpoint` in `growth-audit/config.js`.
   - Until you do, the form tells applicants to email Anna. It never pretends it sent anything.

If you change the script later, go to Deploy, then Manage deployments, then edit, choose New version, and deploy. The URL stays the same.

### 2. Klaviyo

1. Go to Settings, then API keys, and create a **private** key. Give it write access to Events, Profiles, Lists and Subscriptions, and put it in Script Properties. **Never put it in the website.**
2. Optional: create a list "Growth audit: marketing opt in" and add its ID to Script Properties as `KLAVIYO_LIST_ID`.
3. Build the six flows in `klaviyo-flows.md`. Each one appears as a trigger once its event has been sent at least once, and `testSubmit` sends the first.
4. Check that your sending domain is set up (Settings, then Domains) so the emails land in the inbox.

### 3. Airwallex

- The payment link is a fixed $495 USD link. It doesn't tell us who paid, so payment is matched by hand. Ask the client to pay with the same email; the approval email already says so.
- Use the payment reference from Airwallex as Payment Reference in the Sheet.
- **Later, to confirm payments automatically.** This is not built yet. It needs:
  - an Airwallex webhook for successful payments
  - a small endpoint (for example a Cloudflare Worker) that checks the webhook signature, then calls the Apps Script with a shared secret
  - Apps Script can't read request headers, so it can't check Airwallex signatures itself
  - per-customer payment links, or a reference field on the link, so a payment can be matched to its application

### 4. Notion (optional)

1. In Notion, create a database "Growth audit pipeline" with these properties:
   - **Name** (title)
   - **Status** (select, with the twelve stages)
   - **Email** (email)
   - **Brand** (text)
   - **Website** (URL)
   - **Revenue** (select)
   - **Budget** (select)
   - **Challenges** (multi-select)
   - **Applied** (date)
   - **App ID** (text)
2. Create an internal integration at notion.so/my-integrations and share the database with it.
3. Put the token and the database ID in Script Properties. Each application then gets a Notion page, and status changes update it.
   - The Sheet stays the place to change status; Notion mirrors it.

### 5. Analytics (optional)

The page pushes these events to `window.dataLayer`, and to `gtag` and `fbq` if they're on the page:
- `landing_page_viewed`
- `primary_cta_clicked` (with location)
- `application_started`
- `application_step_completed` (with step)
- `application_submitted`

The site has no Google Analytics or Meta Pixel today. If you add them:
- Load them only after visitors consent; a cookie banner is needed in the EU and UK.
- Map `application_submitted` to the Lead conversion.

Paid, delivered and converted happen in the Sheet. For those, use the Klaviyo events, or send them to Meta's Conversions API later with the same app_id.

## Terms Anna needs to confirm before launch

These are in `config.js`. Each is hidden from the page until its flag is set to `true`:

| Term | Current value | Flag |
|---|---|---|
| Delivery time | 5 business days after all onboarding information arrives | `deliveryConfirmed` |
| Strategy session length | 60 minutes | `sessionConfirmed` |
| Audit fee credit | $495 credited toward a project of $3,000+ booked within 30 days of delivery | `creditConfirmed` |
| Refund, cancellation and rescheduling terms | Not written yet. Add a page and put its link in `refundTermsUrl`. | |

Also to confirm:
- **Full payment upfront.** The page says payment comes after approval, but doesn't state the timing.
- **How fast applications are reviewed.** Nothing is promised on the page or in the emails.
- **The privacy policy.** It should mention applications, Klaviyo and Google, and the 30-day credit.

## Testing checklist

**Landing page**
- [ ] arquistudio.co/growth-audit/ loads on phone and desktop. All sections are there and images load.
- [ ] The title and meta description are right. A shared link shows the spiral-stair preview.
- [ ] Every "Get your Brand & Growth Audit" button opens the application.
- [ ] Esc, Close and the browser back button close the application.

**Application**
- [ ] Every step blocks Continue until its required fields are valid.
- [ ] Bad email or website formats show a message.
- [ ] Refreshing the page mid-application keeps your answers.
- [ ] With no endpoint, the last step shows the email fallback.
- [ ] With the endpoint:
  - submitting shows "Your next chapter starts here."
  - there's one new row in the Sheet, including UTMs when you arrive with `?utm_source=test`
  - the notification email arrives
  - the Klaviyo confirmation email arrives
- [ ] With the marketing box ticked: the profile is subscribed to the list. Leaving after step 1 starts the abandonment flow.
- [ ] Clicking Send twice creates only one row.

**Pipeline**
- [ ] Approved moves to Payment Pending and the approval email arrives with the Airwallex link.
- [ ] The payment link is nowhere in the page source.
- [ ] Paid without a reference is refused. Paid with a reference sends the onboarding email.
- [ ] The onboarding link works once, and refuses before payment and after submission.
- [ ] Audit Delivered without a Report URL is refused. With one, the delivery email arrives.
- [ ] Every Klaviyo event shows on the test profile, with the properties filled in.

## Launch

1. Confirm the terms above and set their flags in `config.js`.
2. Do the Sheet, Klaviyo and Airwallex setup above, and paste the endpoint into `config.js`.
3. Run through the testing checklist with your own email, then delete the test rows and profiles.
4. Merge the `growth-audit` branch into `main` with a pull request. GitHub Pages publishes it within a minute or two.
5. Link it from the website, Instagram and ManyChat when ready. The page isn't linked from the homepage yet.
