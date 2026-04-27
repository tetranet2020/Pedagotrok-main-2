import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { NIVEAUX } from '@/constants/filters';

export default function RegisterScreen() {
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [niveau, setNiveau] = useState('');
  const [ville, setVille] = useState('');
  const [ecole, setEcole] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!prenom || !nom || !email || !password || !ville) {
      setError('Veuillez remplir tous les champs obligatoires');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    setLoading(true);
    setError('');

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      setLoading(false);
      setError(authError.message);
      return;
    }

    const userId = authData.user?.id;
    if (!userId) {
      setLoading(false);
      setError('Erreur lors de la création du compte');
      return;
    }

    // Geocode ville
    let latitude: number | null = null;
    let longitude: number | null = null;
    let departement = '';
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

    // Create profile
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: userId,
      prenom,
      nom,
      ville,
      latitude,
      longitude,
      departement,
    });

    if (profileError) {
      setLoading(false);
      setError(profileError.message);
      return;
    }

    // Create initial class if niveau provided
    if (niveau) {
      await supabase.from('classes').insert({
        user_id: userId,
        annee: new Date().getFullYear().toString(),
        niveau,
        nom_ecole: ecole,
        departement,
        is_current: true,
      });
    }

    setLoading(false);
    router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.logo}>PedagoTrok</Text>
          <Text style={styles.subtitle}>Créer un compte enseignant</Text>
        </View>

        <View style={styles.form}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="Prénom *"
              placeholderTextColor="#999"
              value={prenom}
              onChangeText={setPrenom}
            />
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="Nom *"
              placeholderTextColor="#999"
              value={nom}
              onChangeText={setNom}
            />
          </View>

          <TextInput
            style={styles.input}
            placeholder="Email *"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            style={styles.input}
            placeholder="Mot de passe *"
            placeholderTextColor="#999"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Niveau d'enseignement</Text>
            <View style={styles.chipsRow}>
              {NIVEAUX.map((n) => (
                <TouchableOpacity
                  key={n.value}
                  style={[styles.chip, niveau === n.value && styles.chipActive]}
                  onPress={() => setNiveau(niveau === n.value ? '' : n.value)}
                >
                  <Text style={[styles.chipText, niveau === n.value && styles.chipTextActive]}>
                    {n.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Ville *"
            placeholderTextColor="#999"
            value={ville}
            onChangeText={setVille}
          />

          <TextInput
            style={styles.input}
            placeholder="Nom de l'école"
            placeholderTextColor="#999"
            value={ecole}
            onChangeText={setEcole}
          />

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Inscription...' : "S'inscrire"}
            </Text>
          </TouchableOpacity>

          <Link href="/(auth)/login" asChild>
            <TouchableOpacity style={styles.linkButton}>
              <Text style={styles.linkText}>
                Déjà un compte ? Se connecter
              </Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  scroll: {
    flexGrow: 1,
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
    fontSize: 32,
    fontWeight: '700',
    color: '#F4831F',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 14,
    color: '#BDC3C7',
    marginTop: 8,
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
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
    flex: 1,
  },
  halfInput: {
    flex: 1,
  },
  pickerContainer: {
    marginBottom: 12,
  },
  pickerLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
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
});
