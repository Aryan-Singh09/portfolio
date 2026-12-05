/* ============================================================
   YOUR CONTENT LIVES HERE.
   Everything personal on the site is read from this one object.
   Edit the values, save, and refresh the page.

   While `placeholder` is true the site shows a small
   "sample content" tag in the corner.
   ============================================================ */
window.SITE = {
  placeholder: false,

  /* ---------- who you are ---------- */
  name: "Aryan Singh",               // full name, used in the title, footer and stickers
  initial: "A",                      // one letter for the logo square
  role: "Student developer",
  city: "Kolkata & Jaipur",
  email: "aryan0905singh@gmail.com",
  availability: "Open to projects, internships & hackathon teams",

  /* the giant scrolling line in the hero; your name is added after it */
  marquee: "Building web + AI tools",
  heroNote: "ideas → working software",   // the neon handwritten note
  intro: "First-year CSE student at Manipal University Jaipur. I turn ideas into working software, mostly in Python: FastAPI and Celery backends, Flask web apps and Tkinter desktop tools.",

  /* main photo: drop a file in /img and put its path here, e.g. "img/me.jpg" */
  photo: "img/aryan.jpg",
  photoAlt: "Aryan Singh at dusk, with city lights stretching out behind him",
  photoFocus: "35% 23%",            // which part stays in view when the screen crops the photo (x% matters on phones, y% on desktops)
  avatar: "img/aryan-suit.jpg",     // small square photo for the round footer sticker (falls back to the main photo)

  /* three numbers under the hero (they count up) */
  stats: [
    { value: 5,  suffix: "",   label: "Projects on GitHub, from desktop apps to a C memory allocator" },
    { value: 1,  suffix: "st", label: "Year of B.Tech CSE at Manipal University Jaipur" },
    { value: 24, suffix: "/7", label: "Stormline watches the forecast so people don't have to" }
  ],

  /* ---------- about ---------- */
  about: {
    /* wrap words in *stars* to set them in the italic serif */
    statement: "I like turning *ideas* into *working software.*",
    lead: "B.Tech Computer Science & Engineering at Manipal University Jaipur ('30), after Birla High School, Kolkata ('26).",
    body: "I mostly build with Python, using FastAPI, Flask and Celery for backends and Tkinter for desktop apps. My favourite project so far is Stormline, an SMS weather-alert system that watches live forecasts and warns people before severe rain or wind arrives. Away from the keyboard, you'll find me on a basketball or badminton court."
  },

  /* ---------- what I build (expanding cards) ---------- */
  focus: [
    { title: "Web apps", note: "web", tint: "#F49FCD", img: "",
      line: "Clean web apps with a real backend behind them.",
      tools: ["FastAPI", "Flask", "Jinja2", "JavaScript"] },
    { title: "Python projects", note: "python", tint: "#6AC4F9", img: "",
      line: "Desktop tools and scripts that make everyday jobs easier.",
      tools: ["Python", "Tkinter", "Pillow", "matplotlib"] },
    { title: "Real-time problem solving", note: "real-time", tint: "#6BDE84", img: "",
      line: "Systems that watch live data and act the moment it matters.",
      tools: ["Celery", "Redis", "Twilio", "Live APIs"] }
  ],

  /* ---------- projects ---------- */
  categories: [
    { id: "web",      label: "Web" },
    { id: "python",   label: "Python" },
    { id: "realtime", label: "Real-time" },
    { id: "desktop",  label: "Desktop" },
    { id: "systems",  label: "Systems / C" }
  ],
  githubAll: "https://github.com/Aryan-Singh09",   // link under the grid: "All my code on GitHub"
  /* img: a screenshot path in /img (optional, a colour cover is drawn if empty)
     featured: true puts it in the curved carousel too */
  projects: [
    { title: "Stormline", year: 2026, categories: ["realtime", "web", "python"], featured: true, img: "", live: "",
      code: "https://github.com/Aryan-Singh09/weather-alert-system",
      summary: "SMS alerts that warn people before severe rain or wind reaches them.",
      details: "Stormline watches the forecast for each user's saved location on a schedule and texts them when heavy rain, high wind or an official warning is on the way. Users sign in with their phone number and a one-time code. Forecasts are cached in Redis, and a Celery worker checks them every few minutes. The alert rules are one small, tested function shared by the dashboard and the background worker, so what you see and what triggers an SMS can never disagree.",
      stack: ["FastAPI", "Celery", "Redis", "Twilio", "SQLAlchemy", "OpenWeatherMap"] },
    { title: "mmalloc", year: 2026, categories: ["systems"], featured: true, img: "", live: "",
      code: "https://github.com/Aryan-Singh09/custom-allocator",
      summary: "A thread-safe replacement for malloc, written from scratch in C.",
      details: "A general-purpose memory allocator built directly on mmap. Free memory is kept in 118 size-class lists and placed by best fit, then blocks are split and merged on every free. Every pointer is 16-byte aligned, and a header check catches double frees and invalid pointers. It comes with a heap checker, tests and benchmarks.",
      stack: ["C17", "mmap", "pthreads", "Make"] },
    { title: "Smart Expense Manager", year: 2025, categories: ["python", "web", "desktop"], featured: true, img: "", live: "",
      code: "https://github.com/Aryan-Singh09/Expense-Calculator",
      summary: "Track daily spending as a desktop app or in the browser, with charts.",
      details: "Record the date, category and amount of every expense, and the app saves it all to a CSV file between sessions. It runs as a desktop app or as a local Flask web app. The desktop version draws bar and pie charts of spending by category, and simple rule-based tips flag where the budget is slipping.",
      stack: ["Python", "customtkinter", "Flask", "matplotlib"] },
    { title: "Notes App", year: 2026, categories: ["python", "desktop"], featured: true, img: "", live: "",
      code: "https://github.com/Aryan-Singh09/Notes-App",
      summary: "A dark-themed notes editor with keyboard shortcuts.",
      details: "Create, open, edit and save text notes in a clean dark interface, with shortcuts for new, open, save and exit, careful error handling for files, and a confirmation before quitting.",
      stack: ["Python", "Tkinter"] },
    { title: "Photo Slideshow", year: 2026, categories: ["python", "desktop"], featured: false, img: "", live: "",
      code: "https://github.com/Aryan-Singh09/Photos-Slideshow-App",
      summary: "Turn a folder of photos into a slideshow with one click.",
      details: "A small desktop app that loads images from your computer, resizes them for a consistent look and plays them as an automatic slideshow, changing every two seconds.",
      stack: ["Python", "Tkinter", "Pillow"] }
  ],

  /* ---------- achievements (expanding tabs) ---------- */
  achievements: [
    { category: "Coding",     tint: "#F49FCD", headline: "Inter-school coding competitions", tag: "winner",
      items: ["Won inter-school coding competitions", "Birla High School, Kolkata"] },
    { category: "Hackathons", tint: "#6AC4F9", headline: "HackX 4.0 participant", tag: "built under the clock",
      items: ["Took part in HackX 4.0", "One of the best-known hackathons at Manipal University Jaipur"] },
    { category: "Organising", tint: "#6BDE84", headline: "Helped host college hackathons", tag: "behind the scenes",
      items: ["Helped host a few hackathons at Manipal University Jaipur", "Saw how a hackathon runs from the organiser's side"] },
    { category: "Basketball", tint: "#F9FE5C", headline: "Inter-school basketball wins", tag: "on the court",
      items: ["Winner in several inter-school basketball competitions"] },
    { category: "Badminton",  tint: "#B4FCEE", headline: "U-15 state-level player", tag: "2021",
      items: ["Played badminton at state level in the under-15 category, 2021"] }
  ],

  /* ---------- beyond code (optional draggable photo board) ----------
     add 3 to 8 photos to show the section, e.g.
     { img: "img/hackathon.jpg", alt: "HackX 4.0 build night" } */
  beyond: [],

  /* ---------- FAQ ---------- */
  faq: [
    { q: "Can a first-year student handle a real project?",
      a: "Yes, and calmly. I keep the scope honest, show you a working version early, and keep you posted at every step, so you always know exactly where things stand." },
    { q: "What do you build best?",
      a: "Python backends with FastAPI or Flask, clean web apps on top of them, and tools that react to live data, like Stormline's weather alerts. If it should run quietly in the background and just get it right, that's my zone." },
    { q: "I only have a rough idea. Is that okay?",
      a: "That's a great place to start. We'll shape it into a short plan together, agree on a first version, and build from there. Clear steps, no surprises." },
    { q: "Do I own what you build?",
      a: "Completely. You get the full source code and a short walkthrough of how it works, so you're never stuck waiting on me." }
  ],

  /* ---------- services, budgets & cost estimator ----------
     prices are examples, change them to your own */
  pricing: {
    services: [
      { id: "landing",   name: "Landing page",           base: 4000,  perPage: 0,    maxPages: 1 },
      { id: "portfolio", name: "Student / personal portfolio", base: 6000, perPage: 1200, maxPages: 8 },
      { id: "refresh",   name: "Website refresh",        base: 5000,  perPage: 1000, maxPages: 12 },
      { id: "dashboard", name: "Data dashboard",         base: 8000,  perPage: 2000, maxPages: 6 },
      { id: "ai",        name: "AI tool or prompt workflow", base: 7000, perPage: 1500, maxPages: 6 },
      { id: "prototype", name: "App prototype",          base: 15000, perPage: 2500, maxPages: 10 },
      { id: "demo",      name: "Hackathon / demo polish", base: 3000, perPage: 800,  maxPages: 5 }
    ],
    addons: [
      { id: "cms",   name: "Editable content", price: 3000 },
      { id: "auth",  name: "User accounts / login", price: 5000 },
      { id: "seo",   name: "SEO and analytics setup", price: 1500 },
      { id: "anim",  name: "Custom animation", price: 2500 }
    ],
    rush: 0.25   // +25% when the deadline is under two weeks
  },
  budgets: ["Not sure yet", "Under ₹5,000", "₹5,000 – ₹15,000", "₹15,000 – ₹40,000", "₹40,000+"],

  /* ---------- links ---------- */
  socials: {
    github: "https://github.com/Aryan-Singh09",
    linkedin: "https://www.linkedin.com/in/aryan-singh-9a6179363/",
    instagram: "https://www.instagram.com/_aryx.n__/",
    x: "https://x.com/aryan09singh"
  },

  /* footer stickers */
  stickers: {
    badge: "Inter-school\ncoding winner",
    made: "Made in Kolkata & Jaipur",
    photo: "img/aryan-mirror.jpg"   // the small portrait card on the right; leave empty to show your initial
  }
};
