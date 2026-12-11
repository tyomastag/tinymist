-- Keep slot, cost, stat bonuses and tool tier in sync with field-catalog.js.
insert into tinymist.recipes (id, slot, cost, amount, strength, speed, defense, tier) values
  ('wep_flint', 'weapon', '{"stone":1,"wood":1}', 1, 1, 1, 0, 0),
  ('art_spark', 'artifact', '{"bloom":1,"herb":1}', 1, 0, 1, 0, 0),
  ('spade_root', 'tool', '{"bloom":1,"stone":1}', 1, 0, 0, 1, 1),
  ('wep_ember', 'weapon', '{"cinder":1,"iron":2,"coal":1}', 1, 4, 1, 0, 0),
  ('arm_briar', 'armor', '{"bloom":2,"herb":3,"wood":2}', 1, 0, 1, 3, 0),
  ('boot_fen', 'boots', '{"clay":2,"herb":2,"wood":1}', 1, 0, 2, 2, 0),
  ('pick_marrow', 'tool', '{"marrow":1,"bone":2,"wood":2}', 1, 0, 2, 0, 2),
  ('wep_ram', 'weapon', '{"marrow":2,"iron":3,"bone":2}', 1, 5, 0, 3, 0),
  ('arm_veil', 'armor', '{"wisp":1,"essence":2,"herb":3}', 1, 0, 4, 4, 0),
  ('boot_talon', 'boots', '{"cinder":1,"bone":2,"iron":3}', 1, 3, 4, 0, 0),
  ('art_mask', 'artifact', '{"obsidian":3,"coal":2,"iron":2}', 1, 4, 0, 2, 0),
  ('drill_wisp', 'tool', '{"wisp":2,"crystal":2,"coal":2}', 1, 0, 2, 2, 3),
  ('wep_eclipse', 'weapon', '{"heart":1,"wisp":2,"crystal":3}', 1, 7, 5, 0, 0),
  ('arm_bastion', 'armor', '{"heart":1,"marrow":2,"obsidian":2}', 1, 3, 0, 8, 0),
  ('boot_comet', 'boots', '{"heart":1,"cinder":2,"essence":3}', 1, 0, 7, 3, 0),
  ('art_echo', 'artifact', '{"heart":1,"bloom":3,"wisp":2,"crystal":2}', 1, 2, 2, 2, 0);
