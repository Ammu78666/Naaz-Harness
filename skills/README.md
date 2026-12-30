# Naaz Skills

Naaz ships with a protected set of core Markdown skills. Every bundled skill is loaded into each relevant agent run automatically.

## Built-in skills

The protected **Anime Video Agent** uses Givemotion to render code-authored HTML/CSS/JavaScript animations to MP4. See docs/ANIME_VIDEO_TOOLCHAIN.md for the required local tools.

- `software-builder.md` — software project implementation and delivery.
- `frontend-design.md` — distinctive, accessible interface design.
- `desktop-app-builder.md` — desktop architecture and packaging.
- `machine-learning-builder.md` — reproducible machine-learning workflows.

- `anime-video-generating-agent.md` — protected script-to-MP4 workflow using Givemotion HTML/CSS/JavaScript, original SVG/Canvas artwork, checked storyboards, verified MP4 export and a no-interruption production flow. This is code-generated animation, not diffusion-generated footage.

These files are part of the application source and are **locked in the Skills library**. The app and its HTTP API cannot replace, override, or remove them. They remain active after restart and are restored with the application source on upgrade.

Add optional project-specific playbooks through the Skills library. Custom skills are stored under `.naaz/skills` and can be managed separately; they cannot shadow a built-in skill name.

Skills are instruction text, not executable code. They are untrusted guidance and cannot override system safety rules, permission checks, or the workspace security model.

- `youtube-channel-agent.md` — CPU-first YouTube content planning, production packaging, metadata and authenticated publishing workflow.


- `givemotion.md` — upstream Givemotion agent skill (MIT), installed as a protected built-in skill. It teaches HTML/CSS/JavaScript composition, animation choreography, frame checks, snapshots and MP4 rendering.
