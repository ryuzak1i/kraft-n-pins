# ⋆˚꩜ kraft n' pins — Official Website

Welcome to the frontend repository for **kraft n' pins**! This is a vibrant, interactive, and fully responsive website built using **HTML5, CSS3**, and **Vanilla JavaScript**[cite: 21, 22, 23, 24]. The design captures the cute, pastel, and student-friendly aesthetic of our local custom button-pin business based in Imus, Cavite and Manila! ♡[cite: 22]

Live Demo: https://ryuzak1i.github.io/kraft-n-pins/

## Features & Navigation (˶ᵔ ᵕ ᵔ˶)

The site combines a smooth-scrolling landing page (`index.html`) with a dedicated interactive order builder (`orderform.html`), broken down into the following sections[cite: 22, 24]:

- **Home:** A cozy welcome hero section introducing our passion project, with direct links to the order builder and size/pricing guide.
- **Shop Pins:** An interactive size selector displaying our customizable sizes (`25mm`, `32mm`, `58mm`) and budget-friendly bundles (**Solo, Duo/Trio, Squad 5+1 FREE**).
- **How to Order:** A simple, step-by-step guide explaining how buyers can order.
- **About Us:** The story of two sister-students who started this business in February 2025 to bring your imagination to life.
- **FAQ:** Expandable accordions with quick answers regarding our student-friendly policies (no minimum orders, processing times, pricing, and local operations).
- **Order Now (Interactive Checkout):** A full custom order form with a live basket, design uploads or Google Drive link submission, holographic upgrades, and a receipt modal[cite: 22, 24].

## 🚀 Advanced Interactive Features (New!)

Our latest updates transformed the site into a fully interactive web app:

- **Dynamic Basket & Live Calculation:** Users can select sizes, bundles, and toggle **Rainbow Holographic Film Upgrades** (`+PHP 6` per pin) with **Select All / Undo All** controls. The basket updates quantities and calculates totals in real-time.
- **Dual Design Submission Modes:**
  - **Drop Images:** Custom drag-and-drop zones dynamically generated per pin size in your basket. Accepts image files, enforces pin-count limits, and includes a square-grid gallery preview modal.
  - **Google Drive Link:** Option to paste a Google Drive folder or file URL with live validation for `drive.google.com` and `docs.google.com` links.
- **Mobile Bottom-Sheet Basket:** On smaller screens (`≤ 992px`), the basket turns into a floating **View Basket** pill that slides up a bottom-sheet drawer with true **swipe-down-to-close** gesture support.
- **Rush Order Toggle & Processing UI:** A sleek custom toggle that automatically updates estimated processing times based on whether it's a standard (`1–2 business days`), bulk (`5–10 business days` for 30+ pins), or priority rush order.
- **Order Summary & Google Apps Script Backend:** A clean receipt modal with customer details validation (including 11-digit `09XXXXXXXXX` phone checks and `Cash` / `GCash` selection). Images are converted to Base64 and sent as a structured JSON payload via the Fetch API to a Google Apps Script backend[cite: 23, 24].

## Design & UX Highlights （＾ω＾）

- **Responsive Layout:** Built using modern **CSS Flexbox and Grid** with tailored breakpoints (`1366px`, `992px`, `768px`, `480px`) and a collapsible mobile hamburger menu so it looks great on smartphones, tablets, and desktops.
- **Cohesive Branding:** Features a soft, pastel color palette (pinks, creams, and yellow accents) tailored to our student community.
- **Micro-Interactions:** Includes playful hover states, custom radio buttons, floating background accents, click animations, and smooth state transitions (like the sweeping holographic toggle animation).
- **Custom Modals:** Clean, blur-backed overlays for the image preview gallery, mobile basket drawer, and final checkout receipt[cite: 21, 24].

## Tech Stack (꒪▿꒪)

- **HTML5:** Structured, semantic markup (`index.html` and `orderform.html`).
- **CSS3:** Flexbox, Grid layout, advanced selectors (including `:has()`), keyframe animations, and Media Queries for responsiveness.
- **JavaScript (ES6):** Vanilla JS handling DOM manipulation, File API (`FileReader`), Base64 encoding, touch-gesture tracking, basket/upload state management, and `async/await` Fetch API requests[cite: 23].