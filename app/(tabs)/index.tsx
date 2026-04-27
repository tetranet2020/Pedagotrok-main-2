import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Livre, Profile } from '@/types/supabase';
import { NIVEAUX, MATIERES, TYPES_LIVRE, NIVEAU_LABELS, MATIERE_LABELS, TYPE_LABELS, ETAT_LABELS, GEO_RANGES } from '@/constants/filters';
import { MapPin, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { router } from 'expo-router';

type LivreWithProfile = Livre & { profiles?: Profile };

export default function HomeScreen() {
  const { user, profile } = useAuth();
  const [books, setBooks] = useState<LivreWithProfile[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<LivreWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterNiveau, setFilterNiveau] = useState('');
  const [filterMatiere, setFilterMatiere] = useState('');
  const [filterType, setFilterType] = useState('');
  const [geoEnabled, setGeoEnabled] = useState(false);
  const [geoRange, setGeoRange] = useState(50);
  const [stats, setStats] = useState({ teachers: 0, books: 0 });

  const loadBooks = useCallback(async () => {
    const [booksRes, profilesRes, allBooksRes] = await Promise.all([
      supabase
        .from('livres')
        .select('*, profiles(*)')
        .eq('statut', 'disponible')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('livres').select('id', { count: 'exact', head: true }),
    ]);

    if (booksRes.data) setBooks(booksRes.data);
    setStats({
      teachers: profilesRes.count || 0,
      books: allBooksRes.count || 0,
    });
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    let result = [...books];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.titre.toLowerCase().includes(q) ||
          b.auteur.toLowerCase().includes(q)
      );
    }
    if (filterNiveau) result = result.filter((b) => b.niveau === filterNiveau);
    if (filterMatiere) result = result.filter((b) => b.matiere === filterMatiere);
    if (filterType) result = result.filter((b) => b.type_livre === filterType);

    if (geoEnabled && profile?.latitude && profile?.longitude) {
      result = result.filter((b) => {
        if (!b.profiles?.latitude || !b.profiles?.longitude) return false;
        const dist = haversine(
          profile.latitude!,
          profile.longitude!,
          b.profiles.latitude!,
          b.profiles.longitude!
        );
        return dist <= geoRange;
      });
    }

    setFilteredBooks(result);
  }, [books, searchQuery, filterNiveau, filterMatiere, filterType, geoEnabled, geoRange, profile]);

  const haversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const resetFilters = () => {
    setFilterNiveau('');
    setFilterMatiere('');
    setFilterType('');
    setGeoEnabled(false);
    setSearchQuery('');
  };

  const hasActiveFilters = filterNiveau || filterMatiere || filterType || geoEnabled;

  const renderBook = ({ item }: { item: LivreWithProfile }) => (
    <TouchableOpacity
      style={styles.bookCard}
      onPress={() => router.push({ pathname: '/book-detail', params: { id: item.id } })}
      activeOpacity={0.7}
    >
      {item.photo_url ? (
        <Image source={{ uri: item.photo_url }} style={styles.bookCover} />
      ) : (
        <View style={styles.bookCoverPlaceholder}>
          <Text style={styles.bookCoverIcon}>L</Text>
        </View>
      )}
      <View style={styles.bookInfo}>
        <Text style={styles.bookTitle} numberOfLines={2}>
          {item.titre}
        </Text>
        <Text style={styles.bookAuthor} numberOfLines={1}>
          {item.auteur}
        </Text>
        <View style={styles.bookChips}>
          {item.niveau ? (
            <View style={styles.chip}>
              <Text style={styles.chipText}>{NIVEAU_LABELS[item.niveau] || item.niveau}</Text>
            </View>
          ) : null}
          {item.matiere ? (
            <View style={[styles.chip, styles.chipMatiere]}>
              <Text style={styles.chipText}>{MATIERE_LABELS[item.matiere] || item.matiere}</Text>
            </View>
          ) : null}
          {item.etat ? (
            <View style={[styles.chip, styles.chipEtat]}>
              <Text style={styles.chipText}>{ETAT_LABELS[item.etat] || item.etat}</Text>
            </View>
          ) : null}
        </View>
        {item.profiles?.ville ? (
          <View style={styles.locationRow}>
            <MapPin size={12} color="#95A5A6" />
            <Text style={styles.locationText}>{item.profiles.ville}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );

  const listHeader = (
    <>
      <View style={styles.header}>
        <Text style={styles.greeting}>Bonjour {profile?.prenom || ''} !</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.teachers}</Text>
            <Text style={styles.statLabel}>Enseignants</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.books}</Text>
            <Text style={styles.statLabel}>Livres</Text>
          </View>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchInputContainer}>
          <Search size={18} color="#95A5A6" />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un livre..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#95A5A6" />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.filterBtn, hasActiveFilters && styles.filterBtnActive]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={18} color={hasActiveFilters ? '#fff' : '#2C3E50'} />
        </TouchableOpacity>
      </View>

      {showFilters && (
        <View style={styles.filtersContainer}>
          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Niveau</Text>
            <View style={styles.chipsRow}>
              {NIVEAUX.map((n) => (
                <TouchableOpacity
                  key={n.value}
                  style={[styles.filterChip, filterNiveau === n.value && styles.filterChipActive]}
                  onPress={() => setFilterNiveau(filterNiveau === n.value ? '' : n.value)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      filterNiveau === n.value && styles.filterChipTextActive,
                    ]}
                  >
                    {n.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Matière</Text>
            <View style={styles.chipsRow}>
              {MATIERES.map((m) => (
                <TouchableOpacity
                  key={m.value}
                  style={[styles.filterChip, filterMatiere === m.value && styles.filterChipActive]}
                  onPress={() => setFilterMatiere(filterMatiere === m.value ? '' : m.value)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      filterMatiere === m.value && styles.filterChipTextActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Type</Text>
            <View style={styles.chipsRow}>
              {TYPES_LIVRE.map((t) => (
                <TouchableOpacity
                  key={t.value}
                  style={[styles.filterChip, filterType === t.value && styles.filterChipActive]}
                  onPress={() => setFilterType(filterType === t.value ? '' : t.value)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      filterType === t.value && styles.filterChipTextActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <View style={styles.geoRow}>
              <TouchableOpacity
                style={[styles.geoToggle, geoEnabled && styles.geoToggleActive]}
                onPress={() => setGeoEnabled(!geoEnabled)}
              >
                <MapPin size={16} color={geoEnabled ? '#fff' : '#2C3E50'} />
                <Text style={[styles.geoToggleText, geoEnabled && styles.geoToggleTextActive]}>
                  Près de moi
                </Text>
              </TouchableOpacity>
              {geoEnabled && (
                <View style={styles.geoRangeRow}>
                  {GEO_RANGES.map((r) => (
                    <TouchableOpacity
                      key={r.value}
                      style={[
                        styles.geoRangeChip,
                        geoRange === r.value && styles.geoRangeChipActive,
                      ]}
                      onPress={() => setGeoRange(r.value)}
                    >
                      <Text
                        style={[
                          styles.geoRangeText,
                          geoRange === r.value && styles.geoRangeTextActive,
                        ]}
                      >
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>

          {hasActiveFilters && (
            <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}>
              <Text style={styles.resetBtnText}>Réinitialiser les filtres</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4831F" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={filteredBooks}
        renderItem={renderBook}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        numColumns={2}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Aucun livre trouvé</Text>
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadBooks();
            }}
            colors={['#F4831F']}
          />
        }
      />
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
  header: {
    backgroundColor: '#2C3E50',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F4831F',
  },
  statLabel: {
    fontSize: 12,
    color: '#BDC3C7',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 14,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8ECF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: '#F4831F',
    borderColor: '#F4831F',
  },
  filtersContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  filterSection: {
    marginBottom: 12,
  },
  filterTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F0F2F5',
  },
  filterChipActive: {
    backgroundColor: '#F4831F',
  },
  filterChipText: {
    fontSize: 12,
    color: '#666',
  },
  filterChipTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  geoRow: {
    gap: 8,
  },
  geoToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F2F5',
    alignSelf: 'flex-start',
  },
  geoToggleActive: {
    backgroundColor: '#F4831F',
  },
  geoToggleText: {
    fontSize: 13,
    color: '#2C3E50',
  },
  geoToggleTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  geoRangeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  geoRangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#F0F2F5',
  },
  geoRangeChipActive: {
    backgroundColor: '#2C3E50',
  },
  geoRangeText: {
    fontSize: 12,
    color: '#666',
  },
  geoRangeTextActive: {
    color: '#fff',
  },
  resetBtn: {
    marginTop: 4,
    alignSelf: 'center',
  },
  resetBtnText: {
    fontSize: 13,
    color: '#E74C3C',
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  row: {
    gap: 12,
  },
  bookCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8ECF0',
    maxWidth: '50%',
  },
  bookCover: {
    width: '100%',
    height: 140,
    resizeMode: 'cover',
  },
  bookCoverPlaceholder: {
    width: '100%',
    height: 140,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookCoverIcon: {
    fontSize: 40,
    fontWeight: '700',
    color: '#F4831F',
  },
  bookInfo: {
    padding: 10,
  },
  bookTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2C3E50',
    lineHeight: 18,
  },
  bookAuthor: {
    fontSize: 11,
    color: '#95A5A6',
    marginTop: 2,
  },
  bookChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  chip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#FEF3E8',
  },
  chipMatiere: {
    backgroundColor: '#E8F5E9',
  },
  chipEtat: {
    backgroundColor: '#E3F2FD',
  },
  chipText: {
    fontSize: 10,
    color: '#2C3E50',
    fontWeight: '500',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  locationText: {
    fontSize: 10,
    color: '#95A5A6',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#95A5A6',
  },
});
