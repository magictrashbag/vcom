# VCOM starter

A company's operating map, and the Claude plugin that keeps it current. One private Git repository holds both.

## Start

Open Claude Code, in the terminal or the desktop app's Code tab, and say:

> **Install VCOM from https://github.com/your-org/your-map and add my work to the map.**

Claude installs the plugin, reads the titles and opening requests of your past sessions on this computer, and shows you the entries it would add. You answer one message. Claude then makes your first commit.

- **First person in the company?** Use this starter folder's address or location instead. Claude creates the company's private map and gives you the sentence to send to everyone else.
- **You need** Git and access to the repository. Signing in once with `gh auth login` covers both reading and adding.

## Instructions for Claude

Follow these when someone asks you to install VCOM from this repository or folder.

1. Get a copy. For a repository address, clone it to `~/.vcom/map`, or run `git pull --ff-only` if that copy exists. For a local folder, use it where it is. Then look at `plugins/vcom/skills/check/references/company.md`. If it says the map repository is `NOT SET`, this is the starter and the company has no map yet, so move a copy you just cloned to `~/.vcom/starter`. The new map will need `~/.vcom/map`.
2. Install the plugin, unless this is the starter. The start skill installs it after creating the map. To install: `claude plugin marketplace add <address or folder>`, then `claude plugin install vcom@vcom`. If the `claude` command is missing, continue without it and tell the person at the end that the plugin still needs to be added.
3. The plugin does not load until the session is reloaded, so do not wait for it. Read `plugins/vcom/skills/start/SKILL.md` in the copy and follow it now.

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
| `plugins/vcom/` | The plugin. Company settings are in `skills/check/references/company.md`. |
| `scripts/` | The checks. Run `node scripts/check-map.mjs .` to check every entry. |
| `.github/workflows/check-map.yml` | Runs the checks on every pull request, and looks for stale entries every Monday. |
| `vcom.json` | Days before an entry needs confirming (90) and before a claim counts as quiet (30). |
