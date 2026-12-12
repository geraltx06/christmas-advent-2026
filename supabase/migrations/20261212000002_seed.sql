-- The twelve days and the stamp catalog, mirroring src/lib/days.js and src/album/stamps.js.
-- Secret trigger words are NOT here (the repo is public): add them from the admin page.

insert into public.days (n, line, unlock_on, art_path, tone) values
  (1,  'A partridge in a pear tree', '2026-12-14', 'art/day-01.jpg', '#2b3f63'),
  (2,  'Two turtle doves',           '2026-12-15', null, '#7b2f2a'),
  (3,  'Three French hens',          '2026-12-16', null, '#2f4a3a'),
  (4,  'Four calling birds',         '2026-12-17', null, '#8a6a2c'),
  (5,  'Five gold rings',            '2026-12-18', null, '#4b3558'),
  (6,  'Six geese a-laying',         '2026-12-19', null, '#25514f'),
  (7,  'Seven swans a-swimming',     '2026-12-20', null, '#5a2f3f'),
  (8,  'Eight maids a-milking',      '2026-12-21', null, '#33415e'),
  (9,  'Nine ladies dancing',        '2026-12-22', null, '#6b4a24'),
  (10, 'Ten lords a-leaping',        '2026-12-23', null, '#2d4f45'),
  (11, 'Eleven pipers piping',       '2026-12-24', null, '#58304a'),
  (12, 'Twelve drummers drumming',   '2026-12-25', null, '#3b3f2a');

insert into public.stamps (id, family, name, riddle, day_n, sort, is_secret)
select 'day-' || n, 'day', line, 'Opens on ' || to_char(unlock_on, 'Mon FMDD') || '.', n, n, false
from public.days;

insert into public.stamps (id, family, name, riddle, sort, is_secret) values
  ('kind-1',   'kind',   'First postcard',       'Posted your very first card.',               13, false),
  ('kind-2',   'kind',   'Write back',           'Replied to a card you received.',            14, false),
  ('kind-3',   'kind',   'Pen pals',             'Sent cards to the same friend three times.', 15, false),
  ('kind-4',   'kind',   'Far away',             'Sent a card to another country.',            16, false),
  ('kind-5',   'kind',   'Grandma''s favourite', 'Sent a card with a long message.',           17, false),
  ('kind-6',   'kind',   'Twelve for twelve',    'Sent a card on all twelve days.',            18, false),
  ('word-1',   'word',   'Snow day',   'Somebody has to write the right words on a card.', 19, true),
  ('word-2',   'word',   'Mistletoe',  'Somebody has to write the right words on a card.', 20, true),
  ('word-3',   'word',   'Hot cocoa',  'Somebody has to write the right words on a card.', 21, true),
  ('word-4',   'word',   'North star', 'Somebody has to write the right words on a card.', 22, true),
  ('word-5',   'word',   'Jingle',     'Somebody has to write the right words on a card.', 23, true),
  ('word-6',   'word',   'Home',       'Somebody has to write the right words on a card.', 24, true),
  ('doodle-1', 'doodle', 'Snowman',       'Try drawing something next to your name.', 25, true),
  ('doodle-2', 'doodle', 'Little tree',   'Try drawing something next to your name.', 26, true),
  ('doodle-3', 'doodle', 'Shooting star', 'Try drawing something next to your name.', 27, true),
  ('doodle-4', 'doodle', 'Candy cane',    'Try drawing something next to your name.', 28, true),
  ('doodle-5', 'doodle', 'Candle',        'Try drawing something next to your name.', 29, true),
  ('doodle-6', 'doodle', 'Moon',          'Try drawing something next to your name.', 30, true),
  ('guest-1',  'guest',  'Snail mail club', 'Coming soon.', 31, false),
  ('guest-2',  'guest',  'Guest stamp', 'An empty sleeve for a future guest artist.', 32, false),
  ('guest-3',  'guest',  'Guest stamp', 'An empty sleeve for a future guest artist.', 33, false),
  ('guest-4',  'guest',  'Guest stamp', 'An empty sleeve for a future guest artist.', 34, false),
  ('guest-5',  'guest',  'Guest stamp', 'An empty sleeve for a future guest artist.', 35, false),
  ('guest-6',  'guest',  'Guest stamp', 'An empty sleeve for a future guest artist.', 36, false);

insert into private.counters (key) select 'serial:' || id from public.stamps;
insert into private.counters (key) values ('world:cards');
