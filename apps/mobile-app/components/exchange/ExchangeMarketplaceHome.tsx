import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  Image,
  Linking,
  Modal,
  useWindowDimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

export type ExchangeHomeCategory = 'All' | 'Truck' | 'Tipper' | 'Pickup' | 'Bus' | 'Construction';

export type ExchangeHomeVehicle = {
  id: string;
  title: string;
  category: Exclude<ExchangeHomeCategory, 'All'>;
  sellingMode: 'fixed_price' | 'open_bidding' | 'managed_auction';
  year: number;
  km: number;
  location: string;
  askingPrice: number;
  currentBid: number;
  bids: number;
  ending: string;
  verified: boolean;
  documentsVerified: boolean;
  inspected: boolean;
  score: number;
  fuel: string;
  ownership: string;
  image: ImageSourcePropType;
};

type BudgetFilter = 'All' | 'Under 15L' | '15-25L' | '25-40L' | '40L+';
type SortMode = 'Recommended' | 'Price low' | 'Price high' | 'Newest';
type FilterTab = 'Category' | 'Budget' | 'Year' | 'Sort by';
type YearRange = { from: number | null; to: number | null };
const allYears: YearRange = { from: null, to: null };
function yearMatch(vehicle: ExchangeHomeVehicle, range: YearRange) {
  if (range.from === null && range.to === null) return true;
  return Number.isInteger(vehicle.year) && vehicle.year > 0 &&
    (range.from === null || vehicle.year >= range.from) &&
    (range.to === null || vehicle.year <= range.to);
}
function yearLabel(range: YearRange) {
  if (range.from === null && range.to === null) return 'Year';
  if (range.from === range.to) return String(range.from);
  return range.from === null ? 'Up to ' + range.to : range.to === null ? range.from + '+' : range.from + '–' + range.to;
}

const categories: ExchangeHomeCategory[] = ['All', 'Truck', 'Tipper', 'Pickup', 'Bus', 'Construction'];
const budgets: BudgetFilter[] = ['All', 'Under 15L', '15-25L', '25-40L', '40L+'];

function formatCurrency(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(value % 10000000 ? 2 : 0)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(value % 100000 ? 2 : 0)} L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

function formatKm(value: number) {
  return value > 0 ? `${value.toLocaleString('en-IN')} km` : 'KM verified';
}

function categoryIcon(category: ExchangeHomeCategory) {
  if (category === 'All') return 'view-grid-outline' as const;
  if (category === 'Tipper') return 'dump-truck' as const;
  if (category === 'Pickup') return 'car-pickup' as const;
  if (category === 'Bus') return 'bus' as const;
  if (category === 'Construction') return 'excavator' as const;
  return 'truck' as const;
}

function budgetMatch(vehicle: ExchangeHomeVehicle, budget: BudgetFilter) {
  if (budget === 'All') return true;
  if (budget === 'Under 15L') return vehicle.askingPrice < 1500000;
  if (budget === '15-25L') return vehicle.askingPrice >= 1500000 && vehicle.askingPrice < 2500000;
  if (budget === '25-40L') return vehicle.askingPrice >= 2500000 && vehicle.askingPrice < 4000000;
  return vehicle.askingPrice >= 4000000;
}

function sellerTrustLabel(vehicle: ExchangeHomeVehicle) {
  if (vehicle.inspected && vehicle.documentsVerified) return 'InsureIT inspected';
  if (vehicle.documentsVerified) return 'Documents verified';
  if (vehicle.verified) return 'Owner verified';
  return null;
}

function priceSignal(vehicle: ExchangeHomeVehicle) {
  if (vehicle.sellingMode === 'managed_auction' && vehicle.bids > 0) return 'Live auction';
  if (vehicle.sellingMode === 'open_bidding' && vehicle.bids > 0) return 'Offers active';
  if (vehicle.inspected && vehicle.score >= 8) return 'Strong condition';
  if (vehicle.sellingMode === 'fixed_price') return 'Fixed price';
  return 'Open to offers';
}

export function ExchangeMarketplaceHome({
  query,
  category,
  vehicles,
  totalVehicles,
  favorites,
  refreshing,
  onRefresh,
  onQueryChange,
  selectedLocation,
  availableLocations,
  onLocationChange,
  onUseCurrentLocation,
  onCategoryChange,
  onOpenVehicle,
  onFavorite,
  onSell,
  onActivity,
  onValue,
  onBrowseAll,
}: {
  query: string;
  category: ExchangeHomeCategory;
  vehicles: ExchangeHomeVehicle[];
  totalVehicles: number;
  favorites: string[];
  refreshing: boolean;
  onRefresh: () => void;
  onQueryChange: (value: string) => void;
  selectedLocation: string | null;
  availableLocations: string[];
  onLocationChange: (location: string | null) => void;
  onUseCurrentLocation: (applySelection?: boolean) => Promise<string | null>;
  onCategoryChange: (category: ExchangeHomeCategory) => void;
  onOpenVehicle: (vehicle: ExchangeHomeVehicle) => void;
  onFavorite: (id: string) => void;
  onSell: () => void;
  onActivity: () => void;
  onValue: () => void;
  onBrowseAll: () => void;
}) {
  const [budget, setBudget] = useState<BudgetFilter>('All');
  const [year, setYear] = useState<YearRange>(allYears);
  const [filterTab, setFilterTab] = useState<FilterTab>('Category');
  const openFilters = (tab: FilterTab = 'Category') => { setFilterTab(tab); setFilterVisible(true); };
  const [sortMode, setSortMode] = useState<SortMode>('Recommended');
  const [filterVisible, setFilterVisible] = useState(false);
  const [locationVisible, setLocationVisible] = useState(false);
  const [addLocationStep, setAddLocationStep] = useState<'select' | 'method' | 'search' | 'confirm'>('select');
  const [candidateLocation, setCandidateLocation] = useState<string | null>(null);
  const [candidateQuery, setCandidateQuery] = useState('');
  const [candidateLatLong, setCandidateLatLong] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationQuery, setLocationQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const carouselRef = useRef<ScrollView>(null);
  const { width: viewportWidth } = useWindowDimensions();
  const carouselWidth = viewportWidth - 36;
  const [masterLocations, setMasterLocations] = useState<string[]>([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [locationSearchError, setLocationSearchError] = useState(false);
  const normalizedLocationQuery = (addLocationStep === 'search' ? candidateQuery : locationQuery).trim().toLowerCase();
  const matchedLocations = Array.from(new Set([
    ...masterLocations,
    ...availableLocations.filter((location) => location.toLowerCase().includes(normalizedLocationQuery)),
  ]));

  useEffect(() => {
    if (!locationVisible || (addLocationStep !== 'search' && addLocationStep !== 'select') || normalizedLocationQuery.length < 2) {
      setMasterLocations([]);
      setLocationSearchError(false);
      setLocationSearchLoading(false);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setLocationSearchLoading(true);
      setLocationSearchError(false);
      // Master Data location discovery is separate from Exchange vehicle inventory.
      const escaped = normalizedLocationQuery.replace(/[%,]/g, '');
      const { data, error } = await supabase
        .from('india_locations')
        .select('city_name, district, state_name, pincode')
        .ilike('search_text', `%${escaped}%`)
        .order('city_name')
        .limit(50);
      if (!active) return;
      setLocationSearchLoading(false);
      if (error) {
        setLocationSearchError(true);
        setMasterLocations([]);
      } else {
        const labels = (data ?? []).map((row) => [row.city_name, row.state_name].filter(Boolean).join(', '));
        setMasterLocations(Array.from(new Set(labels)));
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [locationVisible, addLocationStep, normalizedLocationQuery]);

  useEffect(() => {
    if (carouselPaused) return;
    const timer = setInterval(() => {
      setSlideIndex((previous) => {
        const next = (previous + 1) % 4;
        carouselRef.current?.scrollTo({ x: next * carouselWidth, animated: next !== 0 });
        return next;
      });
    }, 3600);
    return () => clearInterval(timer);
  }, [carouselPaused, carouselWidth]);

  const visibleVehicles = useMemo(() => {
    const filtered = vehicles.filter((vehicle) => budgetMatch(vehicle, budget) && yearMatch(vehicle, year));
    if (sortMode === 'Price low') return [...filtered].sort((a, b) => a.askingPrice - b.askingPrice);
    if (sortMode === 'Price high') return [...filtered].sort((a, b) => b.askingPrice - a.askingPrice);
    if (sortMode === 'Newest') return [...filtered].sort((a, b) => b.year - a.year);
    return filtered;
  }, [budget, year, sortMode, vehicles]);

  const featured = visibleVehicles.slice(0, 4);
  function closeLocationFlow() {
    setLocationVisible(false);
    setAddLocationStep('select');
    setCandidateQuery('');
    setCandidateLocation(null);
    setCandidateLatLong(null);
  }
  function confirmCandidate() {
    if (!candidateLocation) return;
    onLocationChange(candidateLocation);
    closeLocationFlow();
  }
  async function showCandidateMap() {
    if (!candidateLocation) return;
    const label = encodeURIComponent(candidateLocation);
    const url = candidateLatLong
      ? `https://www.openstreetmap.org/?mlat=${candidateLatLong.latitude}&mlon=${candidateLatLong.longitude}&zoom=16`
      : `https://www.openstreetmap.org/search?query=${label}`;
    await Linking.openURL(url);
  }

  return (
    <>
      <Modal transparent visible={locationVisible} animationType="slide" onRequestClose={closeLocationFlow}>
        <View style={styles.locationSheetBackdrop}>
          <Pressable style={styles.locationSheetDismiss} accessibilityLabel="Close location selection" onPress={closeLocationFlow} />
          <View style={styles.locationSheet}>
            <View style={styles.locationSheetHandle} />
            <View style={styles.locationModalHeading}>
              <Text style={styles.locationModalTitle}>{addLocationStep === 'select' ? 'Select location' : addLocationStep === 'method' ? 'Add new location' : addLocationStep === 'search' ? 'Search for a place' : 'Confirm location'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close locations" onPress={() => setLocationVisible(false)} hitSlop={10}>
                <MaterialCommunityIcons name="close" size={23} color="#44536B" />
              </Pressable>
            </View>
            {addLocationStep === 'select' ? (
              <>
            <View style={styles.locationSearch}>
              <MaterialCommunityIcons name="magnify" size={20} color="#7D8898" />
              <CustomerAnimatedSearchInput
                value={locationQuery}
                onChangeText={setLocationQuery}
                placeholder="Search city, district or PIN code"
                idleHints={["Search city, district or PIN code", "Search by city or district", "Search by PIN code"]}
                style={styles.locationSearchInput}
                accessibilityLabel="Search available vehicle locations"
              />
            </View>
            <Pressable
              style={styles.currentLocationButton}
              disabled={locating}
              onPress={() => {
                setLocating(true);
                void onUseCurrentLocation().then((location) => {
                  if (location) setLocationVisible(false);
                }).finally(() => setLocating(false));
              }}
            >
              <MaterialCommunityIcons name="crosshairs-gps" size={21} color="#1764D8" />
              <View style={styles.flex}>
                <Text style={styles.currentLocationTitle}>{locating ? 'Finding your location...' : 'Use my current location'}</Text>
                <Text style={styles.currentLocationCopy}>Detect your city; listings may be unavailable</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={19} color="#1764D8" />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Add New location" style={styles.addNewLocationButton} onPress={() => { setAddLocationStep('method'); setCandidateQuery(''); }}>
              <MaterialCommunityIcons name="plus" size={23} color="#1764D8" />
              <Text style={styles.currentLocationTitle}>Add New</Text>
              <MaterialCommunityIcons name="chevron-right" size={19} color="#1764D8" />
            </Pressable>
            <Text style={styles.availableLocationsTitle}>Available locations</Text>
            <ScrollView style={styles.locationModalOptions} keyboardShouldPersistTaps="handled">
              {[null, ...matchedLocations].map((location) => {
                const active = selectedLocation === location;
                return (
                  <Pressable
                    key={location ?? 'all-locations'}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => { onLocationChange(location); setLocationVisible(false); setLocationQuery(''); }}
                    style={[styles.locationModalOption, active && styles.locationModalOptionActive]}
                  >
                    <MaterialCommunityIcons name={active ? "radiobox-marked" : "map-marker-outline"} size={21} color={active ? "#1764D8" : "#8697AC"} />
                    <Text numberOfLines={2} style={styles.locationModalOptionText}>{location ?? 'All locations'}</Text>
                    {active ? <MaterialCommunityIcons name="check" size={17} color="#1764D8" /> : null}
                  </Pressable>
                );
              })}
              {locationSearchLoading ? <Text style={styles.noLocationText}>Searching locations...</Text> : null}
              {locationSearchError ? <Text style={styles.noLocationText}>City lookup unavailable. Showing locations from listed vehicles.</Text> : null}
              {!locationSearchLoading && matchedLocations.length === 0 && normalizedLocationQuery.length >= 2 ? <Text style={styles.noLocationText}>No matching city or PIN code in location master</Text> : null}
              {normalizedLocationQuery.length === 1 ? <Text style={styles.noLocationText}>Enter at least 2 characters to search cities or PIN codes</Text> : null}
            </ScrollView>

              </>
            ) : addLocationStep === 'method' ? (
              <View style={styles.addLocationMethod}>
                <Text style={styles.addLocationExplanation}>Where would you like to look for vehicles?</Text>
                <Pressable style={styles.addLocationPrimary} onPress={() => { setCandidateQuery(''); setAddLocationStep('search'); }}>
                  <Text style={styles.addLocationPrimaryText}>Away from my location</Text>
                </Pressable>
                <Pressable style={styles.addLocationSecondary} disabled={locating} onPress={() => {
                  setLocating(true);
                  void onUseCurrentLocation(false).then((location) => {
                    if (location) { setCandidateLocation(location); setCandidateLatLong(null); setAddLocationStep('confirm'); }
                  }).finally(() => setLocating(false));
                }}>
                  <MaterialCommunityIcons name="crosshairs-gps" size={21} color="#1764D8" />
                  <Text style={styles.currentLocationTitle}>{locating ? 'Locating...' : 'Use current location'}</Text>
                </Pressable>
              </View>
            ) : addLocationStep === 'search' ? (
              <>
                <View style={styles.locationSearch}>
                  <MaterialCommunityIcons name="magnify" size={20} color="#7D8898" />
                  <CustomerAnimatedSearchInput autoFocus value={candidateQuery} onChangeText={setCandidateQuery} placeholder="Search area, city, district or PIN" idleHints={["Search area, city, district or PIN", "Search by area or city", "Search by PIN code"]} style={styles.locationSearchInput} accessibilityLabel="Search new location" />
                  {candidateQuery ? <Pressable accessibilityLabel="Clear location search" onPress={() => setCandidateQuery('')}><MaterialCommunityIcons name="close" size={18} color="#6B7E95" /></Pressable> : null}
                </View>
                <ScrollView style={styles.locationModalOptions} keyboardShouldPersistTaps="handled">
                  {locationSearchLoading && <Text style={styles.noLocationText}>Searching places...</Text>}
                  {locationSearchError && <Text style={styles.noLocationText}>Place search unavailable. Try another city or PIN.</Text>}
                  {matchedLocations.map((location) => (
                    <Pressable key={location} style={styles.locationModalOption} onPress={() => { setCandidateLocation(location); setCandidateLatLong(null); setAddLocationStep('confirm'); }}>
                      <MaterialCommunityIcons name="map-marker-outline" size={22} color="#536477"/>
                      <Text style={styles.locationModalOptionText}>{location}</Text>
                      <MaterialCommunityIcons name="chevron-right" size={17} color="#8C9AAE"/>
                    </Pressable>
                  ))}
                  {!locationSearchLoading && matchedLocations.length === 0 && candidateQuery.trim().length >= 2 ? <Text style={styles.noLocationText}>No matching place. Try a city, district or PIN code.</Text> : null}
                </ScrollView>
              </>
            ) : (
              <View style={styles.addLocationConfirm}>
                <MaterialCommunityIcons name="map-marker-check" size={40} color="#1764D8" />
                <Text style={styles.addLocationConfirmTitle}>{candidateLocation}</Text>
                <Text style={styles.addLocationExplanation}>Review the selected area on a map, then confirm to use it for Exchange vehicle searches.</Text>
                <Pressable style={styles.addLocationSecondary} onPress={() => void showCandidateMap()}>
                  <MaterialCommunityIcons name="map-outline" size={20} color="#1764D8" />
                  <Text style={styles.currentLocationTitle}>Open location on map</Text>
                </Pressable>
                <Pressable style={styles.addLocationPrimary} onPress={confirmCandidate}>
                  <Text style={styles.addLocationPrimaryText}>Confirm location</Text>
                </Pressable>
                <Pressable onPress={() => setAddLocationStep('search')}><Text style={styles.addLocationChangeText}>Change location</Text></Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.pageHeadingRow}>
          <Text style={styles.pageTitle}>Exchange</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Planning to sell a commercial vehicle?"
            onPress={onSell}
            style={({ pressed }) => [styles.sellHeadingAction, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="truck-plus-outline" size={17} color="#164BB8" />
            <Text numberOfLines={1} ellipsizeMode="clip" style={styles.sellHeadingText}>Planning to sell a commercial vehicle</Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color="#164BB8" />
          </Pressable>
        </View>
        <View style={styles.searchFilterRow}>
          <MaterialCommunityIcons name="magnify" size={21} color="#8190A5" />
          <View style={styles.searchEntry}>
            <CustomerAnimatedSearchInput
              value={query}
              onChangeText={onQueryChange}
              placeholder="Search trucks, tippers or vehicles"
              idleHints={["Search trucks, tippers or vehicles", "Search by make or model", "Search by vehicle type"]}
              accessibilityLabel="Search exchange vehicles"
              returnKeyType="search"
              style={styles.searchInput}
            />
          </View>
          {query ? (
            <Pressable onPress={() => onQueryChange('')} hitSlop={8} accessibilityLabel="Clear search">
              <MaterialCommunityIcons name="close-circle" size={18} color="#9AA5B5" />
            </Pressable>
          ) : null}

        </View>



        <View style={styles.carouselWrap}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onTouchStart={() => setCarouselPaused(true)}
            onTouchEnd={() => setCarouselPaused(false)}
            onMomentumScrollEnd={(event) => setSlideIndex(Math.min(3, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / carouselWidth))))}
          >
            {([
              { icon: 'truck-check' as const, title: 'Buy a Vehicle', copy: 'Find verified commercial vehicles', tone: 'blue' as const, onPress: onBrowseAll },
              { icon: 'truck-plus' as const, title: 'Sell a Vehicle', copy: 'List a vehicle from your fleet', tone: 'orange' as const, onPress: onSell },
              { icon: 'chart-line' as const, title: 'Check Value', copy: 'Know approximate market value', tone: 'green' as const, onPress: onValue },
              { icon: 'clipboard-check-outline' as const, title: 'My Exchange', copy: 'Offers, listings and deals', tone: 'indigo' as const, onPress: onActivity },
            ]).map((item) => (
              <View key={item.title} style={{ width: carouselWidth }}>
                <IntentCard {...item} />
              </View>
            ))}
          </ScrollView>
          <View style={styles.carouselDots}>
            {[0, 1, 2, 3].map((index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Show action ${index + 1}`}
                onPress={() => { setSlideIndex(index); carouselRef.current?.scrollTo({ x: index * carouselWidth, animated: true }); }}
                style={[styles.carouselDot, index === slideIndex && styles.carouselDotActive]}
              />
            ))}
          </View>
        </View>

        {featured.length > 0 ? (
          <View style={styles.featuredSection}>
            <View style={styles.featuredHeading}>
              <Text style={styles.featuredHeadingText}>Featured Vehicles</Text>
              <Pressable onPress={onBrowseAll} hitSlop={8} accessibilityRole="button" accessibilityLabel="View all featured vehicles">
                <View style={styles.viewAllRow}>
                  <Text style={styles.featuredViewAll}>View all</Text>
                  <MaterialCommunityIcons name="arrow-right" size={16} color="#1455AB" />
                </View>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featureRail}>
              {featured.map((vehicle) => (
                <FeaturedVehicleCard key={vehicle.id} vehicle={vehicle} favorite={favorites.includes(vehicle.id)}
                  onFavorite={() => onFavorite(vehicle.id)} onOpen={() => onOpenVehicle(vehicle)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.segmentedStrip}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentedContent} accessibilityLabel="Vehicle category filters">
            {categories.map((item) => {
              const count = item === 'All' ? totalVehicles : vehicles.filter((vehicle) => vehicle.category === item).length;
              const selected = category === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onCategoryChange(item)}
                  style={({ pressed }) => [styles.segmentTab, selected && styles.segmentTabActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.segmentLabel, selected && styles.segmentLabelActive]}>{item} ({count})</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>{category === 'All' ? 'Vehicles for you' : category}</Text>
            <Text style={styles.sectionSubtitle}>{visibleVehicles.length} matching vehicles</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={selectedLocation ? 'Change location: ' + selectedLocation : 'All locations'} onPress={() => setLocationVisible(true)} style={styles.selectedLocationRow}>
            <MaterialCommunityIcons name="map-marker" size={16} color="#1764D8" />
            <Text numberOfLines={1} style={styles.selectedLocationText}>{selectedLocation ?? 'All locations'}</Text>
            <MaterialCommunityIcons name="chevron-down" size={15} color="#1764D8" />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickFilterRail}
        >
          <QuickFilter
            label={budget === 'All' ? 'Budget' : budget}
            active={budget !== 'All'}
            onPress={() => openFilters('Budget')}
          />
          <QuickFilter label="Make & Model" onPress={() => openFilters()} />
          <QuickFilter label={yearLabel(year)} active={yearLabel(year) !== 'Year'} onPress={() => openFilters('Year')} />
          <QuickFilter
            label={sortMode === 'Recommended' ? 'Sort' : sortMode}
            active={sortMode !== 'Recommended'}
            onPress={() => openFilters('Sort by')}
          />
        </ScrollView>

        <View style={styles.vehicleList}>
          {visibleVehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              favorite={favorites.includes(vehicle.id)}
              onOpen={() => onOpenVehicle(vehicle)}
              onFavorite={() => onFavorite(vehicle.id)}
            />
          ))}
        </View>

        {visibleVehicles.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="car-search-outline" size={28} color="#164BB8" />
            </View>
            <Text style={styles.emptyTitle}>No matching vehicles</Text>
            <Text style={styles.emptyCopy}>Try another category, budget, year or search term.</Text>
            <Pressable
              onPress={() => {
                setBudget('All');
                setYear(allYears);
                setSortMode('Recommended');
                onCategoryChange('All');
                onQueryChange('');
              }}
              style={styles.resetButton}
            >
              <Text style={styles.resetButtonText}>Clear filters</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable onPress={onBrowseAll} style={({ pressed }) => [styles.browseAllButton, pressed && styles.pressed]}>
          <Text style={styles.browseAllText}>Browse all vehicles</Text>
          <MaterialCommunityIcons name="arrow-right" size={17} color="#FFFFFF" />
        </Pressable>

      </ScrollView>

      <View pointerEvents="box-none" style={styles.floatingSortContainer}>
        <Pressable accessibilityRole="button" accessibilityLabel="Sort by" onPress={() => openFilters('Sort by')} style={({ pressed }) => [styles.floatingSortButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="swap-vertical" size={19} color="#142441" />
          <Text style={styles.floatingSortText}>Sort by</Text>
        </Pressable>
      </View>

      <FilterSheet
        visible={filterVisible}
        category={category}
        budget={budget}
        year={year}
        initialTab={filterTab}
        sortMode={sortMode}
        onClose={() => setFilterVisible(false)}
        onApply={(next) => { onCategoryChange(next.category); setBudget(next.budget); setYear(next.year); setSortMode(next.sortMode); setFilterVisible(false); }}
      />
    </>
  );
}

function SectionHeader({ title, action }: { title: string; action?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

function IntentCard({
  icon,
  title,
  copy,
  tone,
  onPress,
}: {
  icon: 'truck-check' | 'truck-plus' | 'chart-line' | 'clipboard-check-outline';
  title: string;
  copy: string;
  tone: 'blue' | 'orange' | 'green' | 'indigo';
  onPress: () => void;
}) {
  const toneStyle = tone === 'orange'
    ? styles.intentOrange
    : tone === 'green'
      ? styles.intentGreen
      : tone === 'indigo'
        ? styles.intentIndigo
        : styles.intentBlue;
  const iconColor = tone === 'orange' ? '#C56A12' : tone === 'green' ? '#0D7C58' : tone === 'indigo' ? '#4B4FB8' : '#164BB8';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.intentCard, toneStyle, pressed && styles.pressed]}>
      <View style={styles.intentTop}>
        <View style={styles.intentIconBadge}><MaterialCommunityIcons name={icon} size={30} color={iconColor} /></View>
        <MaterialCommunityIcons name="chevron-right" size={18} color={iconColor} />
      </View>
      <Text style={styles.intentTitle}>{title}</Text>
      <Text style={styles.intentCopy}>{copy}</Text>
    </Pressable>
  );
}

function FeaturedVehicleCard({
  vehicle,
  favorite,
  onOpen,
  onFavorite,
}: {
  vehicle: ExchangeHomeVehicle;
  favorite: boolean;
  onOpen: () => void;
  onFavorite: () => void;
}) {
  const trust = sellerTrustLabel(vehicle);
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.featureCard, pressed && styles.pressed]}>
      <View style={styles.featureImageWrap}>
        <Image source={vehicle.image} resizeMode="cover" style={styles.featureImage} />
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            onFavorite();
          }}
          style={styles.favoriteFloat}
        >
          <MaterialCommunityIcons name={favorite ? 'heart' : 'heart-outline'} size={18} color={favorite ? '#D7385E' : '#243349'} />
        </Pressable>
      </View>
      <View style={styles.featureBody}>
        <Text numberOfLines={1} style={styles.featureTitle}>{vehicle.year ? `${vehicle.year} ` : ''}{vehicle.title}</Text>
        <View style={styles.featureMetaRow}>
          <MaterialCommunityIcons name="speedometer" size={15} color="#8091AB" /><Text style={styles.featureMeta}>{formatKm(vehicle.km)}</Text>
          <Text style={styles.featureMeta}>·</Text><MaterialCommunityIcons name="gas-station" size={15} color="#8091AB" /><Text style={styles.featureMeta}>{vehicle.fuel}</Text>
          {vehicle.verified ? <><Text style={styles.featureMeta}>·</Text><MaterialCommunityIcons name="check-decagram" size={15} color="#2674DB" /><Text style={styles.featureMeta}>Ownership verified</Text></> : null}
        </View>
        <Text style={styles.featurePrice}>{formatCurrency(vehicle.askingPrice)}</Text>
        <View style={styles.featureFoot}>
          {trust ? <View style={styles.verifiedPill}><MaterialCommunityIcons name="shield-check" size={16} color="#087E69" /><Text style={styles.verifiedPillText}>Verified</Text></View> : null}
          <View style={styles.offerPill}><MaterialCommunityIcons name="tag-outline" size={15} color="#2565B5" /><Text style={styles.offerPillText}>{priceSignal(vehicle)}</Text></View>
        </View>
      </View>
    </Pressable>
  );
}

function VehicleCard({
  vehicle,
  favorite,
  onOpen,
  onFavorite,
}: {
  vehicle: ExchangeHomeVehicle;
  favorite: boolean;
  onOpen: () => void;
  onFavorite: () => void;
}) {
  const trust = sellerTrustLabel(vehicle);
  const hasAuction = vehicle.bids > 0;

  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.vehicleCard, pressed && styles.pressed]}>
      <View style={styles.vehicleImageWrap}>
        <Image source={vehicle.image} resizeMode="contain" style={styles.vehicleImage} />
        {vehicle.inspected ? (
          <View style={styles.inspectedPill}>
            <MaterialCommunityIcons name="shield-check" size={11} color="#0D7C58" />
            <Text style={styles.inspectedText}>INSPECTED</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.vehicleBody}>
        <View style={styles.vehicleTitleRow}>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.vehicleTitle}>{vehicle.year ? `${vehicle.year} ` : ''}{vehicle.title}</Text>
            <Text style={styles.vehicleMeta}>{formatKm(vehicle.km)} • {vehicle.fuel} • {vehicle.ownership}</Text>
          </View>
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onFavorite();
            }}
            hitSlop={8}
          >
            <MaterialCommunityIcons name={favorite ? 'heart' : 'heart-outline'} size={20} color={favorite ? '#D7385E' : '#8B97A7'} />
          </Pressable>
        </View>
        <View style={styles.locationLine}>
          <MaterialCommunityIcons name="map-marker-outline" size={13} color="#7B8797" />
          <Text numberOfLines={1} style={styles.locationLineText}>{vehicle.location}</Text>
        </View>
        <View style={styles.vehiclePriceRow}>
          <View>
            <Text style={styles.askingLabel}>ASKING PRICE</Text>
            <Text style={styles.vehiclePrice}>{formatCurrency(vehicle.askingPrice)}</Text>
          </View>
          <View style={styles.pricePill}><Text style={styles.pricePillText}>{priceSignal(vehicle)}</Text></View>
        </View>
        <View style={styles.vehicleFooter}>
          <Text numberOfLines={1} style={styles.vehicleTrust}>{trust ? `✓ ${trust}` : 'Vehicle details available'}</Text>
          {vehicle.sellingMode === 'managed_auction' ? (
            <View style={styles.bidContext}>
              <MaterialCommunityIcons name="gavel" size={12} color="#C56A12" />
              <Text style={styles.bidContextText}>{vehicle.bids ? `${vehicle.bids} bids • ${vehicle.ending}` : `Auction • ${vehicle.ending}`}</Text>
            </View>
          ) : vehicle.sellingMode === 'open_bidding' && hasAuction ? (
            <View style={styles.bidContext}>
              <MaterialCommunityIcons name="handshake-outline" size={12} color="#C56A12" />
              <Text style={styles.bidContextText}>{vehicle.bids} offers</Text>
            </View>
          ) : (
            <Text style={styles.viewText}>{vehicle.sellingMode === 'fixed_price' ? 'Request details' : 'View details'}</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function QuickFilter({
  label,
  active = false,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.quickFilter, active && styles.quickFilterActive]}>
      <Text style={[styles.quickFilterText, active && styles.quickFilterTextActive]}>{label}</Text>
      <MaterialCommunityIcons name="chevron-down" size={14} color={active ? '#164BB8' : '#657286'} />
    </Pressable>
  );
}

type FilterSelection = { category: ExchangeHomeCategory; budget: BudgetFilter; year: YearRange; sortMode: SortMode };
const defaultFilters: FilterSelection = { category: 'All', budget: 'All', year: allYears, sortMode: 'Recommended' };
const filterTabs = [
  { label: 'Category', icon: 'truck-outline' },
  { label: 'Budget', icon: 'wallet-outline' },
  { label: 'Year', icon: 'calendar' },
  { label: 'Sort by', icon: 'sort' },
] as const;
const sorts: SortMode[] = ['Recommended', 'Price low', 'Price high', 'Newest'];

function FilterSheet({ visible, initialTab, category, budget, year, sortMode, onClose, onApply }: FilterSelection & {
  visible: boolean;
  initialTab: FilterTab;
  onClose: () => void;
  onApply: (filters: FilterSelection) => void;
}) {
  const [tab, setTab] = useState<FilterTab>(initialTab);
  const [draft, setDraft] = useState<FilterSelection>({ category, budget, year, sortMode });
  const [yearPicker, setYearPicker] = useState<'from' | 'to' | null>(null);
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(() => Array.from({ length: currentYear - 1899 }, (_, index) => currentYear - index), [currentYear]);
  const invalidRange = draft.year.from !== null && draft.year.to !== null && draft.year.from > draft.year.to;
  useEffect(() => {
    if (visible) { setTab(initialTab); setDraft({ category, budget, year, sortMode }); setYearPicker(null); }
  }, [visible, initialTab, category, budget, year, sortMode]);
  const presets = [{ label: 'All Years', range: allYears }, ...[3, 5, 10].map(count => ({ label: 'Last ' + count + ' Years', range: { from: currentYear - count + 1, to: currentYear } }))];
  function option(label: string, selected: boolean, onPress: () => void, icon?: ComponentProps<typeof MaterialCommunityIcons>['name']) {
    return (
      <Pressable key={label} accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.filterRadioRow, selected && styles.filterRadioRowActive]}>
        <MaterialCommunityIcons name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={23} color={selected ? '#164BB8' : '#9CA5B2'} />
        {icon ? <MaterialCommunityIcons name={icon} size={19} color={selected ? '#164BB8' : '#667387'} /> : null}
        <Text style={[styles.filterRadioText, selected && styles.optionTextActive]}>{label}</Text>
      </Pressable>
    );
  }
  const section = filterTabs.find(item => item.label === tab)!;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={yearPicker ? () => setYearPicker(null) : onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={styles.sheetDismiss} onPress={onClose} accessibilityLabel="Close filters" />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Sort by</Text>
            <Pressable accessibilityLabel="Close filters" onPress={onClose} style={styles.sheetClose}>
              <MaterialCommunityIcons name="close" size={22} color="#596579" />
            </Pressable>
          </View>
          <View style={styles.filterTabRow}>
            {filterTabs.map(item => (
              <Pressable key={item.label} accessibilityRole="tab" accessibilityState={{ selected: tab === item.label }} onPress={() => { setTab(item.label); setYearPicker(null); }} style={[styles.filterTab, tab === item.label && styles.optionChipActive]}>
                <MaterialCommunityIcons name={item.icon} size={19} color={tab === item.label ? '#164BB8' : '#536176'} />
                <Text numberOfLines={1} style={[styles.filterTabText, tab === item.label && styles.optionTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView style={styles.filterOptionsScroll} contentContainerStyle={styles.filterOptionsContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.filterSectionHeading}>
              <MaterialCommunityIcons name={section.icon} size={23} color="#142441" />
              <Text style={styles.filterSectionTitle}>{tab === 'Category' ? 'Vehicle Category' : tab === 'Budget' ? 'Vehicle Budget' : tab === 'Year' ? 'Manufacturing Year' : 'Sort Vehicles'}</Text>
            </View>
            {tab === 'Category' && categories.map(item => option(item === 'All' ? 'All Vehicles' : item, draft.category === item, () => setDraft(previous => ({ ...previous, category: item })), categoryIcon(item)))}
            {tab === 'Budget' && budgets.map(item => option(item === 'All' ? 'Any budget' : item, draft.budget === item, () => setDraft(previous => ({ ...previous, budget: item }))))}
            {tab === 'Sort by' && sorts.map(item => option(item, draft.sortMode === item, () => setDraft(previous => ({ ...previous, sortMode: item }))))}
            {tab === 'Year' && <>
              <View style={styles.yearPresetGrid}>
                {presets.map(item => {
                  const selected = draft.year.from === item.range.from && draft.year.to === item.range.to;
                  return <Pressable key={item.label} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { setDraft(previous => ({ ...previous, year: item.range })); setYearPicker(null); }} style={[styles.yearPreset, selected && styles.optionChipActive]}><Text style={[styles.filterTabText, selected && styles.optionTextActive]}>{item.label}</Text></Pressable>;
                })}
              </View>
              <View style={styles.yearFields}>
                {(['from', 'to'] as const).map(bound => <View key={bound} style={styles.yearField}>
                  <Text style={styles.yearFieldLabel}>{bound === 'from' ? 'From Year' : 'To Year'}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={bound === 'from' ? 'Select from year' : 'Select to year'} accessibilityState={{ expanded: yearPicker === bound }} onPress={() => setYearPicker(previous => previous === bound ? null : bound)} style={styles.yearSelect}>
                    <Text style={styles.filterRadioText}>{draft.year[bound] ?? 'Select year'}</Text>
                    <MaterialCommunityIcons name="calendar" size={19} color="#164BB8" />
                  </Pressable>
                </View>)}
              </View>
              {yearPicker && <View style={styles.yearPickerPanel}>
                <View style={styles.yearPickerHeader}><Text style={styles.filterSectionTitle}>{yearPicker === 'from' ? 'From Year' : 'To Year'}</Text><Pressable accessibilityLabel="Close year selector" onPress={() => setYearPicker(null)}><MaterialCommunityIcons name="close" size={22} color="#596579" /></Pressable></View>
                <ScrollView nestedScrollEnabled style={styles.yearPickerScroll} keyboardShouldPersistTaps="handled">
                  {[null, ...yearOptions].map(value => option(value === null ? 'Any year' : String(value), draft.year[yearPicker] === value, () => { const bound = yearPicker; setDraft(previous => ({ ...previous, year: { ...previous.year, [bound]: value } })); setYearPicker(null); }))}
                </ScrollView>
              </View>}
              {invalidRange && <Text accessibilityRole="alert" style={styles.yearError}>To Year must not be earlier than From Year.</Text>}
            </>}
          </ScrollView>
          <View style={styles.filterFooter}>
            <Pressable accessibilityRole="button" onPress={() => { setDraft(defaultFilters); setYearPicker(null); }} style={styles.filterReset}>
              <MaterialCommunityIcons name="restore" size={21} color="#142441" /><Text style={styles.filterResetText}>Reset Filters</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: invalidRange }} disabled={invalidRange} onPress={() => onApply(draft)} style={[styles.filterApply, invalidRange && { opacity: 0.5 }]}>
              <MaterialCommunityIcons name="filter-outline" size={21} color="#FFFFFF" /><Text style={styles.showButtonText}>Apply Filter</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 92, backgroundColor: '#F8FAFD' },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },

  pageHeadingRow: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pageTitle: { flexShrink: 0, color: '#0A2146', fontSize: 19, fontWeight: '900' },
  sellHeadingAction: { flexGrow: 0, flexShrink: 1, minWidth: 0, minHeight: 35, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 22, borderWidth: 1, borderColor: '#C2D9FA', backgroundColor: '#E7F1FF' },
  sellHeadingText: { flexShrink: 1, textAlign: 'right', fontSize: 9, lineHeight: 12, color: '#164BB8', fontWeight: '800' },
  selectedLocationRow: { flexShrink: 1, minWidth: 0, maxWidth: '48%', minHeight: 34, borderRadius: 17, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE2E9' },
  selectedLocationText: { flexShrink: 1, minWidth: 0, color: '#123F8F', fontSize: 12, fontWeight: '800' },
  addNewLocationButton: { marginTop: 10, minHeight: 49, backgroundColor: '#EDF6FF', borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  addLocationMethod: { gap: 16, paddingTop: 14 },
  addLocationExplanation: { color: '#66788E', fontSize: 12, lineHeight: 19 },
  addLocationPrimary: { backgroundColor: '#2068ED', borderRadius: 13, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  addLocationPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  addLocationSecondary: { minHeight: 49, borderRadius: 13, borderColor: '#1764D8', borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  addLocationConfirm: { alignItems: 'center', paddingTop: 20, gap: 15 },
  addLocationConfirmTitle: { color: '#15253D', fontSize: 17, fontWeight: '800', textAlign: 'center' },
  addLocationChangeText: { color: '#1764D8', fontSize: 12, fontWeight: '800', padding: 10 },
  locationSheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(9,22,46,0.52)' },
  locationSheetDismiss: { flex: 1 },
  locationSheet: { maxHeight: '82%', minHeight: '57%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36 },
  locationSheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 3, backgroundColor: '#E0E5EC', marginBottom: 14 },
  locationModalHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  locationModalTitle: { color: '#15253D', fontSize: 18, fontWeight: '900' },
  locationSearch: { height: 49, borderRadius: 16, borderColor: '#C9D2DF', borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  locationSearchInput: { flex: 1, minWidth: 0, fontSize: 13, color: '#172C49' },
  currentLocationButton: { marginTop: 18, backgroundColor: '#EDF6FF', borderRadius: 14, paddingHorizontal: 12, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 10 },
  currentLocationTitle: { color: '#1764D8', fontSize: 13, fontWeight: '800' },
  currentLocationCopy: { color: '#6C7B8F', fontSize: 10, marginTop: 3 },
  availableLocationsTitle: { color: '#79818D', fontSize: 12, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  locationModalOptions: { flexGrow: 0 },
  locationModalOption: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: '#F0F3F7', paddingHorizontal: 8 },
  locationModalOptionActive: { backgroundColor: '#EDF4FF' },
  locationModalOptionText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#203956' },
  noLocationText: { padding: 16, fontSize: 12, color: '#78869B' },
  searchFilterRow: { marginTop: 14, minHeight: 48, borderRadius: 13, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8F9FC', borderWidth: 1, borderColor: '#E2E7F0' },
  searchEntry: { flex: 1, height: 46, minWidth: 0, justifyContent: 'center' },
  searchInput: { width: '100%', height: 46, paddingVertical: 0, color: '#10213D', fontSize: 12, fontWeight: '600' },
  locationIndicator: { width: 30, height: 42, alignItems: 'center', justifyContent: 'center' },
  segmentedStrip: { marginTop: 9, backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#DEE5F0', overflow: 'hidden' },
  segmentedContent: { alignItems: 'stretch', minHeight: 47 },
  segmentTab: { minHeight: 47, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: 'transparent', justifyContent: 'center', alignItems: 'center' },
  segmentTabActive: { backgroundColor: '#EDF4FF', borderBottomColor: '#164B99' },
  segmentLabel: { color: '#69758A', fontSize: 11, fontWeight: '700' },
  segmentLabelActive: { color: '#163E79', fontWeight: '800' },
  sectionHeader: { marginTop: 26, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: '#0A2146', fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { marginTop: 2, color: '#8290A3', fontSize: 8.8, fontWeight: '700' },
  sectionAction: { color: '#1455AB', fontSize: 12, fontWeight: '800' },

  featuredSection: { marginTop: 24, marginHorizontal: -18, borderRadius: 16, backgroundColor: '#FFFFFF', paddingVertical: 14, borderWidth: 1, borderColor: '#E2E7F0', overflow: 'hidden' },
  featuredHeading: { paddingHorizontal: 14, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#E2E7F0', marginBottom: 12 },
  featuredHeadingText: { fontSize: 16, fontWeight: '900', color: '#0A2146' },
  featuredViewAll: { fontSize: 11, fontWeight: '800', color: '#1455AB' },
  carouselWrap: { marginTop: 18 },
  carouselDots: { marginTop: 10, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  carouselDot: { width: 7, height: 5, borderRadius: 4, backgroundColor: '#CCD5E5' },
  carouselDotActive: { width: 22, backgroundColor: '#164BB8' },
  intentCard: { minHeight: 112, borderRadius: 15, padding: 14, borderWidth: 1 },
  intentBlue: { backgroundColor: '#EEF4FF', borderColor: '#D8E5FB' },
  intentOrange: { backgroundColor: '#FFF5E9', borderColor: '#F4E4CD' },
  intentGreen: { backgroundColor: '#ECF8F3', borderColor: '#D4ECE2' },
  intentIndigo: { backgroundColor: '#F0F0FC', borderColor: '#DDDDF6' },
  intentTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  intentTitle: { marginTop: 11, color: '#0F1D33', fontSize: 12.5, fontWeight: '900' },
  intentCopy: { marginTop: 4, color: '#69768A', fontSize: 10, lineHeight: 14, fontWeight: '600' },

  featureRail: { paddingHorizontal: 12, gap: 12 },
  featureCard: { width: 330, overflow: 'hidden', borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE7F0' },
  featureImageWrap: { height: 180, margin: 9, borderRadius: 10, overflow: 'hidden', backgroundColor: '#EDF1F6' },
  featureImage: { width: '100%', height: '100%' },
  favoriteFloat: { position: 'absolute', right: 9, top: 9, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  featureBody: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 },
  featureTitle: { color: '#0F1D33', fontSize: 14, fontWeight: '900' },
  featureMeta: { color: '#788598', fontSize: 10, fontWeight: '700' },
  featurePrice: { marginTop: 12, color: '#0B2145', fontSize: 21, fontWeight: '900' },
  featureFoot: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' },
  pricePill: { minHeight: 22, borderRadius: 11, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F6EE' },
  pricePillText: { color: '#0D7C58', fontSize: 7.8, fontWeight: '900' },
  trustText: { flex: 1, color: '#687588', textAlign: 'right', fontSize: 7.6, fontWeight: '800' },

  listHeader: { marginTop: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  floatingSortContainer: { position: 'absolute', left: 0, right: 0, bottom: 14, alignItems: 'center', zIndex: 10 },
  floatingSortButton: { minHeight: 48, paddingHorizontal: 22, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#F0EBFF', shadowColor: '#30246C', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  floatingSortText: { color: '#142441', fontSize: 13, fontWeight: '800' },
  quickFilterRail: { marginTop: 10, paddingRight: 14, gap: 7 },
  quickFilter: { height: 34, borderRadius: 17, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE2E9' },
  quickFilterActive: { backgroundColor: '#EEF4FF', borderColor: '#B9CFF4' },
  quickFilterText: { color: '#657286', fontSize: 8.8, fontWeight: '800' },
  quickFilterTextActive: { color: '#164BB8', fontWeight: '900' },

  vehicleList: { marginTop: 11, gap: 10 },
  vehicleCard: { overflow: 'hidden', borderRadius: 19, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E0E5EC' },
  vehicleImageWrap: { height: 176, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F4F7' },
  vehicleImage: { width: '88%', height: '84%' },
  inspectedPill: { position: 'absolute', left: 10, top: 10, height: 24, borderRadius: 12, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E6F6EE' },
  inspectedText: { color: '#0D7C58', fontSize: 7.2, fontWeight: '900', letterSpacing: 0.3 },
  vehicleBody: { padding: 13 },
  vehicleTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  vehicleTitle: { color: '#0F1D33', fontSize: 13.2, fontWeight: '900' },
  vehicleMeta: { marginTop: 4, color: '#758295', fontSize: 8.8, fontWeight: '700' },
  locationLine: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationLineText: { flex: 1, color: '#7B8797', fontSize: 8.5, fontWeight: '700' },
  vehiclePriceRow: { marginTop: 12, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  askingLabel: { color: '#8A96A7', fontSize: 7.2, fontWeight: '900', letterSpacing: 0.5 },
  vehiclePrice: { marginTop: 2, color: '#0F1D33', fontSize: 17, fontWeight: '900' },
  vehicleFooter: { marginTop: 11, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF1F4', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  vehicleTrust: { flex: 1, color: '#667387', fontSize: 8.2, fontWeight: '800' },
  bidContext: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bidContextText: { color: '#C56A12', fontSize: 7.9, fontWeight: '900' },
  viewText: { color: '#164BB8', fontSize: 8.5, fontWeight: '900' },

  emptyState: { marginTop: 18, borderRadius: 19, padding: 24, alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E0E5EC' },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF4FF' },
  emptyTitle: { marginTop: 10, color: '#0F1D33', fontSize: 13, fontWeight: '900' },
  emptyCopy: { marginTop: 4, color: '#7D899B', fontSize: 9.3, fontWeight: '700' },
  resetButton: { marginTop: 12, height: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#164BB8' },
  resetButtonText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },

  browseAllButton: { marginTop: 14, height: 48, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#164BB8' },
  browseAllText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },

  sellBanner: { marginTop: 18, borderRadius: 19, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#EEF4FF', borderWidth: 1, borderColor: '#D8E5FB' },
  sellBannerIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  sellBannerTitle: { color: '#0F1D33', fontSize: 10.5, fontWeight: '900' },
  sellBannerCopy: { marginTop: 3, color: '#687589', fontSize: 8.4, lineHeight: 11.5, fontWeight: '700' },

  viewAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  intentIconBadge: { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.42)', alignItems: 'center', justifyContent: 'center' },
  featureMetaRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  verifiedPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 28, borderRadius: 15, backgroundColor: '#DCF5ED' },
  verifiedPillText: { color: '#087E69', fontSize: 10, fontWeight: '800' },
  offerPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 28, borderRadius: 15, backgroundColor: '#E8F1FF' },
  offerPillText: { color: '#2565B5', fontSize: 10, fontWeight: '800' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,16,29,0.45)' },
  sheetDismiss: { flex: 1 },
  filterOptionsScroll: { flexGrow: 0, flexShrink: 1 },
  filterOptionsContent: { paddingTop: 18, paddingBottom: 12, gap: 8 },
  filterTabRow: { flexDirection: 'row', gap: 5, borderTopWidth: 1, borderTopColor: '#E1E6ED', paddingTop: 12, marginTop: 12 },
  filterTab: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D7DCE5', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 2 },
  filterTabText: { color: '#34435A', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  filterSectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 8 },
  filterSectionTitle: { fontSize: 15, color: '#142441', fontWeight: '900' },
  filterRadioRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 13, borderWidth: 1, borderColor: '#E2E6EC', paddingHorizontal: 12, backgroundColor: '#FFFFFF' },
  filterRadioRowActive: { backgroundColor: '#E7F0FF', borderColor: '#A5BFE9' },
  filterRadioText: { flexShrink: 1, color: '#142441', fontSize: 13, fontWeight: '700' },
  yearPresetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  yearPreset: { width: '48%', flexGrow: 1, minHeight: 40, borderRadius: 11, borderWidth: 1, borderColor: '#D7DCE5', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  yearFields: { flexDirection: 'row', gap: 10, marginTop: 8 },
  yearField: { flex: 1, minWidth: 0, gap: 7 },
  yearFieldLabel: { color: '#667387', fontSize: 12, fontWeight: '700' },
  yearSelect: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, gap: 4, borderRadius: 12, borderWidth: 1, borderColor: '#D7DCE5' },
  yearPickerPanel: { borderWidth: 1, borderColor: '#D7DCE5', borderRadius: 12, padding: 9, gap: 8 },
  yearPickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  yearPickerScroll: { maxHeight: 180 },
  yearError: { fontSize: 11, color: '#A43B49', fontWeight: '700' },
  filterFooter: { flexDirection: 'row', gap: 9, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E1E6ED' },
  filterReset: { flex: 1, minHeight: 49, borderRadius: 25, borderWidth: 1, borderColor: '#CAD1DB', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 },
  filterResetText: { color: '#142441', fontSize: 11, fontWeight: '900' },
  filterApply: { flex: 1.5, minHeight: 49, borderRadius: 25, backgroundColor: '#164BB8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  sheet: { maxHeight: '90%', paddingHorizontal: 16, paddingTop: 9, paddingBottom: 24, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFFFF' },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CAD1DB', marginBottom: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { color: '#0F1D33', fontSize: 18, fontWeight: '900' },
  sheetClose: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F5F8' },
  filterLabel: { marginTop: 18, marginBottom: 9, color: '#435168', fontSize: 10, fontWeight: '900' },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  optionChip: { minHeight: 36, borderRadius: 10, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#F7F8FA', borderWidth: 1, borderColor: '#E1E6ED' },
  optionChipActive: { backgroundColor: '#EEF4FF', borderColor: '#9DBBEA' },
  optionText: { color: '#667387', fontSize: 8.8, fontWeight: '800' },
  optionTextActive: { color: '#164BB8', fontWeight: '900' },
  showButton: { marginTop: 22, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#164BB8' },
  showButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
});

export default ExchangeMarketplaceHome;
