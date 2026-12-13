-- Plants can be marked dead (date + optional cause) instead of archived, and the garden
-- remembers its length units. Archived plants become dead plants dated the day they were
-- archived, so none are lost; they can be marked alive again in the app.
-- Keep exactly one statement per `;` at the end of a line: the Worker splits on that.

ALTER TABLE plants ADD COLUMN died_on TEXT;

ALTER TABLE plants ADD COLUMN death_note TEXT;

UPDATE plants SET died_on = substr(archived_at, 1, 10), death_note = 'Was archived before Vaatika had a Dead status' WHERE archived_at IS NOT NULL AND died_on IS NULL;

UPDATE plants SET archived_at = NULL WHERE archived_at IS NOT NULL;

ALTER TABLE gardens ADD COLUMN units TEXT NOT NULL DEFAULT 'metric' CHECK (units IN ('metric', 'imperial'));
