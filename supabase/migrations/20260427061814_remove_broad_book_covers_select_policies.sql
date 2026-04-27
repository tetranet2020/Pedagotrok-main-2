/*
  # Remove broad SELECT policies on book-covers bucket

  1. Security changes
    - Drop "Anyone can view book covers" (anon SELECT on entire bucket)
    - Drop "Book covers are publicly viewable" (authenticated SELECT on entire bucket)
  
  2. Important notes
    - Public buckets serve objects via public URL without any SELECT policy
    - These broad SELECT policies allowed clients to LIST all files in the bucket,
      exposing more data than intended (file paths, metadata, etc.)
    - Public URL access to individual objects continues to work without these policies
    - Upload, update, and delete policies remain unchanged
*/

DROP POLICY IF EXISTS "Anyone can view book covers" ON storage.objects;
DROP POLICY IF EXISTS "Book covers are publicly viewable" ON storage.objects;
