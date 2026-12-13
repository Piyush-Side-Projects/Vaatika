-- Photos are stored in D1 itself (no R2): one compressed image per row, well under
-- D1's 2 MB row limit. plant_photos.object_path points at photo_files.path.

CREATE TABLE photo_files (
  path TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size INTEGER NOT NULL CHECK (size > 0 AND size <= 1500000),
  bytes BLOB NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX photo_files_garden ON photo_files (garden_id, created_at);
