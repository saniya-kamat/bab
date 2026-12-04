-- some real rooms don't list a capacity. let it be empty (null) = "capacity unknown"
-- instead of skipping those rooms entirely.

-- drop the "must have a value" rule. the existing check (capacity > 0) still blocks 0/negatives,
-- and null passes a check constraint, so unknown is allowed
alter table rooms alter column capacity drop not null;

-- search_rooms doesn't need changes:
--   - with a min-capacity filter, `null >= n` isn't true, so unknown rooms get left out (we can't promise they fit)
--   - with no filter they show up, and `order by capacity` puts them last
