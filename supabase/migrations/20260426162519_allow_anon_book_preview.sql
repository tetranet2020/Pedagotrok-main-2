/*
  # Allow anonymous access to available books and profiles

  1. Security changes
    - Add SELECT policy for anon users on `livres` table (only available books)
    - Add SELECT policy for anon users on `profiles` table (for preview display)
  
  This allows the login page to show a preview of available books
  without requiring authentication.
*/

CREATE POLICY "Anonymous users can view available books"
  ON livres FOR SELECT
  TO anon
  USING (statut = 'disponible');

CREATE POLICY "Anonymous users can view profiles"
  ON profiles FOR SELECT
  TO anon
  USING (true);
