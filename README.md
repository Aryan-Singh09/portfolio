# Portfolio site

A one-page student-developer portfolio with a client area. Plain HTML, CSS and JavaScript: no build step, no npm.

```
index.html          public site
dashboard.html      client + admin area
terms.html, privacy.html, refunds.html, delivery.html, pricing.html, contact.html
                    policy pages (Razorpay asks for these)
css/styles.css      colours (dark + light), layout, every section
css/portal.css      dashboard layout
css/legal.css       policy pages
js/content.js       ← YOUR CONTENT: edit this file
js/config.js        Supabase + Formspree keys, currency
js/supa.js          shared Supabase client
js/main.js          renders content.js, all interactions and motion
js/portal.js        sign-in, dashboards, chat, cost estimator, payments
js/theme.js         applies the saved light/dark choice before the page draws
js/prices.js        fills the tables on pricing.html
_headers            security headers, including which sites scripts may load from
supabase/schema.sql database tables and access rules
supabase/functions/razorpay/index.ts
                    server function that talks to Razorpay
img/                your photos and project screenshots
robots.txt, sitemap.xml
                    tell search engines which pages to list
```

## Run it locally

Any static server works. From this folder:

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. Don't open `index.html` straight from disk with `file://`, because some features need a real server.

## 1. Put in your content

Everything personal is in **`js/content.js`**: name, tagline, intro, stats, focus areas, projects, achievements, FAQ, prices, links and stickers.

- **Photo:** put it in `img/` and set `photo: "img/me.jpg"`. A tall portrait of at least 2000px works best for the hero.
- **Projects:** add an object per project. `featured: true` also puts it in the curved carousel. `img` is optional; without it a colour cover is drawn from the title.
- **Formatting:** wrap words in `*stars*` in `about.statement` to set them in the italic serif.
- **Extra photos:** add 3–8 to `beyond` to show the draggable "Beyond code" board.
- **Finish:** when every value is yours, set `placeholder: false` to hide the "Sample content" tag.

## 2. Turn on the client area (Supabase, free)

Until this is done, the site still works:

- The enquiry form opens the visitor's email app with the brief filled in.
- `dashboard.html` runs in **demo mode** with sample data. Use `?demo=client` or `?demo=admin` to switch views.

To go live:

1. **Create a project.** Sign up at supabase.com and create a new project.
2. **Copy the keys.** In **Project Settings → API Keys**, copy the *publishable* key (on older projects, the *anon public* key) into `js/config.js`. Your project URL is `https://<project-id>.supabase.co`, where the project ID is the code in your dashboard's address. The publishable key is meant to be public; the access rules in `schema.sql` protect the data. Never put the *secret* / *service_role* key in the site.
3. **Create the tables.** Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it.
4. **Set the redirect URLs.** In **Authentication → URL Configuration**, set *Site URL* to your live address and add `https://<your-site>/dashboard.html` (and `http://localhost:4173/dashboard.html` for testing) to *Redirect URLs*. Keep **Confirm email** on, because that's what stops someone claiming another person's enquiries.
5. **Make yourself admin.** Sign up on your own site (Sign in → Create account). Then run this in the SQL Editor, with your email:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

   Sign out and back in. You'll now see the admin dashboard.

6. **Set up email before real clients sign up.** Supabase's built-in email sender is for testing only. It sends **2 emails an hour**, and only to members of your Supabase team. Anyone else gets "Email address not authorized", and the sign-in box tells them to email you instead.
   - **Without your own domain, use Gmail.** Turn on 2-Step Verification for the Google account. Then create an app password at myaccount.google.com/apppasswords. In **Authentication → Emails → SMTP Settings**, enter:
     - host `smtp.gmail.com`
     - port `587`
     - username: your full Gmail address
     - password: the app password
     - sender email: the same Gmail address

     Gmail sends up to about 500 emails a day.
   - **With your own domain, use a provider.** Resend, Brevo and similar providers need a domain you own, verified with DNS records. Enter their SMTP details in the same place.
   - **Raise the limit.** Supabase then allows 30 emails an hour. You can change that in **Authentication → Rate Limits**.

   **Test accounts without email:** go to **Authentication → Users → Add user → Create new user** and tick *Auto Confirm User*. No email is sent, and the site still creates the account's profile.

**Optional email alerts:** create a form at formspree.io and put its id in `config.js` → `formspreeId`. Each enquiry is then also emailed to you.

### How the client area works

- **Visitors** send enquiries from the public form, with or without an account.
- **Clients** sign up with the same email to see their enquiries. They also get project progress and your updates, a cost estimator that can send an enquiry, live chat with you, and their profile.
- **You (admin):**
  - **Enquiries:** accept or decline them. Accepting one creates a project for that client.
  - **Projects:** move the progress slider and post updates.
  - **Overview:** see which services are most popular.
  - **Chat:** message each client in their own thread.
- **Access rules:** clients can only ever read their own rows. Only the admin can change projects, statuses or anyone else's data. All of this is enforced in the database (row-level security), not just in the page.

## 3. Publish (Cloudflare Pages)

The site is live at **https://aryan-singh.pages.dev**, on the Cloudflare Pages project `aryan-singh`. There's no build step. Only the website files are uploaded: the `.html` pages, `_headers`, `css/`, `js/` and `img/`. The README, `supabase/` and git files stay off the site.

To publish changes, run this from the folder that contains `portfolio/`:

```bash
rm -rf site && mkdir site && rsync -a --exclude .git --exclude .gitignore --exclude README.md --exclude supabase --exclude .DS_Store portfolio/ site/
npx wrangler@4.171.0 pages deploy site --project-name aryan-singh --branch main
```

- **First time on a computer:** run `npx wrangler@4.171.0 login` once to sign in to Cloudflare.
- **`_headers`:** adds the browser security headers and keeps the client area out of search results. See section 6 before you add a script, a library or an image from another site.
- **Supabase:** in **Authentication → URL Configuration**, set *Site URL* to `https://aryan-singh.pages.dev` and add `https://aryan-singh.pages.dev/**` to *Redirect URLs*.
- **Clean links:** Cloudflare serves `dashboard.html` at `/dashboard`.

## 4. Take payments (Razorpay)

Clients pay you from their dashboard by card, UPI, netbanking or wallet. Razorpay collects the money and pays it into your bank account, usually within a few working days, minus its fee (about 2% + GST per payment on the standard plan).

**How it works**

- **You:** in the admin dashboard, open **Payments** and request a payment on a project, e.g. "Advance (50%)", ₹5,000. Every project card also has a **Request a payment** link.
- **Your client:** sees **Pay ₹5,000** on their overview, their project and their Payments page. It opens Razorpay's payment window, where they choose card, UPI, netbanking or wallet.
- **Marked paid automatically:** the server function asks Razorpay whether the money arrived and records the method and Razorpay payment ID. A webhook also catches payments where the client closed the tab straight after paying.
- **Cash or bank transfer:** use **Mark paid by hand**.
- **Safety:** the amount always comes from the database, never from the browser. Your Razorpay secret lives only in Supabase. Card, UPI and bank details are entered in Razorpay's window and never reach this site.

**Set it up (test mode first, no KYC needed)**

1. **Database.** Run the updated `supabase/schema.sql` in the SQL Editor again. It adds the `payments` table and its access rules, and is safe to re-run.
2. **Razorpay account.** Sign up at razorpay.com. As a student freelancer, pick the **Unregistered** business type and use your own PAN and bank account for KYC. You can test before KYC is approved.
3. **Test keys.** In the Razorpay Dashboard, switch to **Test mode**, then **Account & Settings → API Keys → Generate key**. Keep the *Key Secret* private: never put it in the site or in chat.
4. **Server function.** In Supabase, go to **Edge Functions → Deploy a new function → Via editor**. Name it `razorpay`, paste all of `supabase/functions/razorpay/index.ts` and deploy. Then, in the function's **Details / Settings**, turn **off** "Verify JWT" (Enforce JWT verification). The function checks sign-ins itself, and Razorpay's webhook can't send one.
   With the Supabase CLI instead: `npx supabase functions deploy razorpay --no-verify-jwt --project-ref mfajpamytpruqipnygnv`.
5. **Secrets.** In **Edge Functions → Secrets**, add:
   - `RAZORPAY_KEY_ID`: the Key ID (`rzp_test_…`)
   - `RAZORPAY_KEY_SECRET`: the Key Secret
   - `RAZORPAY_WEBHOOK_SECRET`: a long random password you make up, used again in step 6
   - `ALLOWED_ORIGINS`: only if the site moves to another address, e.g. `https://example.com`. Without it, only https://aryan-singh.pages.dev can use the function from a browser.
6. **Webhook.** In Razorpay, go to **Account & Settings → Webhooks → Add new webhook**:
   - URL: `https://mfajpamytpruqipnygnv.supabase.co/functions/v1/razorpay`
   - Secret: the same `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured` and `order.paid`
7. **Test.** As admin, request a small payment on a test project. Sign in as that client and pay it with one of Razorpay's test cards or test UPI IDs, listed in Razorpay's "Test card details" docs. It should turn **Paid** in both dashboards.

**Go live** after Razorpay approves your KYC:

1. Generate **live** keys and replace `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in Supabase.
2. Add the same webhook again in **Live mode** with a new secret, and update `RAZORPAY_WEBHOOK_SECRET`.

**Policy pages.** Razorpay asks for these during activation:

- https://aryan-singh.pages.dev/terms
- https://aryan-singh.pages.dev/privacy
- https://aryan-singh.pages.dev/refunds
- https://aryan-singh.pages.dev/delivery
- https://aryan-singh.pages.dev/pricing
- https://aryan-singh.pages.dev/contact

They're drafts written for a student freelancer. Read them and change anything that doesn't match how you work. They aren't legal advice.

## 5. Show up on Google

The site already has what Google needs: page titles and descriptions, `robots.txt`, `sitemap.xml`, canonical links and profile data (your name, photo, city and social links) in `index.html`. The client area is marked `noindex`, so it never appears in results.

To get listed faster and see how people find you:

1. Open [Google Search Console](https://search.google.com/search-console) and sign in with your Google account.
2. **Add property → URL prefix**: `https://aryan-singh.pages.dev/`.
3. Choose the **HTML tag** method and copy the `<meta name="google-site-verification" ...>` tag. Add it to the `<head>` of `index.html` (next to the other `<meta>` tags), publish, then click **Verify**. Keep the tag there: removing it un-verifies the site.
4. **Sitemaps** → enter `sitemap.xml` → **Submit**.
5. **URL inspection** → paste `https://aryan-singh.pages.dev/` → **Request indexing**.

A new site usually appears within a few days to a couple of weeks. Searching your name finds it fastest when other places link to it: put the link on your GitHub profile, LinkedIn and Instagram bio. When you change a page, update its `<lastmod>` date in `sitemap.xml`.

## 6. Security

**What protects the site**

- **Database rules** (`supabase/schema.sql`): each client can read only their own rows. Only the admin can change projects, statuses and payments. This holds even if someone edits the page's code in their browser, because the database checks every request.
- **Spam limits** (also in `schema.sql`): 5 enquiries an hour per connection and per email address, 60 an hour in total, and 20 chat messages a minute per client. To change them, edit the numbers in `limit_enquiries` and `limit_messages` and run the file again.
- **Passwords:** Supabase stores them hashed. The site never saves or logs them.
- **Payments** (`supabase/functions/razorpay/index.ts`): the amount comes from the database, Razorpay confirms the money arrived, and the paid amount has to match.
- **`_headers`:** the browser only runs scripts from the exact addresses listed there, so injected code is blocked.
- **Library fingerprints:** each library `<script>` has an `integrity` value. If the file is ever tampered with, the browser refuses to run it.

**Settings only you can change**

1. **Supabase → Authentication → Sign In / Providers → Email:** set the minimum password length to 8 or more and keep **Confirm email** on.
2. **Two-step verification:** turn it on for Supabase, Cloudflare, GitHub, Razorpay and the Gmail account behind them. Whoever gets into one of those accounts gets past everything above.

**When you change the site**

- **Update a library:** change its version in the HTML and in `_headers`, then replace its `integrity` value with the output of:

  ```bash
  curl -s https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js | openssl dgst -sha384 -binary | openssl base64 -A
  ```

  Put `sha384-` in front of it. Use files the package really contains: jsDelivr generates some `.min.js` files itself, and those can change.
- **Add JavaScript:** put it in a file in `js/`. Scripts written inside a page are blocked.
- **Add images:** put them in `img/`. Images from other sites are blocked.
- **Change `schema.sql` or the payment function:** they only take effect once you run or deploy them in Supabase.
- **Secrets:** never put the Supabase *secret* key or the Razorpay *Key Secret* in this folder. The *publishable* key in `config.js` is meant to be public.

## Credits

- **Layout:** inspired by a student portfolio's dark layout.
- **Interactions:** the curved carousel, expanding cards and tabs, draggable board and peelable stickers are adapted from a UiChemy demo template.
- **No reused assets:** no text, images or branding from either source are used.
- **Fonts:** Google Fonts (SIL Open Font License).
- **Libraries** (from jsDelivr):
  - GSAP 3.15.1 (GreenSock standard licence)
  - Lenis 1.3.30 (MIT)
  - Chart.js 4.6.2 (MIT)
  - supabase-js 2.120.0 (MIT)
