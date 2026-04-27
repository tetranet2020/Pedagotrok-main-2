import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Classe, Livre, Profile } from '@/types/supabase';
import { NIVEAUX, NIVEAU_LABELS, MATIERE_LABELS, TYPE_LABELS, ETAT_LABELS } from '@/constants/filters';
import { LogOut, BookOpen, MapPin } from 'lucide-react-native';
import { router } from 'expo-router';

type LivreWithProfile = Livre & { profiles?: Profile };

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'books' | 'classe'>('profile');
  const [myBooks, setMyBooks] = useState<LivreWithProfile[]>([]);
  const [myClasses, setMyClasses] = useState<Classe[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile form
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [ville, setVille] = useState('');

  // Class form
  const [classeAnnee, setClasseAnnee] = useState('');
  const [classeNiveau, setClasseNiveau] = useState('');
  const [classeEcole, setClasseEcole] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [booksRes, classesRes] = await Promise.all([
      supabase.from('livres').select('*, profiles(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('classes').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]);
    if (booksRes.data) setMyBooks(booksRes.data);
    if (classesRes.data) setMyClasses(classesRes.data);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (profile) {
      setPrenom(profile.prenom);
      setNom(profile.nom);
      setVille(profile.ville);
    }
  }, [profile]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    let latitude: number | null = profile?.latitude ?? null;
    let longitude: number | null = profile?.longitude ?? null;
    let departement = profile?.departement ?? '';

    if (ville !== profile?.ville) {
      try {
        const geoUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/geocode?q=${encodeURIComponent(ville)}`;
        const geoRes = await fetch(geoUrl, {
          headers: {
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
        });
        const geoData = await geoRes.json();
        if (geoData.latitude) {
          latitude = geoData.latitude;
          longitude = geoData.longitude;
          departement = geoData.departement || '';
        }
      } catch {}
    }

    await supabase
      .from('profiles')
      .update({ prenom, nom, ville, latitude, longitude, departement })
      .eq('id', user.id);

    await refreshProfile();
    setSaving(false);
  };

  const saveClasse = async () => {
    if (!user || !classeNiveau) return;
    setSaving(true);

    // Set all existing classes to not current
    await supabase
      .from('classes')
      .update({ is_current: false })
      .eq('user_id', user.id);

    // Insert new class
    await supabase.from('classes').insert({
      user_id: user.id,
      annee: classeAnnee || new Date().getFullYear().toString(),
      niveau: classeNiveau,
      nom_ecole: classeEcole,
      departement: profile?.departement || '',
      is_current: true,
    });

    loadData();
    setClasseAnnee('');
    setClasseNiveau('');
    setClasseEcole('');
    setSaving(false);
  };

  const deleteBook = async (bookId: string) => {
    Alert.alert('Supprimer', 'Supprimer ce livre ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('livres').delete().eq('id', bookId);
          loadData();
        },
      },
    ]);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  };

  const currentClass = myClasses.find((c) => c.is_current);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4831F" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Profile header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {profile?.prenom?.[0]?.toUpperCase() || '?'}
            {profile?.nom?.[0]?.toUpperCase() || ''}
          </Text>
        </View>
        <Text style={styles.profileName}>
          {profile?.prenom} {profile?.nom}
        </Text>
        {profile?.ville ? (
          <View style={styles.locationRow}>
            <MapPin size={14} color="#BDC3C7" />
            <Text style={styles.profileLocation}>{profile.ville}</Text>
          </View>
        ) : null}
        {currentClass && (
          <Text style={styles.profileClass}>
            {currentClass.niveau} - {currentClass.nom_ecole}
          </Text>
        )}
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'profile', label: 'Mon profil' },
          { key: 'books', label: 'Mes livres' },
          { key: 'classe', label: 'Ma classe' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {activeTab === 'profile' && (
          <View>
            <TextInput
              style={styles.input}
              placeholder="Prénom"
              placeholderTextColor="#999"
              value={prenom}
              onChangeText={setPrenom}
            />
            <TextInput
              style={styles.input}
              placeholder="Nom"
              placeholderTextColor="#999"
              value={nom}
              onChangeText={setNom}
            />
            <TextInput
              style={styles.input}
              placeholder="Ville"
              placeholderTextColor="#999"
              value={ville}
              onChangeText={setVille}
            />
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={saveProfile}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <LogOut size={18} color="#E74C3C" />
              <Text style={styles.logoutText}>Se déconnecter</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'books' && (
          <View>
            {myBooks.length === 0 ? (
              <View style={styles.emptyContainer}>
                <BookOpen size={40} color="#95A5A6" />
                <Text style={styles.emptyText}>Aucun livre ajouté</Text>
              </View>
            ) : (
              myBooks.map((book) => (
                <View key={book.id} style={styles.myBookCard}>
                  {book.photo_url ? (
                    <Image source={{ uri: book.photo_url }} style={styles.myBookCover} />
                  ) : (
                    <View style={styles.myBookCoverPlaceholder}>
                      <Text style={styles.myBookCoverIcon}>L</Text>
                    </View>
                  )}
                  <View style={styles.myBookInfo}>
                    <Text style={styles.myBookTitle} numberOfLines={1}>{book.titre}</Text>
                    <Text style={styles.myBookAuthor} numberOfLines={1}>{book.auteur}</Text>
                    <View style={styles.myBookChips}>
                      {book.niveau ? (
                        <View style={styles.bookChip}>
                          <Text style={styles.bookChipText}>{NIVEAU_LABELS[book.niveau] || book.niveau}</Text>
                        </View>
                      ) : null}
                      <View style={[styles.bookChip, book.statut === 'disponible' ? styles.bookChipDispo : styles.bookChipEchange]}>
                        <Text style={styles.bookChipText}>
                          {book.statut === 'disponible' ? 'Disponible' : 'Échangé'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => deleteBook(book.id)}
                  >
                    <Text style={styles.deleteBtnText}>X</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'classe' && (
          <View>
            <Text style={styles.sectionTitle}>Ajouter une classe</Text>
            <TextInput
              style={styles.input}
              placeholder="Année scolaire (ex: 2025-2026)"
              placeholderTextColor="#999"
              value={classeAnnee}
              onChangeText={setClasseAnnee}
            />
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerLabel}>Niveau</Text>
              <View style={styles.chipsRow}>
                {NIVEAUX.map((n) => (
                  <TouchableOpacity
                    key={n.value}
                    style={[styles.chip, classeNiveau === n.value && styles.chipActive]}
                    onPress={() => setClasseNiveau(classeNiveau === n.value ? '' : n.value)}
                  >
                    <Text style={[styles.chipText, classeNiveau === n.value && styles.chipTextActive]}>
                      {n.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Nom de l'école"
              placeholderTextColor="#999"
              value={classeEcole}
              onChangeText={setClasseEcole}
            />
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={saveClasse}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Enregistrement...' : 'Ajouter cette classe'}
              </Text>
            </TouchableOpacity>

            {myClasses.length > 0 && (
              <View style={styles.classesList}>
                <Text style={styles.sectionTitle}>Historique</Text>
                {myClasses.map((c) => (
                  <View key={c.id} style={styles.classCard}>
                    <View style={styles.classInfo}>
                      <Text style={styles.classNiveau}>
                        {NIVEAU_LABELS[c.niveau] || c.niveau}
                      </Text>
                      <Text style={styles.classDetail}>{c.nom_ecole} - {c.annee}</Text>
                    </View>
                    {c.is_current && (
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>Actuelle</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F8FA',
  },
  profileHeader: {
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F4831F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  profileLocation: {
    fontSize: 14,
    color: '#BDC3C7',
  },
  profileClass: {
    fontSize: 13,
    color: '#F4831F',
    marginTop: 4,
    fontWeight: '500',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECF0',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#F4831F',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#95A5A6',
  },
  tabTextActive: {
    color: '#F4831F',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  saveBtn: {
    backgroundColor: '#F4831F',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 12,
  },
  logoutText: {
    color: '#E74C3C',
    fontSize: 15,
    fontWeight: '600',
  },
  // My books
  myBookCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8ECF0',
    alignItems: 'center',
  },
  myBookCover: {
    width: 50,
    height: 70,
    borderRadius: 6,
    resizeMode: 'cover',
  },
  myBookCoverPlaceholder: {
    width: 50,
    height: 70,
    borderRadius: 6,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  myBookCoverIcon: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F4831F',
  },
  myBookInfo: {
    flex: 1,
    marginLeft: 12,
  },
  myBookTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
  },
  myBookAuthor: {
    fontSize: 12,
    color: '#95A5A6',
    marginTop: 2,
  },
  myBookChips: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 6,
  },
  bookChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#FEF3E8',
  },
  bookChipText: {
    fontSize: 10,
    color: '#2C3E50',
    fontWeight: '500',
  },
  bookChipDispo: {
    backgroundColor: '#E8F5E9',
  },
  bookChipEchange: {
    backgroundColor: '#E3F2FD',
  },
  deleteBtn: {
    padding: 8,
  },
  deleteBtnText: {
    color: '#E74C3C',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 15,
    color: '#95A5A6',
  },
  // Classe
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 12,
    marginTop: 8,
  },
  pickerContainer: {
    marginBottom: 12,
  },
  pickerLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
    fontWeight: '500',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F2F5',
  },
  chipActive: {
    backgroundColor: '#F4831F',
  },
  chipText: {
    fontSize: 13,
    color: '#555',
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  classesList: {
    marginTop: 16,
  },
  classCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  classInfo: {
    flex: 1,
  },
  classNiveau: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
  },
  classDetail: {
    fontSize: 12,
    color: '#95A5A6',
    marginTop: 2,
  },
  currentBadge: {
    backgroundColor: '#F4831F',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  currentBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
});
