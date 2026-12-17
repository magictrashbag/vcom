# VCOM: Version Controlled Operating Map

By Eduardo, December 16, 2026. To install VCOM, see the [README](README.md).

## Abstract

Most companies have no reliable, current record of what they run, who owns it and what depends on it. Wikis decay, org charts show reporting lines instead of work, and project trackers split by team. AI assistants make the gap more expensive: one person can now build a script, workflow or internal tool in an afternoon, often without learning that another team already has one.

This paper sets out a way to close that gap, called VCOM (Version Controlled Operating Map). It is written for any company that wants to apply the approach, whatever its size, industry or tools. It covers:

- the principles, which hold whatever software a company uses
- a reference design with three parts: a version-controlled map, an agent skill that checks it before work begins, and a website for browsing it
- how to adapt the design, roll it out in phases and tell whether it is working

VCOM is a design proposal and has not yet been tested in a company. Each company should start with a small pilot, and the paper says what result would show that the approach does not work.

## The organizational drift problem

Companies document poorly because documentation sits outside the work itself. Someone finishes a workflow, ships a tool or launches an initiative, and updating a wiki page goes to the bottom of a crowded queue. Six months later another team solves the same problem from scratch, because nothing told them a solution existed or who owned it.

Four conditions keep this going:

- **Wikis decay.** No one is required to keep a page correct, and nothing checks it against reality. After readers find a few wrong pages, they stop trusting the rest.
- **Org charts hide working relationships.** They show who manages whom. They do not show which teams share a database, a customer segment, a vendor or an internal tool.
- **AI speeds up duplication.** When a custom automation takes an afternoon to build, parallel versions appear faster than anyone can notice them.
- **Context stays private.** Decisions made in direct messages, email and individual agent sessions never reach shared memory.

The third condition is the new one. Building used to be slow enough that people often heard about overlapping work before it was finished. That informal check weakens as build time falls, so the check has to happen before the work starts.

## Seven principles

The approach rests on seven principles. A company can use different tools from the ones in this paper and still follow all of them.

1. **Check before building.** Look for existing work at the moment someone is about to start, and make the check automatic so that it does not depend on memory.
2. **Record work when it starts.** A map that shows only finished work cannot stop two people from building the same thing at the same time.
3. **Update the map as part of finishing.** Work is done when the map reflects it. The update should be drafted for people, so that all they have to do is confirm it.
4. **Give every entry an owner.** An entry that no one answers for will go stale, and no one will know whom to ask.
5. **Keep one map that people and software can both read.** A separate version for each audience will drift apart.
6. **Record only what lasts.** A small map that people trust is more useful than a complete one that nobody maintains.
7. **Remove as carefully as you add.** Use the map to find what can be merged or stopped, and check what depends on it before switching it off.

## The three pillars of VCOM

VCOM turns these principles into a working system. It treats a company's operations the way software teams treat source code: structured, reviewable, comparable over time and readable by machines. Each pillar covers a weakness the other two would have alone.

1. **The operating repository.** A repository in Git, the version-control system software teams use, holds one small text file, called a manifest, for each system, workflow, project, dataset and team. Every change is a commit with an author, a time, a reason and a review trail. Alone, it would go stale like any other documentation.
2. **The pre-work agent skill.** Each employee's AI assistant carries a skill that searches the repository before a piece of work starts. It reports existing solutions, their owners and anything nearby, then drafts the map update when the work is done. This is what keeps the repository current.
3. **The visual platform.** A website draws the approved version of the map as a graph. People use it to browse dependencies, see who owns what, trace what a change would affect and review pending updates. It makes the map useful to people who will never use Git.

**Core thesis.** When checking and updating the map is an automatic step before and after AI-assisted work, documentation stops being a separate chore and becomes the way teams coordinate.

## System architecture

The three pillars form a loop around one repository. The skill reads it before work, records a claim when work begins, and proposes an update when work ends.

**Every piece of work reads the map first and updates it last**

```mermaid
flowchart LR
    request["<b>Request</b><br/>An employee asks an<br/>agent for something"]
    check["<b>Pre-work check</b><br/>The skill searches<br/>the map first"]
    decision["<b>Decision</b><br/>Reuse, align with an<br/>owner, or build new"]
    work["<b>Work</b><br/>Done with owners and<br/>context in hand"]
    update["<b>Map update</b><br/>The skill drafts a<br/>change for review"]
    review["<b>Review</b><br/>Checks run; owners<br/>approve key changes"]
    repo[("<b>Repository</b><br/>The graph, stored as<br/>manifests in Git")]
    platform["<b>Visual platform</b><br/>People browse the<br/>same graph"]

    request --> check --> decision --> work --> update --> review --> repo --> platform
    check -->|query| repo
    repo -->|matches| check
    decision -->|claim the work| repo
```

**One source of truth.** The visual platform stores no operational data of its own. It draws the approved version in the repository, so people and agents work from the same map, apart from the short delay while the platform syncs.

**Claims make unfinished work visible.** If the map changed only when work was finished, two people who started the same project in the same week would never see each other. The skill therefore adds a manifest with the status `proposed` as soon as someone commits to building. It then checks the map once more, in case a similar claim landed moments earlier.

**Governance uses existing Git controls.** On GitHub, for example, a CODEOWNERS file [requests a review from the listed owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) when a proposed change touches files they own. Making their approval mandatory is a separate branch setting, which VCOM should turn on for core systems.

## The pre-work agent skill

The skill is the part of VCOM that changes behavior. Employees do not have to remember to search a wiki, because their assistant searches the map as its first step.

### When it runs

The skill runs when the result will outlive the task: a new project, tool, automation, shared document or recurring workflow. It also runs before someone merges or retires something already on the map. It stays out of one-off errands, such as reformatting a file or answering a question. When the assistant is unsure, it asks itself one question: would someone else need to know this exists?

### What it does

The skill works in five steps:

1. Search the map for similar capabilities, shared systems and their owners.
2. Report what it found and why each match is relevant.
3. Wait for the employee to choose a path.
4. If they decide to build, record a claim so that others can see the work has started.
5. Draft the map update when the work is done.

Appendix A holds the full contract, and Appendix B describes the format of the map's entries.

### The three outcomes

|  | Duplicate | Adjacent | Net-new |
| --- | --- | --- | --- |
| Example request | Script to reconcile monthly vendor invoices | Dashboard of late vendor payments | Intake process for warranty claims |
| What the map shows | `workflows/invoice-reconciler`, active, does this job | No dashboard, but the reconciler already reads the same ledger data | No matching capability and no shared systems |
| Who to involve | The finance operations lead | The finance operations lead, as owner of the shared source | No one yet; the requester becomes the owner |
| Recommended path | Reuse or extend the existing workflow | Build it on the reconciler's output and tell the owner | Build it |
| What the skill does | Pauses, links the workflow, offers to draft a change request | Opens a claim linked to the reconciler, drafts a note to the owner | Opens a claim, then registers the new workflow when it ships |

The skill advises and the user decides. Someone may have a good reason to build a second version, and in that case the claim records the reason.

### Where matching can go wrong

Two teams can describe the same capability in different words, so keyword search alone will miss duplicates. The skill should use search to build a shortlist, then have the assistant read those manifests and judge the overlap. It shows why each match was chosen, so a user can dismiss a bad one quickly.

A skill is also an instruction, and an assistant can fail to follow it. Where an assistant supports hooks that run automatically, the check should be attached to one. As a backstop, a scheduled job can list new repositories and automations that have no entry in the map.

## Simplifying and retiring

A map of everything a company runs also shows what it could stop running. Without a way to remove things, the map and the operations behind it only grow.

### Finding what to simplify

A regular review, for example every quarter, can have an assistant search the map for four signs:

- **Overlap.** Two active units do the same job for different teams.
- **No visible use.** Nothing depends on the unit, and it feeds into nothing.
- **No owner.** No one confirms the entry when asked.
- **Needless steps.** A chain of workflows passes the same information along without changing it.

Each sign is a question for the owner and does not settle the matter. A report may have no dependents on the map and still be read every week. Some overlap is also deliberate, such as a backup system or a separation that regulation requires, and the entry should say so.

### Retiring something safely

1. Open a claim for the retirement or merger, so that no one starts building on the unit in the meantime.
2. List everything that depends on it, directly or through other units, and contact those owners.
3. Mark it `deprecated` and name its replacement, if there is one. The pre-work check then points new work to the replacement.
4. Move each dependent unit over and update its entry.
5. Switch the unit off for a trial period before deleting anything, in case the map missed a dependency.
6. Mark it `archived`, with the reason.

### What happens to the entry

Archived entries leave the everyday view of the map but stay in the repository. The skill can still bring one up when someone proposes the same idea again, along with the reason it was stopped. Delete an entry outright only if it was created by mistake.

## How VCOM differs from existing tools

The closest existing tools are service catalogs, and Backstage is the best-known open-source example. Its catalog already [tracks ownership and metadata through YAML files kept in source control](https://backstage.io/docs/features/software-catalog/). Those files [name an owner and can list dependencies](https://backstage.io/docs/features/software-catalog/descriptor-format), and AI assistants [can query the catalog](https://backstage.io/docs/ai/). VCOM does not claim the idea of a versioned catalog as new.

VCOM adds three things to it:

- **Timing.** The catalog is checked automatically before work begins, whether or not anyone thinks to look.
- **Claims.** Work that has only just started is already on the map.
- **Scope.** Finance, sales and operations workflows are recorded alongside software.

|  | Wikis and docs | Project trackers | Service catalogs | VCOM |
| --- | --- | --- | --- | --- |
| Main content | Free-form pages | Tickets and sprints | Software and its owners | Systems, workflows, projects, datasets and teams |
| How it stays current | Someone remembers to edit | Tickets close as work ends | Owning teams edit files in Git | The skill drafts an update when work ends |
| How duplicates are found | Manual search | Manual search, often per team | Search or an agent query | Automatic check before work starts |
| Dependencies | Links between pages | Links between tickets | Declared relationships | Declared relationships |
| Work in progress | Rarely shown | Shown per team | Not the focus | Shown as claims |

VCOM does not replace trackers or technical specifications. It is an index above them that says what exists, who owns it and where the details live.

Older attempts at a company-wide inventory also offer a warning. Atlassian's review of configuration management databases [blames many failures](https://www.atlassian.com/blog/it-teams/how-to-avoid-cmdb-failure) on loading too much data, working without a defined scope and insisting on perfection. VCOM's small manifests and narrow trigger are meant to avoid the same outcome.

## Expected benefits and how to measure them

VCOM should become more useful with use, because each completed piece of work leaves the map slightly more accurate for the next check. That is a prediction, so each expected benefit below is paired with a measure and a sign that it is not happening.

| Expected benefit | What to measure | Sign it is not working |
| --- | --- | --- |
| Less duplicate work | Share of checks where a match changed the user's plan | Users dismiss most matches |
| Faster routing to owners | Time from request to first contact with the right owner | People still ask around in chat |
| Faster onboarding | Whether a new hire can find the owner and dependencies of core systems using only the map | New hires are told to ignore it |
| Safer changes | Share of disrupted units that the map had listed as dependent on the thing that changed | Outages reveal undeclared dependencies |
| Simpler operations | Units merged or retired, and how many had to be switched back on | The map only ever grows |
| Documentation that stays correct | Accuracy of a random sample of manifests, checked with their owners | `last_verified` dates are recent but the sample is wrong |
| Low overhead | Minutes added per check, and how long map updates wait for review | Users turn the skill off |

Two of these matter most. The share of checks that changed a plan shows whether the map is useful, and the sampled accuracy shows whether it can be trusted. A pilot should record a baseline for both before the skill is switched on: how often teams discover overlapping work today, and how accurate the current documentation is.

## Guardrails and failure modes

People will use the map only if they trust it and it does not slow them down. Seven failure modes need a safeguard before the skill reaches the whole company.

| Failure mode | Safeguard |
| --- | --- |
| **Review fatigue.** Map updates pile up waiting for approval. | Merge claims and routine edits by a unit's own team automatically once checks pass. Require a person for new core systems and for dependencies that cross teams. |
| **Too much detail.** The map fills with trivial entries. | Record only lasting capabilities, active projects and shared workflows. One-off tasks stay out. |
| **Confidential work.** A manifest reveals a sensitive project. | Keep restricted manifests in a separate repository, because Git hosts generally grant read access to a whole repository. The owner decides whether the main map shows a placeholder with a contact. |
| **Unnoticed staleness.** A unit loses its owner or stops being true. | Run a scheduled check for missing owners and old `last_verified` dates, and ask the owner to confirm or archive. |
| **Abandoned claims.** Someone claims work and never does it. | Expire a claim that has had no activity for a set period, such as 30 days, after notifying the person who opened it. |
| **False reassurance.** "No match" is read as proof that nothing exists. | Have the skill say what it searched and how much of that domain is mapped. |
| **Hostile manifest text.** Someone hides instructions for agents inside a manifest. | Treat manifest content as information and never as commands. Restrict who can edit, and keep the skill's own permissions small. |

Restricted repositories carry a cost: the skill cannot warn a user about work that user is not allowed to see. Placeholders reduce that gap, but some duplication around confidential projects has to be accepted.

## Adapting VCOM to your company

The principles stay the same everywhere, while the tools and the amount of process should fit the company. Several of these situations may apply at once.

| Your situation | What to adjust |
| --- | --- |
| **A small company with a few teams** | Start with the repository and the skill. One person can look after the map, and the website can wait until the files become hard to browse. |
| **A large company with many teams** | Begin with one area whose teams share systems. Agree on names and folder rules before a second area joins, and give each area its own steward. |
| **No one uses Git** | Use any shared store that keeps a history of changes, supports review and can be read and written by your assistants. The automated checks will need to be rebuilt there. |
| **You already run a service catalog** | Build on it. Add the check before work, the claims and the non-software workflows, and do not start a second map. |
| **Regulated or confidential work** | Decide what stays off the shared map before adding anything. Require a person to approve changes in the regulated areas. |
| **Teams use different AI assistants** | Keep one written contract, shown in Appendix A, and install it in each assistant. Test that each one follows it. |
| **Little of the work involves AI** | Attach the check to a step people already take, such as a project request or a budget approval, and have someone update the map when the project closes. |

## Phased adoption roadmap

A company does not need to map everything before it starts. The map grows from work people are already doing, and each phase has a condition to meet before the next one begins.

Settle five things first:

- Who sponsors the pilot and settles disputes over ownership
- Which teams take part
- How much staff time and budget it can use, and for how long
- What targets the two main measures must reach: the share of checks that change a plan, and the sampled accuracy of the map
- Which work is confidential and stays off the shared map

Then work through the phases in order:

1. **Seed the repository.** Write 15 to 30 manifests covering the main systems, active projects and team owners, and add automated checks for missing owners and broken references. *Move on when every manifest has been confirmed by its owner.*
2. **Pilot the skill.** Install it for a small group whose work overlaps, such as engineering and operations, including claims and drafted updates for that group's own work. *Move on when matches are changing plans at the rate agreed before the pilot, and the sampled accuracy has held.*
3. **Launch the visual platform.** Connect the website to the repository so that managers and non-technical teams can explore the graph and pending changes. *Move on when people outside the pilot group use it to find owners without being asked to.*
4. **Extend the loop to the whole company.** Roll the skill out to every team, notify affected owners of cross-team changes, confirm that every safeguard above is running, and start the regular review for things to merge or retire. *Keep reviewing the same measures, because the map is never finished.*

The pilot includes drafted updates from the start because a map that is read but never updated begins to drift at once, and the pilot would then be testing the wrong thing.

**Where the cost falls.** The pilot's main cost is staff time: writing and confirming the first entries, setting up the skill and the checks, and reviewing map updates. The website is not needed until phase 3, so that spending waits until the pilot has produced results. The amount depends on how many teams take part and how much they have already documented.

## Deploying VCOM with Claude

With Claude, joining the map takes one sentence. The repository that holds this paper is also the starter kit. A copy of it becomes the company's private map, and it delivers the skill as a Claude plugin. An employee opens Claude Code and says:

> Install VCOM from [the repository's address] and add my work to the map.

Claude then does the rest in the same session:

1. It installs the plugin and gets a copy of the map.
2. It reads the titles and opening requests of the person's past sessions on their own computer, and works out what they have built or run that will last.
3. It compares that with the map, so that work already recorded is not added twice and overlaps with other teams come to light.
4. It shows the proposed entries in one message, asks for anything it could not work out, such as the person's team, and waits for a yes.
5. It makes the person's first commit to the map.

The sentence is the same for everyone. Claude first looks for a map the company already has. If there is none, it creates the private repository, and that person's work becomes its first commit. Much of phase 1 in the roadmap then comes from work people have already done.

### Protecting what is in the sessions

Past sessions hold more than work, so reading them needs firm limits. The reader runs on the person's computer, removes text that looks like a credential, and leaves out Claude's replies and the contents of files. Personal projects and sensitive topics, such as pay, health and legal matters, are left out. Only entries the person has approved reach the map, and no entry quotes a session.

### Rolling it out in an organization

These steps carry out the roadmap with the starter kit. The website in phase 3 is separate work.

1. **Choose a map steward (before phase 1).** This person looks after the map and merges changes to it. Someone in operations is often a good fit.
2. **Create the map (phase 1).** The steward installs VCOM from the starter kit and places the new private repository in the company's own GitHub organization. The steward's work becomes the first entries, and the steward then adds the main systems and teams that are still missing.
3. **Pilot with a small group (phase 2).** Give the group access to the repository and send them the install sentence, which Claude writes out for the steward. Each person approves their own entries, and these reach the steward as a pull request.
4. **Extend it to everyone (phase 4).** An administrator installs the plugin for the whole company, through [Claude's organization settings](https://claude.com/docs/plugins/admin.md) or [managed settings for Claude Code](https://code.claude.com/docs/en/plugins/org.md). Claude then offers to add each person's work the first time they open it.

When many people join at once, the repository can merge contributions that only add new entries once the automated checks pass. Changes to existing entries still wait for a person. A review afterwards catches two people who described the same thing in different words. Company-wide installation and automatic merging have not yet been tested in a live organization, so try both during the pilot.

Three practical matters need an answer before the pilot starts:

- **Access.** Everyone who adds work needs Git and a GitHub account that can open the map. For teams that do not write software, this is likely to be the biggest hurdle, so plan help with the first sign-in.
- **GitHub plan.** Requiring reviews and passing checks on a private repository [needs a paid GitHub plan](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
- **Notice to staff.** Tell people that Claude will read the titles and opening requests of their past sessions, that nothing is shared until they approve it, and that everyone with access to the map can read every entry.

### Everyday use

After that, people work as usual. Claude runs the check when a request calls for it, and anyone can start it directly.

| Command | What it does |
| --- | --- |
| `/vcom:start` | Adds a person's past work to the map, and creates the map if there is none |
| `/vcom:check` | Finds existing or related work, records a claim, and drafts the map update afterwards |
| `/vcom:review` | Lists entries to confirm, and units that could be merged or retired |

Claude shows every map change and asks before proposing it. It never approves its own changes.

Four situations show what this changes for the people involved:

| Situation | What happens |
| --- | --- |
| Someone asks Claude to build a report that finance already has | Claude finds the existing report and names its owner |
| Two teams are about to start the same project | The second team sees the first team's claim before it begins |
| A system is due to be replaced | The map shows which recorded workflows depend on it |
| Someone changes role or leaves | Their recorded work stays on the map, with its team and its links |

**Limits.** Each person needs Git and access to the repository. Past sessions can be read only from Claude Code on the person's own computer, which [keeps them for 30 days by default](https://code.claude.com/docs/en/claude-directory.md), so older work has to be added by hand. The kit has no website for browsing the map, which belongs to phase 3. It flags claims that have gone quiet but does not close them, and it does not search for automations missing from the map.

## Open questions

A pilot should help answer four questions that this design leaves open:

- **Coverage.** How much useful work happens without an AI assistant, and how does it reach the map?
- **Scale.** Does matching stay accurate when the map holds thousands of units instead of dozens?
- **Stewardship.** Who settles disputes over ownership, naming and what counts as a duplicate?
- **Incentives.** Will teams reuse another team's tool when building their own takes an afternoon?

## Conclusion

AI assistants have made it cheap to build things and have left it just as hard to know what already exists. VCOM puts that knowledge where the work now happens: the assistant checks a shared map before it starts and updates the map when it finishes.

The parts are ordinary. Git, text files and review rules are well understood, and service catalogs already apply the same model to software. What is untested is whether an automatic check, made at the moment someone is about to build, changes what they decide to do.

Each company can answer that for itself with a small pilot. Start with phases 1 and 2, and commit to nothing further until the results are in. If checks rarely tell people something they did not know, or the map loses accuracy even though updates are drafted for them, the approach does not suit the company and should end with the pilot. If plans do change and accuracy holds, the website and a wider rollout are worth the investment.

## Appendix A: Skill contract

The skill follows this short contract, so it can run in any assistant that can read files and open pull requests.

```yaml
skill: vcom-prework-check
trigger: before creating, merging or retiring a project, tool, automation, shared document or recurring workflow
inputs:
  - user_intent
  - target_domain    # optional
before_work:
  - Pull the latest default branch of the VCOM repository.
  - Search manifests by capability, domain and connected systems.
  - Classify the request as duplicate, adjacent or net-new.
  - Report the matches, their owners and status, and why each one matched.
  - For a merger or retirement, list everything that depends on the unit.
  - Wait for the user to choose a path.
  - If they will build, extend, merge or retire something, open a claim and check again.
after_work:
  - Open a pull request that updates the affected manifests and edges.
  - Close the claim.
```

## Appendix B: Data model and repository contract

A person or an agent should be able to read and edit a manifest in under a minute. Each unit is one text file in a folder named for its kind: `systems/`, `workflows/`, `projects/`, `datasets/` or `teams/`. The `id` matches the file path, so every reference can be checked automatically.

```yaml
id: workflows/commission-engine
kind: workflow            # system | workflow | project | dataset | team
title: Automated Seller Commission Engine
status: active            # proposed | active | deprecated | archived
owner:
  contact: finance-operations-lead
  team: teams/finance-ops
contributors:
  - sales-operations-analyst
  - teams/platform-automation
domain:
  - finance
  - sales-operations
depends_on:
  - systems/erp-ledger
  - datasets/exchange-rates
feeds_into:
  - systems/purchase-orders
artifacts:
  repo: org/commission-engine
  runbook: docs/commission-engine.md
last_verified: 2026-12-12
summary: >
  Computes biweekly seller commissions from ERP delivery and payment
  records and emits purchase orders for accounting approval.
```

Three relationships connect the units, and the platform draws the graph from them without any manual diagramming:

- **`owner`** names the team accountable for the unit and a contact. Use a role for the contact where possible, so the entry stays correct when people change jobs.
- **`depends_on`** means this unit stops working correctly if the target fails.
- **`feeds_into`** means this unit sends output to a target that can run without it.

Each relationship is written once, on the unit that declares it. The platform works out the reverse, such as everything that depends on the ERP ledger.

A claim uses the same format with the status `proposed`. For something new, the claim is the future manifest with its details still thin. For a change to something that exists, it is a `projects/` manifest that depends on the existing unit.

Two more fields appear only when a unit is being retired. `replaced_by` points to the unit that takes over, if there is one, and `retired_reason` says in a sentence why it was stopped.

Automated checks run on every pull request. They reject a manifest with a missing owner, an unknown status, an `id` that does not match its path, or a reference to a unit that does not exist. They also stop a unit from being archived while any other active unit still depends on it.
