-- Notes can be up to 600 characters (was 220). The card sets longer ones a little smaller.
alter table public.cards drop constraint cards_message_check,
  add constraint cards_message_check check (char_length(message) between 1 and 600);
