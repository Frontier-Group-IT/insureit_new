import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const screenPath = path.join(root, 'apps/mobile-app/app/customer/exchange.tsx');
const detailPath = path.join(root, 'apps/mobile-app/app/customer/exchange/[listingId].tsx');
const searchPath = path.join(root, 'apps/mobile-app/app/customer/exchange/search.tsx');
const healthPath = path.join(root, 'apps/mobile-app/app/customer/exchange/health.tsx');
const comparePath = path.join(root, 'apps/mobile-app/app/customer/exchange/compare.tsx');
const financePath = path.join(root, 'apps/mobile-app/app/customer/exchange/finance.tsx');
const addVehiclePath = path.join(root, 'apps/mobile-app/app/customer/add-vehicle.tsx');
const dealPath = path.join(root, 'apps/mobile-app/app/customer/exchange/deal.tsx');
const homePath = path.join(root, 'apps/mobile-app/components/exchange/ExchangeMarketplaceHome.tsx');
const sellPath = path.join(root, 'apps/mobile-app/components/exchange/ExchangeSellJourney.tsx');
const activityPath = path.join(root, 'apps/mobile-app/components/exchange/ExchangeActivityCenter.tsx');
const offerReviewPath = path.join(root, 'apps/mobile-app/components/exchange/ExchangeOfferReviewSheet.tsx');
const servicePath = path.join(root, 'apps/mobile-app/lib/exchange.ts');
const migrationPath = path.join(root, 'supabase/migrations/20261007125600_customer_exchange_selling_modes.sql');

const screen = fs.readFileSync(screenPath, 'utf8');
const detail = fs.readFileSync(detailPath, 'utf8');
const search = fs.readFileSync(searchPath, 'utf8');
const health = fs.readFileSync(healthPath, 'utf8');
const compare = fs.readFileSync(comparePath, 'utf8');
const finance = fs.readFileSync(financePath, 'utf8');
const addVehicle = fs.readFileSync(addVehiclePath, 'utf8');
const deal = fs.readFileSync(dealPath, 'utf8');
const home = fs.readFileSync(homePath, 'utf8');
const sell = fs.readFileSync(sellPath, 'utf8');
const activity = fs.readFileSync(activityPath, 'utf8');
const offerReview = fs.readFileSync(offerReviewPath, 'utf8');
const service = fs.readFileSync(servicePath, 'utf8');
const migration = fs.readFileSync(migrationPath, 'utf8');
const appSource = [screen, detail, search, health, deal, home, sell, activity, offerReview].join('\n');
const locationContracts = [
  [home, "from('india_locations')", 'independent India location master lookup'],
  [home, "ilike('search_text'", 'city district state PIN search'],
  [home, "locationSearchLoading", 'debounced location search loading feedback'],
  [screen, "setSelectedLocation(selected)", 'GPS city selection independent of inventory'],
  [screen, "listingCity === desiredCity", 'city match tolerates state abbreviation differences'],
];
for (const [source, needle, label] of locationContracts) {
  if (!source.includes(needle)) throw new Error('Customer Exchange missing ' + label);
}
if (screen.includes("Alert.alert('No nearby listings'")) throw new Error('GPS must not require active listing in exact current city');


const requiredAppContracts = [
  'getSelectedCustomerContext',
  'getExchangeMarketplaceFeed',
  'getExchangeSellableVehicles',
  'getExchangeActivity',
  'toggleExchangeFavorite',
  'placeExchangeBid',
  'requestExchangeContact',
  'saveExchangeListingDraft',
  'submitExchangeListing',
  'getExchangeSellerBidBook',
  'acceptExchangeLeadingBid',
  'respondExchangeContactRequest',
  'confirmExchangeDeal',
  'uploadExchangePhoto',
  'requestMediaLibraryPermissionsAsync',
  'requestCameraPermissionsAsync',
  'launchImageLibraryAsync',
  'launchCameraAsync',
  'Submit for review',
];

for (const contract of requiredAppContracts) {
  if (!appSource.includes(contract)) {
    throw new Error(`Customer Exchange live-backend contract missing: ${contract}`);
  }
}

const requiredArchitectureContracts = [
  [screen, 'ExchangeMarketplaceHome', 'marketplace home component'],
  [screen, 'ExchangeSellJourney', 'guided seller component'],
  [screen, 'overall_condition', 'seller condition persistence'],
  [screen, 'seller_declared', 'seller declaration persistence'],
  [screen, 'ExchangeActivityCenter', 'My Exchange transaction center'],
  [screen, 'ExchangeOfferReviewSheet', 'seller offer review sheet'],
  [offerReview, 'Accept best offer', 'private-offer acceptance UX'],
  [offerReview, 'Reject offer', 'private-offer rejection UX'],
  [activity, 'WITHDRAW', 'buyer private-offer withdrawal UX'],
  [offerReview, 'Accept leading bid', 'managed-auction acceptance UX'],
  [activity, "'buying'", 'Buying activity tab'],
  [activity, "'selling'", 'Selling activity tab'],
  [activity, "'saved'", 'Saved activity tab'],
  [activity, "'deals'", 'Deals activity tab'],
  [screen, "/customer/exchange/search", 'dedicated inventory search route'],
  [search, 'getExchangeMarketplaceFeed', 'search live marketplace feed'],
  [search, 'toggleExchangeFavorite', 'search favorite action'],
  [search, "/customer/exchange/[listingId]", 'search detail navigation'],
  [detail, "/customer/exchange/health", 'vehicle health report navigation'],
  [health, 'getExchangeListingDetail', 'health report authoritative RPC'],
  [health, 'AuthBridge verification', 'health report verification source'],
  [health, 'Challan data is not currently connected', 'health report unsupported-data disclosure'],
  [search, "/customer/exchange/compare", 'comparison navigation from search'],
  [compare, 'getExchangeMarketplaceFeed', 'comparison live marketplace data'],
  [compare, 'getExchangeListingDetail', 'comparison authoritative detail data'],
  [compare, 'Commercial specifications', 'commercial comparison section'],
  [compare, 'Health & compliance', 'health comparison section'],
  [detail, "/customer/exchange/finance", 'finance estimator navigation'],
  [finance, 'calculateEmi', 'EMI calculation'],
  [finance, 'This is a mathematical estimate only', 'finance estimate disclaimer'],
  [finance, 'Finance enquiry is not connected yet', 'finance integration limitation'],
  [activity, 'onOpenDeal', 'My Exchange deal navigation'],
  [screen, "/customer/exchange/deal", 'deal lifecycle route'],
  [deal, 'getExchangeDealDetail', 'participant deal detail load'],
  [deal, 'confirmExchangeDeal', 'buyer deal confirmation'],
  [deal, 'RC transfer complete', 'deal lifecycle milestone'],
  [screen, "/customer/exchange/[listingId]", 'dedicated vehicle detail route'],
  [detail, 'placeExchangeBid', 'detail transaction action'],
  [detail, 'requestExchangeContact', 'detail managed-contact action'],
  [detail, 'getExchangeMarketplaceFeed', 'detail live listing load'],
  [detail, 'getExchangeListingDetail', 'authoritative vehicle health detail'],
  [detail, 'galleryPhotos', 'private multi-photo gallery'],
  [service, 'signedMedia', 'signed private gallery media'],
  [detail, 'selling_mode', 'detail selling-mode behavior'],
  [sell, 'fixed_price', 'fixed-price seller mode'],
  [sell, 'open_bidding', 'open-offer seller mode'],
  [sell, 'managed_auction', 'managed-auction seller mode'],
  [sell, 'Seller-declared condition', 'seller condition disclosure'],
  [sell, 'Hydraulic condition', 'construction hydraulic condition'],
  [sell, 'Tap for Camera / Gallery', 'guided camera/gallery photo UX'],
  [sell, 'Add another vehicle', 'seller Add Vehicle entry'],
  [screen, "/customer/add-vehicle", 'seller routing to existing fleet onboarding'],
  [addVehicle, 'fromExchange', 'Add Vehicle Exchange return flag'],
  [addVehicle, "/customer/exchange", 'return to Exchange after vehicle onboarding'],
];

for (const [source, contract, label] of requiredArchitectureContracts) {
  if (!source.includes(contract)) {
    throw new Error(`Customer Exchange architecture contract missing (${label}): ${contract}`);
  }
}

const forbiddenAppContracts = [
  'const marketplaceSeed',
  'ex-1001',
  'demo bid',
  'First-draft preview',
  'sample marketplace',
];

for (const contract of forbiddenAppContracts) {
  if (appSource.includes(contract)) {
    throw new Error(`Customer Exchange still contains local-preview contract: ${contract}`);
  }
}

const requiredServiceContracts = [
  'exchange_marketplace_feed',
  'exchange_listing_detail',
  'exchange_deal_detail',
  'exchange_withdraw_offer',
  'exchange_reject_leading_offer',
  'p_selling_mode',
  'exchange_my_sellable_vehicles',
  'exchange_upsert_listing_draft',
  'exchange_submit_listing',
  'exchange_toggle_favorite',
  'exchange_place_bid',
  'exchange_request_contact',
  'exchange_respond_contact_request',
  'exchange_accept_leading_bid',
  'exchange_confirm_deal',
  'exchange_my_activity',
  'exchange_seller_bid_book',
  'exchange_register_listing_media',
  ".from('exchange-media')",
];

for (const contract of requiredServiceContracts) {
  if (!service.includes(contract)) {
    throw new Error(`Exchange service contract missing: ${contract}`);
  }
}

if (!migration.includes('exchange_listing_media')) {
  throw new Error('Exchange migration contract missing: exchange_listing_media');
}

console.log('Customer Exchange live-backend regression contract passed.');

const sellHeadingStyle = home.match(/sellHeadingAction:\s*\{([^}]+)\}/)?.[1] ?? '';
if (!sellHeadingStyle.includes('flexGrow: 0') || !sellHeadingStyle.includes('flexShrink: 1') || /\bflex:\s*1\b/.test(sellHeadingStyle)) throw new Error('Exchange sell heading badge must fit its content without stretching');
if (!/onPress=\{onSell\}[\s\S]*?name="truck-plus-outline"[\s\S]*?Sell Commercial Vehicle<\/Text>[\s\S]*?name="chevron-right"[\s\S]*?<\/Pressable>/.test(home)) throw new Error('Exchange sell badge must preserve icon, label, arrow and existing action');

const yearFilterContracts = [
  'useState<YearRange>(allYears)',
  'Number.isInteger(vehicle.year) && vehicle.year > 0',
  'vehicle.year >= range.from',
  'vehicle.year <= range.to',
  'budgetMatch(vehicle, budget) && yearMatch(vehicle, year)',
  '[budget, year, sortMode, vehicles]',
  "label: 'Year'",
  "label: 'Budget'",
  "openFilters('Sort by')",
  'onApply(draft)',
  'disabled={invalidRange}',
  'draft.year.from > draft.year.to',
  'setDraft(defaultFilters)',
  'setYear(allYears)',
  'From Year',
  'To Year',
  'All Years',
  '[3, 5, 10]',
  'Reset Filters',
  'Apply Filter',
  "maxHeight: '90%'",
];
for (const contract of yearFilterContracts) {
  if (!home.includes(contract)) throw new Error('Exchange tabbed year filter contract missing: ' + contract);
}

if (home.includes('style={styles.filterButton}')) throw new Error('Exchange must not retain the old inline filter button');
for (const contract of ['style={styles.floatingSortContainer}', 'accessibilityLabel="Sort by"', "onPress={() => openFilters('Sort by')}", "position: 'absolute', left: 0, right: 0, bottom: 14", 'paddingBottom: 92', '<Text style={styles.sheetTitle}>Sort by</Text>']) {
  if (!home.includes(contract)) throw new Error('Exchange floating Sort by contract missing: ' + contract);
}

const locationTrigger = 'onPress={() => setLocationVisible(true)} style={styles.selectedLocationRow}';
if (home.split(locationTrigger).length !== 2) throw new Error('Exchange must have exactly one location filter trigger');
const listHeaderStart = home.indexOf('<View style={styles.listHeader}>');
const searchStart = home.indexOf('<View style={styles.searchFilterRow}>', listHeaderStart);
if (listHeaderStart < 0 || searchStart < 0 || !home.slice(listHeaderStart, searchStart).includes(locationTrigger)) throw new Error('Location filter must be beside vehicle results heading');

if (home.split('<View style={styles.searchFilterRow}>').length !== 2 || home.split('accessibilityLabel="Search exchange vehicles"').length !== 2) throw new Error('Exchange must have exactly one search box');
const vehicleListStart = home.indexOf('<View style={styles.vehicleList}>', listHeaderStart);
if (searchStart < listHeaderStart || vehicleListStart <= searchStart) throw new Error('Search box must sit between results heading and vehicle cards');
if (home.includes('<QuickFilter') || home.includes('styles.quickFilterRail')) throw new Error('Separate quick filter chips must be removed');
if (!home.slice(searchStart, vehicleListStart).includes('onChangeText={onQueryChange}')) throw new Error('Relocated search must retain existing search behavior');

// Reference banner artwork is bundled locally; existing navigation is preserved.
for (const [file, handler] of [['buy', 'onBrowseAll'], ['sell', 'onSell'], ['activity', 'onActivity'], ['value', 'onValue']]) {
  if (!home.includes("require('../../assets/exchange/" + file + ".jpeg')") || !home.includes('onPress: ' + handler)) throw new Error('Missing Exchange banner ' + file);
  if (!fs.existsSync(path.join(root, 'apps/mobile-app/assets/exchange/' + file + '.jpeg'))) throw new Error('Missing bundled artwork ' + file);
}
if (!home.includes('aspectRatio: 16 / 9') || !home.includes("pageHeadingRow: { marginTop: 6") || !home.includes('appearance="bare"')) throw new Error('Exchange reference styling missing');
const featuredCard = home.slice(home.indexOf('function FeaturedVehicleCard('), home.indexOf('function VehicleCard('));
if (featuredCard.includes('appearance="bare"')) throw new Error('Featured actions must retain existing appearance');
const actions = fs.readFileSync(path.join(root, 'apps/mobile-app/components/exchange/ExchangeListingActions.tsx'), 'utf8');
if (!actions.includes("appearance = 'default'") || !actions.includes("bareActions: { backgroundColor: 'transparent'") || !actions.includes('event.stopPropagation()')) throw new Error('Exchange bare actions must preserve default and event handling');

if (/carouselDots|carouselDotActive|styles\.carouselDot\b/.test(home)) throw new Error('Exchange carousel indicators must be removed');
for (const token of ['pagingEnabled', 'onMomentumScrollEnd', 'carouselRef.current?.scrollTo', 'featuredSection: { marginTop: 12']) if (!home.includes(token)) throw new Error('Exchange carousel or compact spacing contract missing: ' + token);

// All four reference JPEGs share a 16:9 frame. Explicit dimensions prevent native intrinsic-size cropping.
const intentCard = home.slice(home.indexOf('function IntentCard('), home.indexOf('function FeaturedVehicleCard('));
if (!intentCard.includes('source={artwork} resizeMode="cover" style={styles.intentArtwork}')) throw new Error('Exchange artwork must fill banner without letterboxing');
if (!home.includes("intentArtworkFrame: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' }") || !home.includes("intentArtwork: { width: '100%', height: '100%' }")) throw new Error('Exchange banner artwork must fill independent full frame');
if (!intentCard.includes('pointerEvents="none"') || !intentCard.includes('onPress={onPress}')) throw new Error('Exchange full banner must remain clickable');
if (intentCard.includes('chevron-right') || home.includes('intentArrow')) throw new Error('Remove circular arrows inside Exchange banners only');
if (!home.includes("intentBannerCopy: { marginLeft: 16, width: '44%'")) throw new Error('Banner copy must stay in its left text area');
if (!home.includes('intentCard: { aspectRatio: 16 / 9')) throw new Error('Exchange artwork frame must retain 16:9 aspect ratio');

// Exchange listing detail shares Customer bottom navigation, with purchase actions above it.
const detailScreen = fs.readFileSync(detailPath, 'utf8');
if (!detailScreen.includes('backgroundColor: \'#081F48\'') || !detailScreen.includes('topBarTitle: { flex: 1, marginLeft: 12, textAlign: \'left\', color: \'#FFFFFF\'')) throw new Error('Vehicle details must have a navy header and white left-aligned title');
if (!detailScreen.includes('<StatusBar style="light" backgroundColor="#081F48" />')) throw new Error('Vehicle details iOS/Android status bar must match navy header');
if (!detailScreen.includes('UniversalBottomTabs role="customer" pathname="/customer/exchange" bottomInset={insets.bottom} customerContext={selectedContext} inFlow')) throw new Error('Vehicle details must use shared context-aware customer bottom navigation');
if (detailScreen.includes("stickyBar: { position: 'absolute'")) throw new Error('Callback and offer actions must not overlap the bottom tabs');
if (!/\{isPublicListing \? \([\s\S]*?<View style=\{styles\.stickyBar\}>[\s\S]*?\) : null\}\s*\{selectedContext \? <UniversalBottomTabs/.test(detailScreen)) throw new Error('Sticky actions must be immediately above customer tabs');
if (!detailScreen.includes('onPress={() => void requestCallback()}') || !detailScreen.includes('onPress={() => void submitOffer()}')) throw new Error('Retain Callback and Make offer actions');

// Sell reference layout and scoped artwork contracts.
for (const [source, needle] of [[screen, 'customerId={customerId}'], [screen, "(tab === 'sell' || tab === 'activity') && styles.sellNavBar"], [screen, 'styles.sellNavUnderline'], [sell, '<SellHero />'], [sell, 'styles.progressChipActive'], [sell, 'CustomerVehicleArtwork vehicle={{ id: vehicle.vehicle_id, customer_id: customerId'], [sell, 'disabled={vehicle.has_active_listing}'], [sell, 'selectedVehicle && !selectedVehicle.has_active_listing'], [sell, 'visibleFleet.map'], [sell, 'setFleetFilter(filter)'], [sell, 'name="lock-outline"'], [sell, 'onPress={() => onSelectVehicle(vehicle)}']]) {
  if (!source.includes(needle)) throw new Error('Missing Sell reference contract: ' + needle);
}

// Reference My Exchange layout: keep genuine activity data and use live feed only as Explore preview.
for (const needle of ['Exchange Your', 'Vehicle Easily', "require('../../assets/exchange/activity.jpeg')", 'marketplacePreview.length', 'Explore vehicles · No buying offers yet', 'onOpenListing(vehicle.id)', 'activity.bids.length', 'activity.listings.length', 'activity.favorites.length', 'activity.deals.length', "tabActive: { backgroundColor: '#C52C55' }"]) {
  if (!activity.includes(needle)) throw new Error('My Exchange reference redesign missing: ' + needle);
}
if (!screen.includes('marketplacePreview={vehicles.slice(0, 4).map(vehicle =>')) throw new Error('My Exchange must use actual marketplace vehicles, not fake buying transactions');
if (!screen.includes("light={tab === 'activity'}") || !screen.includes("tab === 'sell' || tab === 'activity'")) throw new Error('My Exchange white header and compact Exchange nav missing');
if (activity.includes('Your marketplace activity')) throw new Error('Legacy oversized My Exchange hero still present');

// My Exchange banner contrast against the existing dark purple activity artwork.
for (const [style, color] of [['title', '#FFFFFF'], ['subtitle', '#F1E8FF'], ['heroBenefit', '#E9D5FF']]) {
  const rule = activity.split('\n').find(line => line.trimStart().startsWith(style + ': {'));
  if (!rule || !rule.includes(`color: '${color}'`) || !rule.includes('textShadowColor:') || !rule.includes('textShadowRadius: 3')) throw new Error('My Exchange banner contrast missing: ' + style);
}
if (!activity.includes("eyebrow: { color: '#BC3158'")) throw new Error('My Exchange badge colour changed unexpectedly');

// All three post-selection Sell steps must show account-scoped model artwork, not the generic icon.
const selectedSummary = sell.slice(sell.indexOf('function SelectedVehicleSummary('), sell.indexOf('function ReadOnlyField('));
if (sell.split('<SelectedVehicleSummary customerId={customerId} vehicle={selectedVehicle} draft={draft} />').length !== 4) throw new Error('Details, Photos and Review must pass the selected account to vehicle artwork');
for (const token of ['CustomerVehicleArtwork vehicle={{ id: vehicle.vehicle_id, customer_id: customerId, make: vehicle.make, model: vehicle.model, year: vehicle.year, vehicle_type: vehicle.vehicle_type }}', 'customerVehicleFallback(', 'resizeMode="contain"', 'styles.selectedArtwork', 'styles.fleetArtworkImage', 'draft.registration || vehicle.vehicle_no', 'draft.year || vehicle.year', 'name="check-circle"']) {
  if (!selectedSummary.includes(token)) throw new Error('Selected vehicle artwork contract missing: ' + token);
}
if (selectedSummary.includes('vehicleIcon(vehicle)')) throw new Error('Selected summary must use artwork instead of generic icon');
if (!sell.includes('selectedArtwork: { width: 82, height: 52, flexShrink: 0')) throw new Error('Selected vehicle artwork must remain compact and proportionate');

// Exchange marketplace header follows the Vehicles action styling without changing navigation.
for (const needle of ['<View style={styles.pageHeadingCopy}>', 'Buy, sell and exchange vehicles', 'pageSubtitle: { color: palette.slate', "pageHeadingCopy: { flex: 1, minWidth: 0 }", 'onPress={onSell}']) {
  if (!home.includes(needle)) throw new Error('Exchange header refinement missing: ' + needle);
}
for (const needle of ['borderRadius: 8', 'minHeight: 40', 'paddingHorizontal: 13', 'backgroundColor: palette.navy']) {
  if (!sellHeadingStyle.includes(needle)) throw new Error('Exchange sell action must match Vehicles button: ' + needle);
}

// Exchange search reuses the existing navy customer Home navigation without changing its tab catalogue.
for (const needle of ['<StatusBar style="light" backgroundColor="#071D49" />', "headerTitle: { color: '#FFFFFF'", "headerSubtitle: { marginTop: 2, color: '#D6E0EF'", 'name="arrow-left" size={21} color="#FFFFFF"', 'name="tune-variant" size={19} color="#FFFFFF"', 'setSelectedContext(context ?? null)', 'selectedContext && !keyboardVisible', 'pathname="/customer/exchange/search" bottomInset={insets.bottom} customerContext={selectedContext} inFlow', "Keyboard.addListener('keyboardDidShow'", "Keyboard.addListener('keyboardDidHide'", "listScroll: { flex: 1, backgroundColor: '#F7F8FA' }"]) if (!search.includes(needle)) throw new Error('Exchange search navy shell missing: ' + needle);
if (!/\{compareIds\.length > 0 \? \([\s\S]*?<View style=\{styles\.compareBar\}>[\s\S]*?\) : null\}\s*\{selectedContext && !keyboardVisible \? <UniversalBottomTabs/.test(search)) throw new Error('Compare actions must remain above in-flow customer tabs');

// Both loading/error and loaded detail headers share the same left-aligned title and visible arrow.
if ((detailScreen.match(/<Text style=\{styles\.topBarTitle\}>Vehicle details<\/Text>/g) || []).length !== 2) throw new Error('Retain both vehicle detail headers');
if (detailScreen.includes('circleButtonSpacer') || detailScreen.includes('<View style={{ width: 40 }} />')) throw new Error('Remove balancing header spacers');
if ((detailScreen.match(/name="arrow-left" size=\{21\} color="#FFFFFF"/g) || []).length !== 2) throw new Error('Both navy header back arrows must be white');
