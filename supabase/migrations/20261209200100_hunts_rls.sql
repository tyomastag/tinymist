-- Hunts are accessed through the existing owner-run world RPC, not directly.
alter table tinymist.hunts enable row level security;
