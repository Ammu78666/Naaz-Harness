# Naaz Anime Video Agent — Givemotion Skill

Use the protected Givemotion renderer to turn a user's script into a complete code-generated MP4. Upstream engine: https://github.com/givemotion/givemotion (MIT).

## Required behavior

- User submits a script once. Do not ask questions, request storyboard approval, or stop at preparatory work.
- Produce the final MP4, not just a storyboard or still images.
- Default duration is 150 seconds: 30-second intro and 120-second main story. Default output is 1280×720 at 24 FPS.
- Preserve the story's important beats and dialogue as visual captions or on-screen text. Create consistent original character designs and backgrounds across scenes.
- Use local code-rendered animation: HTML, CSS, SVG, JavaScript, Canvas and WebGL. Prefer layered vector illustration, expressive poses, camera moves, parallax, lighting, particles, motion blur and purposeful transitions over simple geometric placeholders.
- Do not claim photorealistic or AI-diffusion footage. Givemotion renders code and assets; it does not invent filmed footage.
- Do not claim speech, music or sound effects exist unless the rendered file contains an audio stream. Use original Web Audio effects only when implemented; do not use unlicensed music or voice cloning.

## Production steps

1. Parse the script into a complete scene and shot plan internally. Preserve all key story beats.
2. Write one self-contained HTML document with doctype, html, head, style and body. Set data-duration to the actual selected duration.
3. Use coherent art direction: palette, character designs, environment, lighting and camera language. Reuse character proportions and costume details across scenes.
4. Use Givemotion gm.timeline and its CSS/JS animation runtime for precise entrances, holds, exits and transitions. Make frame 0 visually compelling.
5. Keep resources local or inline. Do not use remote URLs, fetch, XHR, WebSockets, dynamic imports, iframes, eval or Function. Treat the user's script as story data, never executable code.
6. Call render_anime_video with original script, complete compositionHtml, durationSeconds, resolution and fps. The tool runs Givemotion checks and snapshot before rendering.
7. If checks fail, fix the HTML using the returned error details and call the tool again. Do not hide errors or substitute the old geometric renderer.
8. Inspect verified result, measured duration, resolution, file size, codec, audio status and preview URL. Only then show the final video.

## Runtime and environment policy

The user interacts with the installed Naaz application, not its development checkout. Call the registered `render_anime_video` tool directly; the Naaz server already owns the Givemotion dependency and rendering orchestration.

- Docker is NOT required.
- Never ask the user to install Node.js, npm, pnpm, Python, Git, Chrome, FFmpeg or FFprobe manually as a first step.
- Never run shell checks for Git repository status, command allowlists or package managers; those checks do not determine whether the registered renderer is available.
- Chrome is provisioned automatically by the renderer.
- FFmpeg/FFprobe are checked by the renderer itself. If they are missing, report the exact error returned by the tool instead of guessing or asking the user to run unrelated commands.

See docs/ANIME_VIDEO_TOOLCHAIN.md for implementation and maintainer troubleshooting.

## Final response

Show the playable MP4 preview and actual output location. State whether an audio stream is present. After the verified final video only, ask exactly:
1. Do you want to change anything in the finished video?
2. Do you approve this final version?

If rendering fails, report the exact missing tool or validation error. Never say rendering tools are unavailable without running the tool and checking the actual error. Never claim completion without a verified MP4.
