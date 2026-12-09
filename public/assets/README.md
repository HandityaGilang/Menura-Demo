# MENURA assets

- `brand/` contains the original forest-green MENURA cutlery monogram, its vector wordmark and secondary lockup, and the demo restaurant marks.
- `icons/categories/` contains 15 original category illustrations. Editorial uses warm line drawings, Japanese Minimal uses subdued geometric drawings, and Bold & Playful uses colored character drawings. Each set covers the five category types supported by the editor.
- `icons/` also contains project-specific SVGs. Other UI icons use Lucide under its ISC license.
- `illustrations/` contains original SVG assets for onboarding and empty states.
- `food/` contains locally optimized synthetic demo photography. The built-in image generator created a contact sheet featuring an Indonesian cafe interior, iced palm sugar latte, sambal matah chicken rice, iced matcha, kaya toast, and iced lychee soda. The cover and promotion use crops of that sheet.
- `pwa/` contains PNG icon sizes, SVG splash artwork, and a PNG splash screen. The in-app loading state animates the secondary mark with CSS and supports reduced motion.
- `print/` contains the original QR stand artwork. The dashboard overlays a live table QR code when it creates a printable stand.
- DM Sans and Fraunces are distributed locally through Fontsource under the SIL Open Font License.

Run `node scripts/prepare-brand.mjs` from the workspace to regenerate the category SVGs and raster PWA artwork.

## Image generation prompt

> Create a premium realistic Indonesian cafe food photography contact sheet in a 3:2 landscape image, exactly 3 columns x 2 rows, equal seamless square tiles touching with NO borders, NO text. Each object centered safely inside its own tile. Warm natural late afternoon sun, earthy dark olive, walnut, cream palettes, Kinfolk tactile editorial aesthetic. TOP LEFT: atmospheric Indonesian coffee shop interior with wooden bar, woven lamps, plants, glass window light and empty dark shaded room on left for overlay. TOP CENTER: Indonesian iced palm sugar latte in clear short ribbed glass, visible ice and crema on dark walnut table. TOP RIGHT: Indonesian grilled chicken rice bowl with sambal matah, cucumber and fried egg, on forest dark ceramic, overhead. BOTTOM LEFT: iced green matcha latte in clear glass on olive table. BOTTOM CENTER: thick toasted kaya brioche with butter on dark ceramic plate. BOTTOM RIGHT: iced lychee soda in clear glass with lime and lychees on dark gray stone. High-end realistic advertisement photography, tightly framed, appetizing, six distinct photos.

