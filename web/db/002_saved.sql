-- A decision someone saved. The reviews are kept with it, because the calls are made from them each time it opens.
create table saved (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  title text not null check (length(title) between 1 and 80),
  line real not null check (line > 0 and line < 1),
  reviews jsonb not null check (pg_column_size(reviews) < 1500000),
  -- What the list shows, so it opens without reading every review.
  headline text not null,
  calls jsonb not null,
  how_many integer not null check (how_many between 1 and 500),
  stars real,
  -- Set while the decision has a public link.
  link text unique check (link is null or length(link) = 22),
  created_at timestamptz not null default now()
);

create index saved_by_user on saved (user_id, created_at desc);
