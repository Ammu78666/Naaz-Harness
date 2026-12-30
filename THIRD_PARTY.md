# Third-party dependencies

Runtime libraries are declared in each workspace package manifest. Notable dependencies: TypeScript, Zod, Fastify, @fastify/websocket, better-sqlite3, React, Vite, Commander, @inquirer/prompts, and Vitest. Each dependency retains its upstream license; review package metadata and generate a lockfile/SBOM before redistribution or production deployment.


## Video rendering
- Givemotion (npm package, MIT): https://github.com/givemotion/givemotion. Copyright notices and license are retained by the upstream package.
- Chrome / Chromium: installed separately by Givemotion under Google's applicable terms / Chromium BSD-3-Clause and other notices.
- FFmpeg / FFprobe: installed separately by the operator. The applicable license depends on the chosen build and enabled codecs; no FFmpeg binary is redistributed by Naaz.
