# Bumindo World

Virtual factory experience concept for PT Bumindo Sakti.

## Tech stack
- React + TypeScript + Vite
- Three.js + React Three Fiber + Drei
- Supabase JS client (optional)
- Responsive CSS

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set these variables in `.env.local` or your hosting provider:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (Supabase publishable key or legacy anon key)

Never expose a Supabase service-role key in browser code.

## Current prototype
- Responsive Bumindo-branded landing page
- Reconstructed 3D factory preview based on the user-provided satellite screenshot, with orbit camera, zoom, and clickable location pins
- Searchable directory of 40 numbered factory locations
- Geometric walkable character with WASD / arrow-key movement
- Industrial roof rib details, concrete pipe storage props, yard trucks, open production yard, and perimeter greenery
- Product and service catalogue cards
- Quote request form that inserts into Supabase when environment variables are configured
- Fallback sample data so the site can be previewed without Supabase credentials

## Data notes
The company profile and product/service range are based on the official PT Bumindo Sakti company profile. Some product copy is introductory and should be checked by the Bumindo team before publication. RCP details and U-Ditch specifications should be maintained from the latest approved technical catalogue.

The 40 facility names follow the existing factory-location dataset and are not yet individually georeferenced to the visible structures.

## Important 3D reconstruction note
The current factory scene is an interactive 3D reconstruction draft, not a surveyed digital twin. Its broad arrangement follows the user's satellite screenshot: long production roofs in the upper portion, a central open yard, smaller support buildings toward the lower portion, and a greener eastern edge. Roof details, storage props, and trucks are illustrative 3D assets. Building footprints, dimensions, orientation, and the exact placement of all 40 numbered facility pins still require verification against a measured site plan or facility-by-facility reference photos.\n\nTinyFish review of the public Google Maps gallery could access only 10 visible items (8 photos and 2 videos), although the listing indicated 789 total photos. One visible industrial-yard photo showed a metal-roofed building, loading area, dump truck, loader, and box truck. The accessible gallery did not clearly verify the stock of precast products. Do not treat those 10 items as a complete survey.\n\nThe current avatar is a temporary geometric character. The supplied BIS mascot illustration still needs to be added as a project asset and converted/rigged as a GLB model.

## Supabase schema
Expected public tables:
- `factory_locations`
- `products`
- `quote_requests`

The browser client uses only the publishable/anon key and relies on Row Level Security.


<!-- Trigger GitHub Pages Vite deployment -->
