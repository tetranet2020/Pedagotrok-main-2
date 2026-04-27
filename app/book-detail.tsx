import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Livre, Profile } from '@/types/supabase';
import { NIVEAU_LABELS, MATIERE_LABELS, TYPE_LABELS, ETAT_LABELS } from '@/constants/filters';
import { ArrowLeft, MapPin, MessageCircle, Send } from 'lucide-react-native';

type LivreWithProfile = Livre & { profiles?: Profile };

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [book, setBook] = useState<LivreWithProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showContact, setShowContact] = useState(false);
  const [contactMsg, setContactMsg] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('livres')
      .select('*, profiles(*)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        setBook(data);
        setLoading(false);
      });
  }, [id]);

  const handleContact = async () => {
    if (!user || !book || !contactMsg.trim()) return;
    setSending(true);

    // Check for existing conversation
    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('livre_id', book.id)
      .eq('demandeur_id', user.id)
      .maybeSingle();

    let convId: string;

    if (existing) {
      convId = existing.id;
    } else {
      const { data: newConv, error } = await supabase
        .from('conversations')
        .insert({
          livre_id: book.id,
          demandeur_id: user.id,
          proprietaire_id: book.user_id,
        })
        .select()
        .single();

      if (error || !newConv) {
        Alert.alert('Erreur', 'Impossible de créer la conversation');
        setSending(false);
        return;
      }
      convId = newConv.id;
    }

    // Send message
    const { error: msgError } = await supabase.from('messages').insert({
      conversation_id: convId,
      sender_id: user.id,
      contenu: contactMsg.trim(),
      lu: false,
    });

    if (msgError) {
      Alert.alert('Erreur', 'Impossible d\'envoyer le message');
    } else {
      setShowContact(false);
      setContactMsg('');
      Alert.alert('Envoyé', 'Votre message a été envoyé !', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
    setSending(false);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4831F" />
      </View>
    );
  }

  if (!book) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.notFound}>Livre introuvable</Text>
      </View>
    );
  }

  const isOwnBook = user?.id === book.user_id;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={22} color="#2C3E50" />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Détail du livre</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {book.photo_url ? (
          <Image source={{ uri: book.photo_url }} style={styles.cover} />
        ) : (
          <View style={styles.coverPlaceholder}>
            <Text style={styles.coverIcon}>L</Text>
          </View>
        )}

        <View style={styles.info}>
          <Text style={styles.title}>{book.titre}</Text>
          <Text style={styles.author}>{book.auteur}</Text>

          <View style={styles.chipsRow}>
            {book.niveau ? (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{NIVEAU_LABELS[book.niveau] || book.niveau}</Text>
              </View>
            ) : null}
            {book.matiere ? (
              <View style={[styles.chip, styles.chipMatiere]}>
                <Text style={styles.chipText}>{MATIERE_LABELS[book.matiere] || book.matiere}</Text>
              </View>
            ) : null}
            {book.type_livre ? (
              <View style={[styles.chip, styles.chipType]}>
                <Text style={styles.chipText}>{TYPE_LABELS[book.type_livre] || book.type_livre}</Text>
              </View>
            ) : null}
            {book.etat ? (
              <View style={[styles.chip, styles.chipEtat]}>
                <Text style={styles.chipText}>{ETAT_LABELS[book.etat] || book.etat}</Text>
              </View>
            ) : null}
          </View>

          {book.description ? (
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionText}>{book.description}</Text>
            </View>
          ) : null}

          <View style={styles.ownerCard}>
            <View style={styles.ownerAvatar}>
              <Text style={styles.ownerAvatarText}>
                {book.profiles?.prenom?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={styles.ownerInfo}>
              <Text style={styles.ownerName}>
                {book.profiles?.prenom} {book.profiles?.nom}
              </Text>
              {book.profiles?.ville ? (
                <View style={styles.ownerLocation}>
                  <MapPin size={12} color="#95A5A6" />
                  <Text style={styles.ownerLocationText}>{book.profiles.ville}</Text>
                </View>
              ) : null}
            </View>
            <View style={[
              styles.statusBadge,
              book.statut === 'disponible' ? styles.statusDispo : styles.statusEchange,
            ]}>
              <Text style={styles.statusText}>
                {book.statut === 'disponible' ? 'Disponible' : 'Échangé'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {!isOwnBook && book.statut === 'disponible' && (
        <View style={styles.bottomBar}>
          {showContact ? (
            <View style={styles.contactForm}>
              <TextInput
                style={styles.contactInput}
                placeholder="Votre message..."
                placeholderTextColor="#999"
                value={contactMsg}
                onChangeText={setContactMsg}
                multiline
                autoFocus
              />
              <View style={styles.contactActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setShowContact(false)}
                >
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sendContactBtn, (!contactMsg.trim() || sending) && styles.sendContactBtnDisabled]}
                  onPress={handleContact}
                  disabled={!contactMsg.trim() || sending}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Send size={16} color="#fff" />
                  )}
                  <Text style={styles.sendContactBtnText}>Envoyer</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.contactBtn}
              onPress={() => setShowContact(true)}
            >
              <MessageCircle size={20} color="#fff" />
              <Text style={styles.contactBtnText}>Contacter pour échanger</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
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
  notFound: {
    fontSize: 16,
    color: '#95A5A6',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECF0',
  },
  backBtn: {
    padding: 4,
    marginRight: 12,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#2C3E50',
  },
  scroll: {
    paddingBottom: 100,
  },
  cover: {
    width: '100%',
    height: 280,
    resizeMode: 'cover',
  },
  coverPlaceholder: {
    width: '100%',
    height: 280,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverIcon: {
    fontSize: 80,
    fontWeight: '700',
    color: '#F4831F',
  },
  info: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2C3E50',
    lineHeight: 28,
  },
  author: {
    fontSize: 16,
    color: '#95A5A6',
    marginTop: 4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 14,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FEF3E8',
  },
  chipMatiere: {
    backgroundColor: '#E8F5E9',
  },
  chipType: {
    backgroundColor: '#FFF3E0',
  },
  chipEtat: {
    backgroundColor: '#E3F2FD',
  },
  chipText: {
    fontSize: 12,
    color: '#2C3E50',
    fontWeight: '500',
  },
  descriptionBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  descriptionText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
  },
  ownerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  ownerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  ownerAvatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  ownerInfo: {
    flex: 1,
  },
  ownerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
  },
  ownerLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ownerLocationText: {
    fontSize: 12,
    color: '#95A5A6',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDispo: {
    backgroundColor: '#E8F5E9',
  },
  statusEchange: {
    backgroundColor: '#E3F2FD',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2C3E50',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E8ECF0',
    padding: 16,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F4831F',
    borderRadius: 12,
    padding: 14,
  },
  contactBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  contactForm: {
    gap: 10,
  },
  contactInput: {
    backgroundColor: '#F7F8FA',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  sendContactBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F4831F',
    borderRadius: 12,
    paddingVertical: 12,
  },
  sendContactBtnDisabled: {
    opacity: 0.5,
  },
  sendContactBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
