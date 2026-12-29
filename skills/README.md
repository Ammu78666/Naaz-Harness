# Naaz Skills

Naaz ships with a protected set of core Markdown skills. Every bundled skill is loaded into each relevant agent run automatically.

## Built-in skills

- `software-builder.md` — software project implementation and delivery.
- `frontend-design.md` — distinctive, accessible interface design.
- `desktop-app-builder.md` — desktop architecture and packaging.
- `machine-learning-builder.md` — reproducible machine-learning workflows.

These files are part of the application source and are **locked in the Skills library**. The app and its HTTP API cannot replace, override, or remove them. They remain active after restart and are restored with the application source on upgrade.

Add optional project-specific playbooks through the Skills library. Custom skills are stored under `.naaz/skills` and can be managed separately; they cannot shadow a built-in skill name.

Skills are instruction text, not executable code. They are untrusted guidance and cannot override system safety rules, permission checks, or the workspace security model.
