# Perception Reflected

Source for the Perception Reflected website, its interactive models, and the
Cloudflare Pages function in `functions/api/`.

```sh
./publish.sh
python3 _build/site_test.py
node _build/nephron/tests.mjs
```

The build writes the deployment files to `public/`. Cloudflare Pages settings
live in `wrangler.toml`. The prebuilt classic model is included. To rebuild it
from scratch, supply the local synthetic model archive described in
`_build/blackbox-classic/build.sh`. Keep the archive and local environment
settings outside Git.

## Run from a downloaded ZIP

Extract the ZIP, then open a terminal in its root:

```sh
sh publish.sh
python3 preview.py
```

Open `http://127.0.0.1:8000`. The preview serves the extracted website and
relays guide questions to the existing hosted Perception Reflected AI. It
needs an internet connection for generated answers and keeps the site's
built-in guidance available when the hosted guide cannot be reached.

To test changes to the actual Pages Function, use Wrangler with a Cloudflare
account configured for remote development:

```sh
npx wrangler login
npx wrangler pages dev public --ai AI
```

The Pages deployment serves `public/` with `functions/` and the `AI` binding in
`wrangler.toml`. See the [Cloudflare Pages AI binding docs](https://developers.cloudflare.com/pages/functions/bindings/#workers-ai).

## Concourse Cell District

Concourse includes a live walkable Cell District with instrument-driven experiments, cell interiors, receptor pockets, and a 1:1 binding assay workbench. Use the gate in Cells and Genes or the Cell District button. Drag to look; WASD moves, J/L and I/K also rotate the camera. See `_build/cell-lab/README.md` for controls, model limits, and checks.

## Black Box

See [_build/blackbox/README.md](_build/blackbox/README.md) for the kinetic and spatial contracts, sources, validation suite, and deployment layout.
