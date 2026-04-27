export interface Profile {
  id: string;
  prenom: string;
  nom: string;
  ville: string;
  latitude: number | null;
  longitude: number | null;
  departement: string;
  created_at: string;
}

export interface Classe {
  id: string;
  user_id: string;
  annee: string;
  niveau: string;
  nom_ecole: string;
  departement: string;
  is_current: boolean;
  created_at: string;
}

export interface Livre {
  id: string;
  user_id: string;
  titre: string;
  auteur: string;
  niveau: string;
  etat: string;
  statut: string;
  photo_url: string;
  departement: string;
  matiere: string;
  type_livre: string;
  description: string;
  created_at: string;
  profiles?: Profile;
}

export interface Conversation {
  id: string;
  livre_id: string;
  demandeur_id: string;
  proprietaire_id: string;
  created_at: string;
  livres?: Livre;
  demandeur?: Profile;
  proprietaire?: Profile;
  messages?: Message[];
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  contenu: string;
  lu: boolean;
  created_at: string;
  profiles?: Profile;
}
