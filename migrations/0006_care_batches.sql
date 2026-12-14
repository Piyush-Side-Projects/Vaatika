-- One Log care (several plants and/or a mix of products) is now one journal entry: its
-- records share a batch id, so the whole log can be edited or deleted together.
-- Keep exactly one statement per `;` at the end of a line: the Worker splits on that.

ALTER TABLE care_activities ADD COLUMN batch_id TEXT;
