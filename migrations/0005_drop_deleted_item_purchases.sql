-- Deleting an item now removes its purchases from spending. Before this, a deleted item's
-- purchases stayed behind with no item and still counted in the totals; remove those.
-- A purchase has a quantity; spending entered on its own (labour, delivery) has none and is kept.
-- Keep exactly one statement per `;` at the end of a line: the Worker splits on that.

DELETE FROM purchases WHERE quantity IS NOT NULL AND (product_id IS NULL OR product_id NOT IN (SELECT id FROM inventory));
