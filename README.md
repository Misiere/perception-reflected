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
