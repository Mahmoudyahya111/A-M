-- Undo for sql/owner-clear-history.sql. Removes the two functions only; nothing they deleted comes
-- back, because nothing of them runs until a person presses the button.
drop function if exists public.owner_clear_history(text, text);
drop function if exists public.clear_history_backup();
