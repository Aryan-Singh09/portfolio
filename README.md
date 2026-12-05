# Portfolio site

A one-page student-developer portfolio with a client area. Plain HTML, CSS and JavaScript: no build step, no npm.

```
index.html          public site
dashboard.html      client + admin area
css/styles.css      colours (dark + light), layout, every section
css/portal.css      dashboard layout
js/content.js       ← YOUR CONTENT: edit this file
js/config.js        Supabase + Formspree keys, currency
js/supa.js          shared Supabase client
js/main.js          renders content.js, all interactions and motion
js/portal.js        sign-in, dashboards, chat, cost estimator
supabase/schema.sql database tables and access rules
img/                your photos and project screenshots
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

The site is live at **https://aryan-singh.pages.dev**, on the Cloudflare Pages project `aryan-singh`. There's no build step. Only the website files are uploaded: `index.html`, `dashboard.html`, `404.html`, `_headers`, `css/`, `js/` and `img/`.

To publish changes, run this from the folder that contains `portfolio/`:

```bash
rm -rf site && mkdir site && rsync -a --exclude .DS_Store --exclude .gitkeep portfolio/{index.html,dashboard.html,404.html,_headers,css,js,img} site/
npx wrangler@4.171.0 pages deploy site --project-name aryan-singh --branch main
```

- **First time on a computer:** run `npx wrangler@4.171.0 login` once to sign in to Cloudflare.
- **`_headers`:** adds standard browser security headers and keeps the client area out of search results.
- **Supabase:** in **Authentication → URL Configuration**, set *Site URL* to `https://aryan-singh.pages.dev` and add `https://aryan-singh.pages.dev/**` to *Redirect URLs*.
- **Clean links:** Cloudflare serves `dashboard.html` at `/dashboard`.

## Credits

- **Layout:** inspired by a student portfolio's dark layout.
- **Interactions:** the curved carousel, expanding cards and tabs, draggable board and peelable stickers are adapted from a UiChemy demo template.
- **No reused assets:** no text, images or branding from either source are used.
- **Fonts:** Google Fonts (SIL Open Font License).
- **Libraries** (from jsDelivr):
  - GSAP 3.12.5 (GreenSock standard licence)
  - Lenis 1.3.26 (MIT)
  - Chart.js 4.4.1 (MIT)
  - supabase-js 2.45.4 (MIT)
