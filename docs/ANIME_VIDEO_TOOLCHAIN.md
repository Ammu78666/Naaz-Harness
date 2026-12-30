# Naaz Anime Video Toolchain

## Selected engine

Naaz uses the givemotion npm package from https://github.com/givemotion/givemotion. It is MIT-licensed and designed for AI coding agents. Compositions are HTML documents animated with CSS, JavaScript, SVG, Canvas and WebGL; the engine renders frames with headless Chrome and encodes MP4 with FFmpeg.

This replaces the previous geometric FFmpeg filter-only renderer as the Anime Video Agent's primary path. It does not generate photorealistic or diffusion-model anime footage. It renders agent-authored code and locally available assets deterministically.

## Required tools

| Tool | Purpose | How Naaz obtains it |
|---|---|---|
| Node.js 22 | Runs Naaz and Givemotion | Existing Naaz desktop runtime |
| givemotion npm package | Animation, checks, snapshots and rendering API | Installed as a server dependency through pnpm |
| Chrome / Chrome for Testing | Headless browser frame capture | Automatically installed by Givemotion ensureChrome on first render |
| FFmpeg | Encodes frames and mixes audio into MP4 | Must be installed on PATH; optionally set NAAZ_FFMPEG_PATH |
| FFprobe | Verifies codec, dimensions, duration and audio stream | Must be installed on PATH; optionally set NAAZ_FFPROBE_PATH |

Givemotion has no required npm runtime dependencies. Chrome and FFmpeg are separate system tools and are not redistributed by Givemotion. FFmpeg licensing depends on the build installed by the user.

## Runtime workflow

1. The Anime Video Agent reads the user's script and creates a complete HTML composition with original character illustrations, scene backgrounds, camera movement, lighting, transitions and timed animation.
2. The agent submits the original script and composition HTML to the protected render_anime_video tool.
3. Naaz rejects remote network resources, dynamic imports, embedded documents and dynamic code evaluation in the composition.
4. Givemotion installs/locates Chrome, checks the composition, creates a contact sheet, and renders H.264 MP4.
5. FFprobe verifies the actual file. Naaz exposes only a verified file through the existing range-enabled MP4 preview route.
6. Source HTML, snapshots and final MP4 remain in anime-video/episode-YYYY-MM-DD/.

## Output defaults

- 150 seconds total: 30-second intro + 120-second story.
- 1280×720 (720p), 24 FPS by default.
- 1920×1080 (1080p) when selected and the host can render it.
- H.264 MP4; audio is present only if the composition actually produced an audio stream.

## Troubleshooting

Run npx givemotion doctor in a development checkout to inspect Chrome, FFmpeg and the agent skill. Install FFmpeg and FFprobe using a trusted OS package manager and ensure both are on PATH. For custom executable paths, set NAAZ_FFMPEG_PATH and NAAZ_FFPROBE_PATH before starting Naaz. On Linux hosts where AppArmor blocks Chrome's user-namespace sandbox, set GIVEMOTION_NO_SANDBOX=1 only when running in a trusted, isolated environment; this disables Chrome's sandbox and is not enabled by default.

## Upstream references and licensing

- Engine: https://github.com/givemotion/givemotion
- Agent skill and motion recipes: https://github.com/givemotion/givemotion/tree/main/skills/givemotion
- API: https://github.com/givemotion/givemotion/blob/main/src/types/api.d.ts
- License: MIT; preserve upstream copyright and license notices when redistributing upstream code.
- Alternative evaluated: https://github.com/remotion-dev/remotion (React-based video composition; source-available licensing differs from MIT).
- Alternative evaluated: https://github.com/motion-canvas/motion-canvas (TypeScript animation library and editor, oriented to vector animation and voice-over sync).

## End-user setup: Docker is not required

The installed Naaz desktop app calls the built-in `render_anime_video` tool. Users submit a script in the Anime Video Agent; they do not need a Git checkout, terminal access, npm/pnpm, Python or Docker. The renderer provisions Chrome and checks its own FFmpeg/FFprobe dependencies. If rendering fails, the agent must report the exact error returned by the renderer rather than asking the user to run unrelated development commands.
