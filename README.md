# VCOM: Version Controlled Operating Map

VCOM is a shared map of what a company runs, who owns it and what depends on it. Claude checks the map before new work starts and updates it when the work is done.

This repository has everything: the [paper](PAPER.md) that explains the approach, the Claude plugin, and the starting point for your company's own map.

## Install

Open Claude Code, in the terminal or the desktop app's Code tab, and say:

> **Install VCOM from https://github.com/magictrashbag/vcom and add my work to the map.**

The sentence is the same for everyone. Claude installs the plugin, reads the titles and opening requests of your past sessions on this computer, and shows you what it would add. You answer one message, and Claude makes your first commit.

- **If your company has a map,** your work goes to its steward as a pull request to approve.
- **If it does not,** Claude creates one as a separate private repository, with your work as the first entries.

You need Git, a GitHub account signed in with `gh auth login`, and access to your company's map if it already has one.

The map is always a separate, private repository. Never add company entries to this public one.

## Instructions for Claude

Follow these when someone asks you to install VCOM from this repository or folder.

1. Get a copy. For a repository address, clone it to a new temporary folder. For a local folder, use it where it is.
2. Read `plugins/vcom/skills/start/SKILL.md` in that copy and follow it now. It finds or creates the company's map and installs the plugin from there. Do not install the plugin from a starter, where `plugins/vcom/skills/check/references/company.md` says the map repository is `NOT SET`.

## What is read and what is shared

- The session reader runs on your computer and sends nothing anywhere by itself. Claude sees its summary: session titles, opening requests, project folders, names of files created, and pull requests. It does not include Claude's replies or the contents of files, and it removes text that looks like a credential.
- Only the entries you approve go on the map. Personal projects and sensitive topics are left out.
- Everyone with access to the repository can read every entry.
- Claude Code keeps sessions for 30 days unless that setting was changed, so older work may need to be added by hand. Sessions that ran in the cloud and chats on claude.ai are not on your computer and are not read.

## Everyday use

Work as usual. Claude checks the map before building something that will last, and updates it afterwards.

| Command | What it does |
| --- | --- |
| `/vcom:start` | Adds your past work to the map. Use it once, or again to catch up. |
| `/vcom:check` | Finds existing or related work and its owners, records a claim, and updates the map afterwards. Claude also runs it without being asked. |
| `/vcom:review` | Lists entries to confirm, and units that could be merged or retired. Run it every quarter. |

Claude asks before it adds anything to the map, and it never merges a change itself.

## For the map steward

**Protect the map.** On GitHub, require a pull request and a passing **Check every entry** check before anything reaches the main branch. To have owners approve changes, fill in `.github/CODEOWNERS` and turn on **Require review from Code Owners**.

**Keep up with many people joining.** Each person's first commit arrives as a pull request. To merge the ones that only add new entries automatically, add a repository variable named `VCOM_AUTO_MERGE` with the value `true`. Changes to existing entries, the plugin or the scripts still wait for a person. Run `/vcom:review` after a wave of people join, because two of them may have described the same thing.

**Install it for everyone.** An admin can do this so that nobody has to ask for it. Claude then offers to add each person's work the first time they open it.

- *Claude apps, Team or Enterprise plan:* an owner opens **Organization settings > Plugins & skills**, selects **Add**, then **Sync from GitHub**, and picks the map repository. **Default access** sets whether it is available, installed by default or required.
- *Claude Code managed settings:*

  ```json
  {
    "extraKnownMarketplaces": {
      "vcom": {
        "source": { "source": "github", "repo": "your-org/your-map" },
        "autoUpdate": true
      }
    },
    "enabledPlugins": { "vcom@vcom": true }
  }
  ```

**Where it works.** Reading past sessions needs Claude Code on the person's own computer. Cowork and Claude chat can use the map through a GitHub connection, and Claude chat does not show the reminders.

**When you change the plugin,** raise `version` in `plugins/vcom/.claude-plugin/plugin.json` so that people receive the update.

| Path | Contents |
| --- | --- |
| `systems/` `workflows/` `projects/` `datasets/` `teams/` | The map. One file per entry. |
| `PAPER.md` | The paper: the reasoning, the rollout plan and the data model. |
| `plugins/vcom/` | The plugin. Company settings are in `skills/check/references/company.md`. |
| `scripts/` | The checks. Run `node scripts/check-map.mjs .` to check every entry. |
| `.github/workflows/check-map.yml` | Runs the checks on every pull request, and looks for stale entries every Monday. |
| `vcom.json` | Days before an entry needs confirming (90) and before a claim counts as quiet (30). |

## License

The starter, the plugin and the paper are available under the [MIT License](LICENSE). It does not cover the entries a company adds to its own map.
