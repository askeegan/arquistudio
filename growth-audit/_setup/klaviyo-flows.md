# Klaviyo flows for the Brand & Growth Audit

Every flow is triggered by a server-side event from `growth-audit.gs`. Build them in Klaviyo under Flows, then Create from scratch, with a **Metric** trigger.

House style: one column, black text on white, the ARQUI wordmark at the top, one lime button, and no images unless they're ours. Sign every email from Anna. No dashes in the copy.

Placeholders use Klaviyo syntax:
- `{{ first_name|default:'there' }}`
- `{{ person|lookup:'Brand Name' }}`
- `{{ event.payment_url }}`

## Events and profile properties

| Event (metric) | Sent when | Useful event properties |
|---|---|---|
| Audit Application Started | Step one done, **only if the marketing box was ticked** | app_id |
| Audit Application Submitted | Application sent | app_id, brand, revenue |
| Audit Application Approved | Status set to Approved in the Sheet | payment_url, price, currency |
| Audit Payment Pending | Straight after Approved | payment_url |
| Audit Payment Confirmed | Status set to Paid (needs a payment reference) | onboarding_url, value 495 USD |
| Audit Onboarding Completed | Onboarding form sent, or status set to Audit In Progress | |
| Audit Delivered | Status set to Audit Delivered (needs a Report URL) | report_url, session_link |
| Audit Converted to Project | Status set to Converted to Client | |

The script keeps these profile properties up to date:
- Brand Name, Website URL
- Annual Revenue Range, Monthly Marketing Budget
- Growth Challenges, Current Marketing Activities, Business Goals
- Audit Application Status, Audit Payment Status
- Audit Application Date, Audit Payment Date, Audit Delivery Date
- Audit App ID, Audit Referrer, Audit Landing Page
- UTM Source, UTM Medium, UTM Campaign, UTM Content, UTM Term

**Payment Link Clicked.** Klaviyo records this on its own, as Clicked Email on the approval and reminder emails with the Airwallex URL. Report on it with a filter on that link.

---

## 1. Application abandonment

- **Trigger:** Audit Application Started
- **Flow filter:** has Audit Application Submitted zero times since starting this flow
- **Smart sending:** on

**Wait 3 hours, then send**

> **Subject:** Your audit application is still open
> **Preview:** Pick up where you left off.
>
> Hi {{ first_name|default:'there' }},
>
> You started telling us about {{ person|lookup:'Brand Name'|default:'your brand' }} but didn't quite finish. Your answers are saved on the device you used, so it only takes a minute to send.
>
> **[Finish my application]** → https://arquistudio.co/growth-audit/#apply
>
> If something stopped you, or you have a question first, just reply. It comes straight to me.
>
> Anna
> Founder, ARQUI STUDIO

**Wait 2 days, then send (same filter)**

> **Subject:** A question before you apply?
>
> Hi {{ first_name|default:'there' }},
>
> A lot of founders pause at the same point: is an audit the right next step, or should we just fix the website, the ads or the emails? That's exactly what the audit answers. It shows you where growth is really being held back, so you invest in the right thing first.
>
> **[Finish my application]**
>
> Anna

---

## 2. Application confirmation

- **Trigger:** Audit Application Submitted
- **Send:** immediately

> **Subject:** We've got your application
> **Preview:** Here's what happens next.
>
> Hi {{ first_name|default:'there' }},
>
> Thank you for telling us about {{ person|lookup:'Brand Name' }}. Our team will personally review your application to understand your business and whether the Brand & Growth Audit is the right fit.
>
> You'll hear from us by email once we've reviewed it. In the meantime, feel free to reply with anything you'd like us to know.
>
> Anna
> Founder, ARQUI STUDIO

**Decision needed:** should this email promise a review time (for example "within two business days")? Leave it out until Anna commits to one.

---

## 3. Approval with payment link

- **Trigger:** Audit Application Approved
- **Send:** immediately
- The payment link only ever appears here and in flow 4. It is never on the website.

> **Subject:** You're approved for the ARQUI Brand & Growth Audit
> **Preview:** Secure your audit to get started.
>
> Hi {{ first_name|default:'there' }},
>
> Good news. We've reviewed your application and we'd love to work on {{ person|lookup:'Brand Name' }}.
>
> Your audit is a one time investment of $495 USD. It includes your personalised five pillar assessment, competitor analysis, conversion and retention recommendations, a prioritised 90 day growth roadmap and a private strategy session with our team.
>
> **[Secure my audit]** → `{{ event.payment_url }}`
>
> Please pay with this email address so we can match your payment. As soon as it's confirmed, we'll send your onboarding questions and we'll get to work.
>
> Anna

**Add once approved by Anna:**
- delivery time
- session length
- the audit fee credit
- a link to the refund and cancellation terms

---

## 4. Payment reminder

- **Trigger:** Audit Payment Pending
- **Flow filter:** person property Audit Payment Status equals Pending (checked again before each email)

**Wait 2 days**

> **Subject:** Your audit spot is waiting
>
> Hi {{ first_name|default:'there' }},
>
> Just a reminder that your Brand & Growth Audit is approved and ready to start as soon as your payment is in.
>
> **[Secure my audit]** → `{{ event.payment_url }}`
>
> Any questions, just reply.
>
> Anna

**Wait 4 days**

> **Subject:** Should we hold your audit?
>
> Hi {{ first_name|default:'there' }},
>
> We haven't seen your payment yet, so I wanted to check in. If the timing isn't right, no problem at all. Reply and let me know, and we'll pick it up whenever suits you.
>
> **[Secure my audit]**
>
> Anna

---

## 5. Payment confirmed and onboarding

- **Trigger:** Audit Payment Confirmed
- **Send:** immediately
- **Revenue:** this event carries value 495 USD, so Klaviyo reports it

> **Subject:** Payment received. Let's get to know your brand.
>
> Hi {{ first_name|default:'there' }},
>
> Thank you, your payment is confirmed and your audit is booked in.
>
> The next step is a short onboarding questionnaire about your brand, your setup and your numbers. It takes about fifteen minutes. Rough numbers are fine. We never need your passwords: where access helps, we'll ask for a read only invite you can remove at any time.
>
> **[Start onboarding]** → `{{ event.onboarding_url }}`
>
> Anna

**Wait 2 days.** Conditional split: Audit Application Status is still Onboarding Pending.

> **Subject:** We're ready when you are
>
> Hi {{ first_name|default:'there' }}, your audit starts as soon as we have your onboarding answers.
>
> **[Start onboarding]**
>
> Anna

---

## 6. Delivery and conversion

- **Trigger:** Audit Delivered
- **Send:** immediately

> **Subject:** Your Brand & Growth Audit is ready
>
> Hi {{ first_name|default:'there' }},
>
> Your audit for {{ person|lookup:'Brand Name' }} is ready.
>
> **[Open my audit]** → `{{ event.report_url }}`
>
> {% if event.session_link %}Book your strategy session here: {{ event.session_link }}{% endif %}
>
> In the session we'll walk you through the findings, answer your questions and agree on what to prioritise first.
>
> Anna

**Wait 1 day after the session.** Anna moves the status to Strategy Session Completed; this email can be sent by hand or from a second flow on that property.

> **Subject:** Your next chapter
>
> Hi {{ first_name|default:'there' }},
>
> Thank you for your time yesterday. Your roadmap is yours to use, whether you build it with your own team or with us.
>
> If you'd like ARQUI to bring it to life, reply to this email and I'll send a proposal.
>
> Anna

**Add the audit fee credit line only once its terms are confirmed.**

**Trigger:** Audit Converted to Project. Send an internal notification, or a welcome email from your client onboarding.
