# Do not apply anything from this folder for order statuses

`sql/orders-status-codes.sql` was written here on 25 Dec from a repo copy of `set_order_status`
instead of the live body, and it was wrong: the repo copy predated the two-factor gate and the
per-tab access check, so applying it would have removed two-factor from status changes and taken
them away from every non-owner granted edit on Orders. It was never applied and it is deleted.

The mapping and the check constraint were written again by the schema agent from
`pg_get_functiondef` - the live body plus the mapping block - and applied from there. The live
function is the only source of truth for it.

Rule: to change a database function, capture its live body with `pg_get_functiondef` first and edit
that. A repo copy can be behind the database, and a guard you have never seen is a guard you delete.
