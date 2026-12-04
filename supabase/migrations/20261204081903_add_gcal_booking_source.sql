-- lets imported google calendar bookings be tagged as source = 'gcal'
-- (existing values are 'kass' = made in our app, 'r25' = imported from 25Live)

-- own file on purpose: postgres won't let you *use* a new enum value in the
-- same transaction that adds it, and each migration file runs as one transaction.
-- splitting it out means a later migration/seed can safely use 'gcal'
alter type booking_source add value if not exists 'gcal';