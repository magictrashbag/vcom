# Merging or retiring a unit

The map may be missing a dependency, so nothing is deleted until the unit has been switched off for a while without trouble.

1. **Claim it.** Add a `projects/` entry, `status: proposed`, that depends on the unit. Say whether it is a merger or a retirement.
2. **Find what depends on it.** Search every entry for the unit's `id` in `depends_on`, then repeat for each result to find indirect dependents. Also list units with this `id` in `feeds_into`, because their output will have nowhere to go. Give the person the full list with owners.
3. **Mark it `deprecated`.** Set `replaced_by` if something takes over.
4. **Move each dependent.** Its owner agrees and makes the move, then its entry is updated.
5. **Switch it off for a trial period** that covers at least one full cycle of its work, such as a month-end for a monthly process. The owner does this and decides how long it lasts.
6. **Mark it `archived`** with a one-sentence `retired_reason`. The automated check refuses this while any active unit still depends on it. Close the claim.

Keep the archived file. Delete an entry only if it was created by mistake.

Do not switch off, delete or cancel the real system or workflow yourself unless its owner has asked for that specific action.
