# Model upgrade spec: Black Box, Concourse (Biochem City), Kidneys

For: another AI (ChatGPT, Gemini, Claude) or a developer. Everything must run as **static files** inside `site/models/` (no server, no build step required; ES modules from a CDN are fine). Current versions (already bug-fixed) are the starting point: `site/models/blackbox.html`, `concourse.html`, `kidneys.html`. Owner: Patrick Cole. Deliver one model at a time; each must work on desktop and phone.

---

## 1. Black Box v2: real brain atlas + neuroimaging tool bench + queryable model

**STATUS 27 Sep 2026: built** (`site/models/blackbox.html`, NiiVue 0.69.0, MNI152 + AAL + Yeh 2022 HCP tract atlas via jsDelivr pinned to niivue commit ee9aefce6ce0). Done: steps 1, 2, 3 (on AAL, approximate), 4, 5 (whole atlas, direction-colored, X-ray), 6, 7 (live AI via ask.js + offline notes), 8. **Remaining:** swap AAL for a Desikan–Killiany/aparc atlas so entorhinal cortex has its own label; per-bundle tract toggles; self-host the image files in `site/models/data/` (MANUAL #23-style).

**Goal.** Replace the stylized sphere-brain with a real anatomical brain the user can rotate, slice and query, with tau spread shown on real regions.

**Use these free, open resources (verify license on each page before use):**
- **NiiVue** (`@niivue/niivue` on jsDelivr, BSD-2): WebGL viewer for NIfTI volumes, meshes, tractography and ROI drawing. It is the core of v2.
- **MNI152 template** (T1, 1 mm) and **Desikan–Killiany / aseg** parcellation, as NIfTI. Candidate: NiiVue's demo images (`niivue/niivue-demo-images` on GitHub). Otherwise use FreeSurfer's `fsaverage` (FreeSurfer license) or TemplateFlow (`templateflow.org`, CC-BY). Parcellations need a color lookup table (FreeSurferColorLUT).
- **Pial/white surface meshes**: fsaverage (GIfTI) for a smooth 3D brain.
- **Tractography (DTI)**: HCP-derived population tract atlas in TRK/TCK format, e.g. the ones in NiiVue demo images or the ORG atlas (check license). NiiVue loads `.trk/.tck/.trx` directly.

**Features (in build order):**
1. Load MNI152 T1 plus the DK/aseg parcellation as a labelled overlay: tri-planar view and 3D render, with opacity and colormap controls.
2. **Parcellation explorer**: hover or click a voxel to show the region name (via the LUT). Toggle each region on or off, and search regions by name.
3. **Tau staging layer**: map Braak I–VI (and the locus coeruleus "stage 0") to DK regions. Braak I–II: entorhinal. III: parahippocampal, fusiform, lingual, amygdala. IV: inferior/middle temporal, insula, cingulate. V–VI: rest of neocortex, then primary sensory/visual. Take the region lists from the published Braak-ROI definitions (Schöll et al. 2016 / Maass et al. 2017) and cite them in the UI. A stage slider colors the regions (reuse `ACTIVATION` logic).
4. **ROI tools**: NiiVue drawing mode with pen, fill, erase and a label picker. Show voxel count and volume (mm³). Save the ROI as NIfTI (download button; may be blocked inside Claude artifacts, but fine on a normal host).
5. **DTI layer**: load a tract atlas, toggle major bundles (arcuate, cingulum, uncinate, corpus callosum, corticospinal), and color by direction.
6. **Upload your own scan**: drag in a `.nii.gz`. Processing stays in the browser; add a privacy note ("stays on your computer").
7. **Queryable model**, in two modes:
   - (a) **Offline**: the curated keyword knowledge base (already exists), extended with one entry per region: function, Braak stage, tau-PET notes, reference-region role.
   - (b) **Optional LLM**: a text box that sends the question plus the selected region and stage to a user-supplied API endpoint. Never hard-code keys; read the key from a settings field kept in localStorage; default is off. The answer must cite region data from the knowledge base.
8. **Cite sources** on screen: atlas, template, tract atlas, Braak ROI paper.

**Acceptance tests:**
- Clicking left entorhinal cortex shows "ctx-lh-entorhinal" and Braak I–II.
- The slider at stage VI colors occipital cortex.
- Drawing an ROI shows a volume in mm³.
- The page loads in under 5 s on a laptop, with no console errors.

---

## 2. Concourse v2: "Biochem City", a first-person world of connected science

**STATUS 27 Sep 2026: built** (`site/models/concourse.html`, three.js 0.160.0; data in `concourse-data.json`; 2D original kept as `concourse-map.html`). Done: first-person walking (pointer lock + touch joystick/drag), collision, facade labels, info panel with curve, phone (Connections + walk-me-there arrow, Edit district/shape/add-remove roads with localStorage + export/import/reset, Quiz, Ask via live AI), minimap, Nephron building (E) opening the kidney tracker. **Update 27 Sep 2026 (redesign):** content now comes from Quarks to Communities (159 concepts, 11 districts, 194 edges each with a one-line mechanism and source); every concept is rendered as what it is (`city-kinds.js`); approaching a concept lights arcs to all its links with relation labels; the phone shows the mechanism for each link. **Remaining:** A* path drawn on the road graph (currently straight-line arrow), instanced/merged meshes for performance, the 2D map (`concourse-map.html`) still uses the original 7-district embedded data, and bespoke (not generic) models for the Quarks concepts where a better physical model exists.

**Goal.** Turn the 2D map into a walkable 3D city. Districts are fields (Math, Computation, Physics, Chemistry, Biology, Ecology, Psych/Stats). Buildings are concepts. Roads and highways are the connections between concepts.

**Stack:** three.js (cdnjs/jsDelivr, pinned version) with `PointerLockControls` for desktop (WASD + mouse) and on-screen joystick/touch controls for phones. Keep the scene low-poly: instanced boxes for buildings and one merged mesh per district.

**Data:** keep one JSON file (`concourse-data.json`) with `districts[]`, `buildings[]` (id, district, name, equation, description, curve shape, tags) and `edges[]` (from, to, relation text). Start from the existing `DISTRICTS`, `BUILDINGS` and `HIGHWAYS`, and add the corrected equations from the Study atlas.

**Features:**
1. First-person walking with collision against buildings. Each building shows its name on a floating label and its equation on the facade (canvas texture).
2. Walking up to a building opens an info panel: the equation, the description, and a Chart.js mini-plot of its curve shape (as now).
3. **The phone**: press `P`, or tap the phone icon, to open an in-world handheld UI (HTML overlay styled as a phone) with three tabs:
   - **Connections**: a table of every edge touching the current building, with a "Walk me there" button that shows an arrow and path (A* over the road graph).
   - **Edit**: dropdowns to change a building's district, its connections (add or remove an edge with a relation label) and its curve shape. Edits save to localStorage, with Export JSON and Import JSON buttons.
   - **Quiz**: the existing quiz, relocated.
4. **Kidney district**: one building is "The Nephron". Entering it loads the Kidneys simulation (below) as an interior scene.
5. A minimap in a corner.

**Acceptance tests:**
- Walk from "Gradient Field" to "Michaelis–Menten" by following the route.
- Adding an edge in the phone draws a new road immediately and persists after reload.
- The world runs at 60 fps with ~40 buildings on a mid laptop and is usable on a phone.

---

## 3. Kidneys v2: nephron inside the city

**STATUS 27 Sep 2026: built** — `site/models/nephron3d.html` (three.js tube by segment, instanced particles with per-segment reabsorption, ADH/aldosterone/glucose/hydration/penicillin controls, osmolality + urine readout, ride-along camera); linked from the tracker and reachable from The Nephron building in Biochem City. **Remaining:** calibrate particle rates against a textbook table; open Nephron 3D directly from the city building (currently opens the tracker, which links to 3D).

**Goal.** Keep the current solute tracker (already corrected: filtrate concentrations in mM, penicillin G protein binding ~50–60%, ethanol elimination ~15 mg/dL/h), and add a walkable nephron interior.

1. A 3D tube path: glomerulus → PCT → descending limb → ascending limb (thin, thick) → DCT → collecting duct. Particles represent solutes, colored as in the current legend.
2. The input selector (food or drug) and hydration state (normal, dehydrated, overhydrated) change the particle mix and water movement. ADH changes collecting-duct water loss; aldosterone changes Na⁺/K⁺ at the DCT/CD.
3. A readout panel with approximate concentration and osmolality per segment (use textbook values: filtrate ~300 mOsm/kg; thick ascending limb exit ~100; medullary interstitium up to ~1200 when concentrating). Label them "illustrative".
4. It works standalone (`kidneys.html`) and as the interior of the Nephron building in Concourse v2.

---

## Rules for whoever builds this
- Static files only; pin every CDN version; no API keys in code.
- Keep the dark site style (`../assets/style.css` colors: black background, #F2F2F2 text, #B9E3E6 accent, Poppins headings).
- Add a "← Back to models" link on each model page.
- Science claims shown in the UI need a source line. When unsure, write "illustrative" instead of inventing numbers.
- After building, update `content/models.html` descriptions and run `python3 build_site.py`.
