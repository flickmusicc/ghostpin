# Private Spot Share

Build a clean, minimalist, mobile-first web app for anonymous, temporary location sharing. No user accounts, no sign-ups, no cookies, and no analytics or tracking scripts.

Core Concept:
A sender picks an exact spot on a map, optionally adds a short note, chooses an expiration time, and gets a unique private share link and short 6-character code. Anyone with that link or code can view the spot until it expires, then open it directly in their preferred navigation app.

Design & Aesthetic:
- Extremely clean, modern, high-contrast minimalist UI (inspired by Apple Maps / Linear / Notion).
- Mobile-first single-column card layout, generous whitespace, subtle borders, crisp typography, and zero clutter.
- Support both light mode and dark mode cleanly.

Screen 1: Create & Share a Spot (Home `/`)
1. Interactive Map Picker:
   - Use OpenStreetMap / Leaflet (no paid API key required for MVP) with a draggable center pin so the user can pan/zoom to place the exact spot, plus a "Use my current location" button (one-time browser geolocation lookup only—never continuously tracked or stored with user identity).
   - Include a clean address/place search bar to jump the map to an area quickly.
2. Optional Note Field:
   - Single-line or compact text input (max 140 characters) with placeholder: "Optional landmark note (e.g., 'Red bench by the north entrance')".
3. Expiration Selector:
   - Clean segmented control with options: "1 Hour", "6 Hours", "24 Hours", and "One-time view".
4. Create Button:
   - Primary CTA button: "Create Private Spot Link".
5. Share Result Card (shown after creation):
   - Displays the generated share URL (using an unguessable random token in the URL, e.g., `/s/[random-token]`) and a matching short code.
   - One-tap "Copy Link" button, native mobile Share sheet button (`navigator.share` fallback to copy), and a clean QR code for instant in-person sharing.
   - Clearly shows when the link will expire.

Screen 2: View Shared Spot (`/s/[token]`)
- Also accessible from the home screen via a subtle "Have a spot code?" input.
- If the token is invalid or expired, show a clean "This spot link has expired or does not exist" screen with a button to create a new spot.
- If valid:
  1. Show a clean, focused map centered on the exact pinned spot with a clear marker.
  2. Display the optional note prominently in a clean card (if provided) and a subtle countdown/expiry indicator (e.g., "Expires in 58 min").
  3. Navigation Handoff Buttons:
     - "Open in Apple Maps" (`https://maps.apple.com/?daddr=LAT,LNG`)
     - "Open in Google Maps" (`https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`)
     - "Open in Waze" (`https://waze.com/ul?ll=LAT,LNG&navigate=yes`)
     - "Copy Coordinates" button (`LAT, LNG`) for any other GPS app.
  4. Do NOT show any sender name, device info, IP address, or view history.

Privacy & Architecture Requirements:
- Store ONLY: random unguessable token, short code, latitude, longitude, optional note, expiration timestamp, and a boolean flag for "one-time view".
- Do NOT collect or store IP addresses, user agents, accounts, emails, or analytics.
- Enforce expiration on the backend/database level: expired or already-viewed one-time spots must be permanently deleted or rejected on fetch so they cannot be accessed after expiration.
- Never index `/s/*` pages in search engines (`noindex, nofollow`).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/af9bbab9-b710-44f5-954d-9271e04b7871).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
