# Concourse Cell District

The Cell District runs inside Concourse's existing Three.js renderer and movement loop. There is no iframe or external-app transition. A physical gate in Cells and Genes, the Cell District button, and relevant field-guide entries enter the district. Tissue, cell-interior, and receptor-pocket views share one simulation instance. The original homepage, atlas, nephron model, and AI backend are preserved.

Desktop controls: WASD/arrows move, drag the canvas to look, J/L turn, I/K look vertically, E interacts, C opens the control desk, V toggles aerial view. Dragging does not request pointer lock. Touch retains left-side movement and right-side looking, with a visible interaction button. Instrument dialogs pause model time, and closing them returns to the world. Leaving the district pauses the simulation until re-entry. No background catch-up is attempted.

Use the cyan dispenser to add ligands, the amber observation desk to record live state, the violet station to change contact association, and the kinetics instrument to fit training conditions and evaluate held-out normalized binding observations. Cell membranes block the observer at tissue scale; E changes inspection scale. The eight-step experiment requires observed receptor occupancy, a recorded baseline, a rate change, a five-unit wait, and a cell visit/return. Its before/after result is explicitly a single illustrative trajectory, not causal evidence.

## Model corrections

Chemical contact outcomes use a timestamped binary-heap event queue. Diffusion and macro recipes remain time-stepped. A rendering pool only selects detailed encounter rings; all other encounters use the exact same stochastic model. Rendering capacity never consumes RNG draws and cannot change physics. Live rate changes invalidate old events. Brownian segments reflect at geometric boundaries rather than tunneling across cells. Curved-boundary diffusion and encounter capture remain finite-step approximations.

The contact association parameter is a first-order encounter hazard, not bulk bimolecular kon. Tissue coordinates, resources, and time use arbitrary model units. The 3D view renders an explicitly two-dimensional transport model. Nuclei, mitochondria, and pocket spheres are schematic landmarks; they do not add molecular evidence. There is no atomistic force field, calibrated cell pathway, or experimental biological validation.

The kinetics instrument is a separate constant-free-ligand 1:1 mass-action baseline, with seconds and nM. CSV columns are condition, split, time_s, ligand_nM, occupancy, initial_occupancy. Whole conditions must be assigned to train or test. Raw fluorescence/response units must first be normalized appropriately. Source provenance is user supplied and is not independently verified. Example data are synthetic. Residual-bootstrap parameter intervals assume independent, similarly distributed errors and do not represent uncertainty in biology or model discrepancy. The instrument does not calibrate spatial encounter rates or claim superiority over mass action.

Reference: Assay Guidance Manual, Analyzing Kinetic Binding Data, https://www.ncbi.nlm.nih.gov/books/NBK569501/.

## Verification

Run from the repository root:

```sh
sh publish.sh
python3 _build/site_test.py
node _build/nephron/tests.mjs
node _build/cell-lab/test-engine.cjs
node _build/cell-lab/test-assay.cjs
node _build/cell-lab/test-gameplay.cjs
node _build/cell-lab/test-camera.mjs
```

Engine checks cover ligand conservation, unique receptor ownership, event ordering, exact seeded reproducibility, live rate invalidation, zero association, membrane crossing, and identical entity states across 0, 1, 24, and 180 rendering slots. Free-diffusion MSD was 320.670 against an analytical expectation of 320. An ensemble binding fraction was 0.27269 against 0.27385 expected before encounter expiration. These are synthetic numerical checks, not experimental validation.

Assay checks recover synthetic kon≈0.001998 nM^-1 s^-1 and koff≈0.01802 s^-1 from true 0.002 and 0.018, with held-out occupancy RMSE≈0.005714. Modifying held-out outcomes cannot alter fitted parameters. Tests reject train/test condition leakage and missing values. Gameplay tests enforce ordering and actual observations. Camera tests verify drag updates without pointer lock or capture support, pitch bounds, cancellation, and blocked-input behavior.

The locally pinned Three.js 0.160.0 dependency retains its MIT license under models/vendor/THREE-LICENSE.txt.
