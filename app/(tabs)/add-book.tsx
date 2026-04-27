import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { NIVEAUX, MATIERES, TYPES_LIVRE, ETATS } from '@/constants/filters';
import { Camera, Trash2, Search, ScanLine, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';

export default function AddBookScreen() {
  const { user } = useAuth();
  const [titre, setTitre] = useState('');
  const [auteur, setAuteur] = useState('');
  const [isbn, setIsbn] = useState('');
  const [niveau, setNiveau] = useState('');
  const [matiere, setMatiere] = useState('');
  const [typeLivre, setTypeLivre] = useState('');
  const [etat, setEtat] = useState('bon');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isbnSearching, setIsbnSearching] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: true,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const openScanner = async () => {
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) return;
    }
    scannedRef.current = false;
    setScannerOpen(true);
  };

  const handleBarCodeScanned = ({ data }: { type: string; data: string }) => {
    if (scannedRef.current) return;
    scannedRef.current = true;
    // Clean ISBN: remove hyphens and keep only digits + X
    const cleanIsbn = data.replace(/[-\s]/g, '');
    setIsbn(cleanIsbn);
    setScannerOpen(false);
  };

  const searchISBN = async () => {
    if (!isbn) return;
    setIsbnSearching(true);
    setError('');
    try {
      const apiUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/isbn-search`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
      };
      const res = await fetch(`${apiUrl}?isbn=${encodeURIComponent(isbn)}`, { headers });
      const data = await res.json();
      if (data.title) setTitre(data.title);
      if (data.author) setAuteur(data.author);
      if (data.coverUrl && !photoUri) setPhotoUri(data.coverUrl);
      if (!data.title && !data.author) {
        setError('Aucun livre trouvé pour cet ISBN');
      }
    } catch {
      setError('Erreur lors de la recherche ISBN');
    } finally {
      setIsbnSearching(false);
    }
  };

  const uploadCover = async (livreId: string): Promise<string> => {
    if (!photoUri || !user) return '';
    const ext = photoUri.split('.').pop() || 'jpg';
    const path = `${user.id}/${livreId}.${ext}`;

    const response = await fetch(photoUri);
    const arrayBuffer = await response.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from('book-covers')
      .upload(path, uint8Array, {
        contentType: `image/${ext}`,
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage
      .from('book-covers')
      .getPublicUrl(path);

    return urlData.publicUrl;
  };

  const handleAddBook = async () => {
    if (!titre || !auteur) {
      setError('Le titre et l\'auteur sont obligatoires');
      return;
    }
    if (!user) return;

    setLoading(true);
    setError('');

    try {
      const { data: livreData, error: insertError } = await supabase
        .from('livres')
        .insert({
          user_id: user.id,
          titre,
          auteur,
          niveau,
          matiere,
          type_livre: typeLivre,
          etat,
          statut: 'disponible',
          departement: '',
          description,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      const livreId = livreData.id;

      if (photoUri) {
        const publicUrl = await uploadCover(livreId);
        if (publicUrl) {
          await supabase
            .from('livres')
            .update({ photo_url: publicUrl })
            .eq('id', livreId);
        }
      }

      setSuccess(true);
      setTitre('');
      setAuteur('');
      setIsbn('');
      setNiveau('');
      setMatiere('');
      setTypeLivre('');
      setEtat('bon');
      setDescription('');
      setPhotoUri(null);

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'ajout du livre');
    } finally {
      setLoading(false);
    }
  };

  const renderChipSelector = (
    label: string,
    options: { label: string; value: string }[],
    value: string,
    onChange: (v: string) => void
  ) => (
    <View style={styles.pickerContainer}>
      <Text style={styles.pickerLabel}>{label}</Text>
      <View style={styles.chipsRow}>
        {options.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            style={[styles.chip, value === opt.value && styles.chipActive]}
            onPress={() => onChange(value === opt.value ? '' : opt.value)}
          >
            <Text style={[styles.chipText, value === opt.value && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  // Scanner overlay
  if (scannerOpen) {
    return (
      <View style={styles.scannerContainer}>
        <CameraView
          style={styles.scannerCamera}
          facing="back"
          onBarcodeScanned={handleBarCodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ['ean13', 'ean8', 'code128', 'code39'],
          }}
        >
          <View style={styles.scannerOverlay}>
            <View style={styles.scannerTopBar}>
              <TouchableOpacity style={styles.scannerCloseBtn} onPress={() => setScannerOpen(false)}>
                <X size={24} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.scannerTitle}>Scanner le code-barres</Text>
              <View style={{ width: 40 }} />
            </View>
            <View style={styles.scannerFrameContainer}>
              <View style={styles.scannerFrame}>
                <View style={[styles.scannerCorner, styles.scannerCornerTL]} />
                <View style={[styles.scannerCorner, styles.scannerCornerTR]} />
                <View style={[styles.scannerCorner, styles.scannerCornerBL]} />
                <View style={[styles.scannerCorner, styles.scannerCornerBR]} />
              </View>
              <ScanLine size={48} color="#F4831F" style={styles.scannerIcon} />
            </View>
            <Text style={styles.scannerHint}>
              Placez le code-barres du livre dans le cadre
            </Text>
          </View>
        </CameraView>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>Ajouter un livre</Text>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        {success && (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>Livre ajouté avec succès !</Text>
          </View>
        )}

        {/* ISBN row with scan button */}
        <View style={styles.isbnRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="ISBN (ex: 9782070360228)"
            placeholderTextColor="#999"
            value={isbn}
            onChangeText={(v) => {
              setIsbn(v);
              setError('');
            }}
            keyboardType="numeric"
          />
          <TouchableOpacity
            style={styles.scanBtn}
            onPress={openScanner}
          >
            <Camera size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.isbnBtn, isbnSearching && styles.isbnBtnDisabled]}
            onPress={searchISBN}
            disabled={isbnSearching}
          >
            {isbnSearching ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Search size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Photo */}
        <TouchableOpacity style={styles.photoZone} onPress={pickImage}>
          {photoUri ? (
            <View style={styles.photoPreviewContainer}>
              <Image source={{ uri: photoUri }} style={styles.photoPreview} />
              <TouchableOpacity
                style={styles.photoDelete}
                onPress={() => setPhotoUri(null)}
              >
                <Trash2 size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.photoPlaceholder}>
              <Camera size={32} color="#95A5A6" />
              <Text style={styles.photoText}>Ajouter une photo</Text>
              <Text style={styles.photoSubtext}>JPG, PNG ou WebP - 5 Mo max</Text>
            </View>
          )}
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder="Titre *"
          placeholderTextColor="#999"
          value={titre}
          onChangeText={setTitre}
        />
        <TextInput
          style={styles.input}
          placeholder="Auteur *"
          placeholderTextColor="#999"
          value={auteur}
          onChangeText={setAuteur}
        />

        {renderChipSelector('Niveau', NIVEAUX, niveau, setNiveau)}
        {renderChipSelector('Matière', MATIERES, matiere, setMatiere)}
        {renderChipSelector('Type', TYPES_LIVRE, typeLivre, setTypeLivre)}
        {renderChipSelector('État', ETATS, etat, setEtat)}

        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Description (optionnel)"
          placeholderTextColor="#999"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleAddBook}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Ajouter le livre</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 20,
  },
  errorBanner: {
    backgroundColor: '#FDEDEC',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 14,
    textAlign: 'center',
  },
  successBanner: {
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  successText: {
    color: '#27AE60',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  isbnRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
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
  scanBtn: {
    backgroundColor: '#2C3E50',
    borderRadius: 12,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  isbnBtn: {
    backgroundColor: '#F4831F',
    borderRadius: 12,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  isbnBtnDisabled: {
    opacity: 0.6,
  },
  photoZone: {
    marginBottom: 12,
  },
  photoPlaceholder: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E8ECF0',
    borderStyle: 'dashed',
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  photoText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  photoSubtext: {
    fontSize: 12,
    color: '#95A5A6',
  },
  photoPreviewContainer: {
    position: 'relative',
  },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    resizeMode: 'cover',
  },
  photoDelete: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(231,76,60,0.8)',
    borderRadius: 16,
    padding: 6,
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
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  submitBtn: {
    backgroundColor: '#F4831F',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Scanner styles
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  scannerCamera: {
    flex: 1,
  },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  scannerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  scannerCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  scannerFrameContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerFrame: {
    width: 250,
    height: 150,
    position: 'relative',
  },
  scannerCorner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#F4831F',
  },
  scannerCornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  scannerCornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  scannerCornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  scannerCornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scannerIcon: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -24,
    marginTop: -24,
  },
  scannerHint: {
    fontSize: 14,
    color: '#BDC3C7',
    textAlign: 'center',
    paddingBottom: 60,
    paddingHorizontal: 40,
  },
});
