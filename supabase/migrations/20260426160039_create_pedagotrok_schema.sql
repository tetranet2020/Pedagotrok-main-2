/*
  # PédagoTrok - Complete Database Schema

  1. New Tables
    - `profiles`
      - `id` (uuid, primary key, references auth.users)
      - `prenom` (text, first name)
      - `nom` (text, last name)
      - `ville` (text, city)
      - `latitude` (float, geographic coordinate)
      - `longitude` (float, geographic coordinate)
      - `departement` (text, department/region)
      - `created_at` (timestamp)
    - `classes`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `annee` (text, school year)
      - `niveau` (text, grade level)
      - `nom_ecole` (text, school name)
      - `departement` (text, department)
      - `is_current` (boolean, whether this is the active class)
      - `created_at` (timestamp)
    - `livres`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `titre` (text, book title)
      - `auteur` (text, author)
      - `niveau` (text, grade level)
      - `etat` (text, condition: excellent/bon/moyen)
      - `statut` (text, status: disponible/echange)
      - `photo_url` (text, cover image URL)
      - `departement` (text, department)
      - `matiere` (text, subject)
      - `type_livre` (text, book type)
      - `description` (text, optional description)
      - `created_at` (timestamp)
    - `conversations`
      - `id` (uuid, primary key)
      - `livre_id` (uuid, references livres)
      - `demandeur_id` (uuid, references profiles - person requesting)
      - `proprietaire_id` (uuid, references profiles - book owner)
      - `created_at` (timestamp)
    - `messages`
      - `id` (uuid, primary key)
      - `conversation_id` (uuid, references conversations)
      - `sender_id` (uuid, references profiles)
      - `contenu` (text, message content)
      - `lu` (boolean, read status)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Profiles: users can read all, update own
    - Classes: users can read own, insert/update own, delete own
    - Livres: users can read all, insert/update/delete own
    - Conversations: users can read conversations they belong to, insert into conversations they belong to
    - Messages: users can read messages in their conversations, insert messages in their conversations, update read status of messages in their conversations

  3. Storage
    - Create `book-covers` bucket for book cover images
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  prenom text DEFAULT '',
  nom text DEFAULT '',
  ville text DEFAULT '',
  latitude double precision,
  longitude double precision,
  departement text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Classes table
CREATE TABLE IF NOT EXISTS classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  annee text DEFAULT '',
  niveau text DEFAULT '',
  nom_ecole text DEFAULT '',
  departement text DEFAULT '',
  is_current boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE classes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own classes"
  ON classes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own classes"
  ON classes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own classes"
  ON classes FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own classes"
  ON classes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Livres table
CREATE TABLE IF NOT EXISTS livres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  titre text DEFAULT '',
  auteur text DEFAULT '',
  niveau text DEFAULT '',
  etat text DEFAULT 'bon',
  statut text DEFAULT 'disponible',
  photo_url text DEFAULT '',
  departement text DEFAULT '',
  matiere text DEFAULT '',
  type_livre text DEFAULT '',
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE livres ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view available books"
  ON livres FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own books"
  ON livres FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own books"
  ON livres FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own books"
  ON livres FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  livre_id uuid NOT NULL REFERENCES livres(id) ON DELETE CASCADE,
  demandeur_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  proprietaire_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their conversations"
  ON conversations FOR SELECT
  TO authenticated
  USING (auth.uid() = demandeur_id OR auth.uid() = proprietaire_id);

CREATE POLICY "Users can create conversations"
  ON conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = demandeur_id OR auth.uid() = proprietaire_id);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contenu text DEFAULT '',
  lu boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view messages in their conversations"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND (conversations.demandeur_id = auth.uid() OR conversations.proprietaire_id = auth.uid())
    )
  );

CREATE POLICY "Users can insert messages in their conversations"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND (conversations.demandeur_id = auth.uid() OR conversations.proprietaire_id = auth.uid())
    )
  );

CREATE POLICY "Users can update read status in their conversations"
  ON messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND (conversations.demandeur_id = auth.uid() OR conversations.proprietaire_id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND (conversations.demandeur_id = auth.uid() OR conversations.proprietaire_id = auth.uid())
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_livres_user_id ON livres(user_id);
CREATE INDEX IF NOT EXISTS idx_livres_statut ON livres(statut);
CREATE INDEX IF NOT EXISTS idx_livres_niveau ON livres(niveau);
CREATE INDEX IF NOT EXISTS idx_livres_matiere ON livres(matiere);
CREATE INDEX IF NOT EXISTS idx_livres_type_livre ON livres(type_livre);
CREATE INDEX IF NOT EXISTS idx_classes_user_id ON classes(user_id);
CREATE INDEX IF NOT EXISTS idx_classes_is_current ON classes(user_id, is_current);
CREATE INDEX IF NOT EXISTS idx_conversations_demandeur ON conversations(demandeur_id);
CREATE INDEX IF NOT EXISTS idx_conversations_proprietaire ON conversations(proprietaire_id);
CREATE INDEX IF NOT EXISTS idx_conversations_livre ON conversations(livre_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_lu ON messages(conversation_id, lu);

-- Insert storage bucket for book covers
INSERT INTO storage.buckets (id, name, public)
VALUES ('book-covers', 'book-covers', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy: anyone can view book covers
CREATE POLICY "Book covers are publicly viewable"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'book-covers');

CREATE POLICY "Anyone can view book covers"
  ON storage.objects FOR SELECT
  TO anon
  USING (bucket_id = 'book-covers');

-- Storage policy: authenticated users can upload book covers
CREATE POLICY "Authenticated users can upload book covers"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'book-covers');

-- Storage policy: users can update their own book covers
CREATE POLICY "Users can update own book covers"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'book-covers' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Storage policy: users can delete their own book covers
CREATE POLICY "Users can delete own book covers"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'book-covers' AND (storage.foldername(name))[1] = auth.uid()::text);
