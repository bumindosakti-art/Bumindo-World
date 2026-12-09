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
- 3D factory preview with orbit camera, zoom, and clickable location pins
- Searchable directory of 40 numbered factory locations
- Character preview with WASD / arrow-key movement
- Product and service catalogue cards
- Quote request form that inserts into Supabase when environment variables are configured
- Fallback sample data so the site can be previewed without Supabase credentials

## Data notes
The company profile and product/service range are based on the official PT Bumindo Sakti company profile. Some product copy is introductory and should be checked by the Bumindo team before publication. RCP details and U-Ditch specifications should be maintained from the latest approved technical catalogue.

The 40 facility names follow the user-provided factory site-plan illustration.

## Important 3D reconstruction note
The current factory scene is an interactive 3D prototype, not yet a surveyed digital twin. Facility positions and dimensions are temporary illustrative placeholders. The uploaded site-plan image must be added to the repository and traced to place all 40 facilities accurately. The supplied BIS mascot illustration also needs to be added as a project asset and converted/rigged as a GLB model to replace the temporary geometric avatar.

## Supabase schema
Expected public tables:
- `factory_locations`
- `products`
- `quote_requests`

The browser client uses only the publishable/anon key and relies on Row Level Security.
