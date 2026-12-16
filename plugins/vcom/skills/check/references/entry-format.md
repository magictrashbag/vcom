# Entry format

One entry is one `.yaml` file. Its folder gives its kind, and its `id` is its path without `.yaml`.

| Folder | Kind | What belongs there |
| --- | --- | --- |
| `systems/` | `system` | Software or services the company relies on |
| `workflows/` | `workflow` | Repeated processes, automated or not |
| `projects/` | `project` | Work with an end, including claims on existing units |
| `datasets/` | `dataset` | Data that more than one unit uses |
| `teams/` | `team` | Teams that own things |

```yaml
id: workflows/commission-engine
kind: workflow
title: Automated Seller Commission Engine
status: active            # proposed | active | deprecated | archived
owner:
  contact: finance-operations-lead
  team: teams/finance-ops
contributors:
  - teams/platform-automation
domain:
  - finance
depends_on:
  - systems/erp-ledger
feeds_into:
  - systems/purchase-orders
artifacts:
  repo: org/commission-engine
last_verified: 2026-12-12
summary: >
  Computes biweekly seller commissions from ERP delivery and payment
  records and emits purchase orders for accounting approval.
```

**Required:** `id`, `kind`, `title`, `status`, `owner`, `last_verified`, `summary`.

- `owner.team` must be an entry in `teams/`. A team's own entry names itself.
- `owner.contact` is a role where possible, so the entry stays correct when people change jobs.
- `depends_on` means this unit stops working correctly if the other one fails.
- `feeds_into` means this unit sends output to something that can run without it.
- Write each link once, on the unit it starts from. Do not add the reverse link to the other entry.
- `last_verified` is the date someone last confirmed the entry. On a claim, it is the date of the last activity.
- `summary` says what the unit does in words another team would search for.
- `replaced_by` and `retired_reason` are used only when retiring. See `retiring.md`.

The files use a small part of YAML. Put quotes around text that contains a colon, and indent with spaces.
