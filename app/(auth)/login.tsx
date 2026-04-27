import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Livre, Profile } from '@/types/supabase';
import { NIVEAU_LABELS, MATIERE_LABELS, ETAT_LABELS } from '@/constants/filters';
import { MapPin, BookOpen } from 'lucide-react-native';

type LivreWithProfile = Livre & { profiles?: Profile };

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewBooks, setPreviewBooks] = useState<LivreWithProfile[]>([]);

  useEffect(() => {
    loadPreviewBooks();
  }, []);

  const loadPreviewBooks = async () => {
    const { data } = await supabase
      .from('livres')
      .select('*, profiles(*)')
      .eq('statut', 'disponible')
      .order('created_at', { ascending: false })
      .limit(30);

    if (data && data.length > 0) {
      const shuffled = [...data].sort(() => Math.random() - 0.5);
      setPreviewBooks(shuffled.slice(0, 6));
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Veuillez remplir tous les champs');
      return;
    }
    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (authError) {
      setError(
        authError.message === 'Invalid login credentials'
          ? 'Email ou mot de passe incorrect'
          : authError.message
      );
      return;
    }
    router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>PedagoTrok</Text>
          <Text style={styles.subtitle}>
            La bourse d'échange de livres entre enseignants
          </Text>
        </View>

        <View style={styles.form}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="Mot de passe"
            placeholderTextColor="#999"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </Text>
          </TouchableOpacity>

          <Link href="/(auth)/register" asChild>
            <TouchableOpacity style={styles.linkButton}>
              <Text style={styles.linkText}>
                Pas encore de compte ? S'inscrire
              </Text>
            </TouchableOpacity>
          </Link>
        </View>

        {previewBooks.length > 0 && (
          <View style={styles.previewSection}>
            <Text style={styles.previewSectionTitle}>Livres disponibles à l'échange</Text>
            <View style={styles.previewGrid}>
              {previewBooks.map((item) => (
                <View key={item.id} style={styles.previewCard}>
                  {item.photo_url ? (
                    <Image source={{ uri: item.photo_url }} style={styles.previewCover} />
                  ) : (
                    <View style={styles.previewCoverPlaceholder}>
                      <BookOpen size={20} color="#F4831F" />
                    </View>
                  )}
                  <Text style={styles.previewTitle} numberOfLines={2}>{item.titre}</Text>
                  <Text style={styles.previewAuthor} numberOfLines={1}>{item.auteur}</Text>
                  <View style={styles.previewChips}>
                    {item.niveau ? (
                      <View style={styles.previewChip}>
                        <Text style={styles.previewChipText}>{NIVEAU_LABELS[item.niveau] || item.niveau}</Text>
                      </View>
                    ) : null}
                    {item.matiere ? (
                      <View style={[styles.previewChip, styles.previewChipMatiere]}>
                        <Text style={styles.previewChipText}>{MATIERE_LABELS[item.matiere] || item.matiere}</Text>
                      </View>
                    ) : null}
                  </View>
                  {item.profiles?.ville ? (
                    <View style={styles.previewLocation}>
                      <MapPin size={10} color="#95A5A6" />
                      <Text style={styles.previewLocationText}>{item.profiles.ville}</Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 32,
    alignItems: 'center',
    backgroundColor: '#2C3E50',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  logo: {
    fontSize: 36,
    fontWeight: '700',
    color: '#F4831F',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 14,
    color: '#BDC3C7',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  form: {
    padding: 24,
  },
  error: {
    color: '#E74C3C',
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  button: {
    backgroundColor: '#F4831F',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkText: {
    color: '#2C3E50',
    fontSize: 14,
  },
  // Preview books section
  previewSection: {
    paddingHorizontal: 20,
  },
  previewSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 12,
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  previewCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  previewCover: {
    width: '100%',
    height: 90,
    resizeMode: 'cover',
  },
  previewCoverPlaceholder: {
    width: '100%',
    height: 90,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2C3E50',
    paddingHorizontal: 8,
    paddingTop: 6,
    lineHeight: 15,
  },
  previewAuthor: {
    fontSize: 10,
    color: '#95A5A6',
    paddingHorizontal: 8,
  },
  previewChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  previewChip: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#FEF3E8',
  },
  previewChipMatiere: {
    backgroundColor: '#E8F5E9',
  },
  previewChipText: {
    fontSize: 9,
    color: '#2C3E50',
    fontWeight: '500',
  },
  previewLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingBottom: 6,
    paddingTop: 2,
  },
  previewLocationText: {
    fontSize: 9,
    color: '#95A5A6',
  },
});
