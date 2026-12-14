-- One inventory list: tools and pots can be marked broken, lost or thrown away (and
-- restored), stock movements can carry a note (e.g. what a quantity was used for), and
-- the old "Equipment" category is now "Tools". No rows are removed.
-- Keep exactly one statement per `;` at the end of a line: the Worker splits on that.

ALTER TABLE inventory ADD COLUMN retired_on TEXT;

ALTER TABLE inventory ADD COLUMN retired_reason TEXT CHECK (retired_reason IN ('Broken', 'Lost', 'Discarded'));

ALTER TABLE inventory ADD COLUMN retired_note TEXT;

ALTER TABLE stock_movements ADD COLUMN note TEXT;

UPDATE inventory SET category = 'Tools' WHERE category = 'Equipment';

UPDATE purchases SET category = 'Tools' WHERE category = 'Equipment';
