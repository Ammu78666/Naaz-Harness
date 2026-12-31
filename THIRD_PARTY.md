# Third-party dependencies

Runtime libraries are declared in each workspace package manifest. Notable dependencies: TypeScript, Zod, Fastify, @fastify/websocket, better-sqlite3, React, Vite, Commander, @inquirer/prompts, and Vitest. Each dependency retains its upstream license; review package metadata and generate a lockfile/SBOM before redistribution or production deployment.


## Video rendering
- Givemotion (npm package, MIT): https://github.com/givemotion/givemotion. Copyright notices and license are retained by the upstream package.
- Chrome / Chromium: installed separately by Givemotion under Google's applicable terms / Chromium BSD-3-Clause and other notices.
- FFmpeg / FFprobe: installed separately by the operator. The applicable license depends on the chosen build and enabled codecs; no FFmpeg binary is redistributed by Naaz.

## Agent workflow integration
- Hermes Agent (Nous Research, MIT): https://github.com/NousResearch/hermes-agent. Naaz 0.2.15 adds a Hermes-inspired autonomous operator playbook and built-in agent preset; it does not vendor the upstream Python runtime or its dependency tree. If upstream source is incorporated in a future release, retain the Hermes MIT copyright and permission notice and audit each third-party dependency/license independently.
- Hermes upstream LICENSE includes a Google OAuth credential restriction: forks must register their own Google Cloud OAuth client and must not reuse Nous Research's registered client ID. Naaz must use its own authorized OAuth credentials; the upstream notice does not grant Gemini Connect access.
