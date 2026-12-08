import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Image, ImageBackground, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import type { ExchangeActivity } from '@/lib/exchange';

type ActivityTab = 'buying' | 'selling' | 'saved' | 'deals';
type MarketplacePreview = { id: string; title: string; registration: string; year: number; location: string; image: ImageSourcePropType };

function recordString(row: Record<string, unknown>, key: string) {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

function recordNumber(row: Record<string, unknown>, key: string) {
  const value = row[key];
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function money(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(value % 10000000 ? 2 : 0)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(value % 100000 ? 2 : 0)} L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

function modeLabel(mode: string) {
  if (mode === 'fixed_price') return 'Fixed price';
  if (mode === 'managed_auction') return 'Auction';
  return 'Open to offers';
}

function statusLabel(value: string) {
  return value ? value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()) : 'In progress';
}

export function ExchangeActivityCenter({
  activity,
  marketplacePreview,
  refreshing,
  onRefresh,
  onBrowse,
  onSell,
  onOpenListing,
  onOpenDeal,
  onWithdrawOffer,
  onReviewBids,
  onRespondContact,
  onConfirmDeal,
}: {
  activity: ExchangeActivity;
  marketplacePreview: MarketplacePreview[];
  refreshing: boolean;
  onRefresh: () => void;
  onBrowse: () => void;
  onSell: () => void;
  onOpenListing: (listingId: string) => void;
  onOpenDeal: (dealId: string) => void;
  onWithdrawOffer: (bidId: string) => void;
  onReviewBids: (row: Record<string, unknown>) => void;
  onRespondContact: (requestId: string, accept: boolean) => void;
  onConfirmDeal: (dealId: string) => void;
}) {
  const [tab, setTab] = useState<ActivityTab>('buying');

  const buyingContacts = useMemo(
    () => activity.contact_requests.filter((row) => recordString(row, 'side') === 'buyer'),
    [activity.contact_requests],
  );
  const sellingContacts = useMemo(
    () => activity.contact_requests.filter((row) => recordString(row, 'side') === 'seller'),
    [activity.contact_requests],
  );

  const counts: Record<ActivityTab, number> = {
    buying: activity.bids.length + buyingContacts.length,
    selling: activity.listings.length + sellingContacts.length,
    saved: activity.favorites.length,
    deals: activity.deals.length,
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <ImageBackground source={require('../../assets/exchange/activity.jpeg')} resizeMode="cover" imageStyle={styles.heroArtwork} style={styles.hero}>
        <View style={styles.heroCopy}>
          <View style={styles.heroBadge}><Text style={styles.eyebrow}>My Exchange</Text></View>
          <Text style={styles.title}>Exchange Your{ '\n' }Vehicle Easily</Text>
          <Text style={styles.subtitle}>Track your exchange, offers and deals — all at one place.</Text>
          <View style={styles.heroBenefits}>
            <Text style={styles.heroBenefit}>↔ Best Exchange Value</Text>
            <Text style={styles.heroBenefit}>♢ Verified Offers</Text>
            <Text style={styles.heroBenefit}>ϟ Quick & Hassle-free</Text>
          </View>
        </View>
      </ImageBackground>

      <View style={styles.summary}>
        <Summary value={activity.bids.length} label="Offers" icon="swap-horizontal" />
        <Summary value={activity.listings.length} label="Listings" icon="text-box-outline" />
        <Summary value={activity.favorites.length} label="Saved" icon="bookmark-outline" />
        <Summary value={activity.deals.length} label="Deals" icon="handshake-outline" />
      </View>

      <View style={styles.tabs}>
        {([
          ['buying', 'Buying'],
          ['selling', 'Selling'],
          ['saved', 'Saved'],
          ['deals', 'Deals'],
        ] as Array<[ActivityTab, string]>).map(([value, label]) => (
          <Pressable key={value} onPress={() => setTab(value)} style={[styles.tab, tab === value && styles.tabActive]}>
            <Text style={[styles.tabText, tab === value && styles.tabTextActive]}>{label}</Text>
            {counts[value] > 0 ? (
              <View style={[styles.tabCount, tab === value && styles.tabCountActive]}>
                <Text style={[styles.tabCountText, tab === value && styles.tabCountTextActive]}>{counts[value]}</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>

      {tab === 'buying' ? (
        <View style={styles.section}>
          <SectionTitle title="Buying activity" copy="Offers, bids and buyer contact requests" />
          {activity.bids.length === 0 && buyingContacts.length === 0 ? (
            marketplacePreview.length ? (
              <View style={styles.marketplacePreview}>
                <Text style={styles.marketplaceCaption}>Explore vehicles · No buying offers yet</Text>
                {marketplacePreview.map(vehicle => (
                  <Pressable key={vehicle.id} accessibilityRole="button" accessibilityLabel={`View ${vehicle.title}`} onPress={() => onOpenListing(vehicle.id)} style={styles.marketplaceRow}>
                    <Image source={vehicle.image} resizeMode="cover" style={styles.marketplaceImage} />
                    <View style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.marketplaceTitle}>{vehicle.title}</Text>
                      <View style={styles.marketplaceMetaRow}><MaterialCommunityIcons name="card-text-outline" size={12} color="#34445C" /><Text numberOfLines={1} style={styles.marketplaceMeta}>{vehicle.registration || 'Registration masked'}  ·  {vehicle.year || 'Year pending'}</Text></View>
                      <View style={styles.marketplaceMetaRow}><MaterialCommunityIcons name="map-marker-outline" size={12} color="#34445C" /><Text numberOfLines={1} style={styles.marketplaceMeta}>{vehicle.location}</Text></View>
                    </View>
                    <MaterialCommunityIcons name="chevron-right-circle-outline" size={23} color="#52627A" />
                  </Pressable>
                ))}
                <Pressable onPress={onBrowse} style={styles.browseMore}><Text style={styles.browseMoreText}>Browse all vehicles</Text><MaterialCommunityIcons name="arrow-right" size={15} color="#B51D49" /></Pressable>
              </View>
            ) : (
              <EmptyState icon="truck-outline" title="Nothing in Buying yet" copy="Explore verified commercial vehicles and make an offer when something fits." action="Browse vehicles" onPress={onBrowse} />
            )
          ) : (
            <View style={styles.rows}>
              {activity.bids.map((row) => {
                const bidId = recordString(row, 'bid_id');
                const listingId = recordString(row, 'listing_id');
                const mode = recordString(row, 'selling_mode');
                const status = recordString(row, 'status');
                const canWithdraw = mode === 'open_bidding' && ['leading', 'outbid'].includes(status);
                return (
                  <View key={bidId || listingId} style={styles.row}>
                    <RowIcon icon={mode === 'managed_auction' ? 'gavel' : 'handshake-outline'} tone={mode === 'managed_auction' ? 'orange' : 'blue'} />
                    <Pressable onPress={() => listingId && onOpenListing(listingId)} style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Exchange vehicle'}</Text>
                      <Text style={styles.rowMeta}>{modeLabel(mode)} • {statusLabel(status)}</Text>
                      <Text style={styles.rowValue}>{money(recordNumber(row, 'amount'))}</Text>
                    </Pressable>
                    {canWithdraw ? (
                      <Pressable onPress={() => bidId && onWithdrawOffer(bidId)} style={styles.withdrawPill}>
                        <Text style={styles.withdrawText}>WITHDRAW</Text>
                      </Pressable>
                    ) : (
                      <MaterialCommunityIcons name="chevron-right" size={21} color="#A0A9B8" />
                    )}
                  </View>
                );
              })}

              {buyingContacts.map((row) => {
                const listingId = recordString(row, 'listing_id');
                return (
                  <Pressable key={recordString(row, 'request_id')} onPress={() => listingId && onOpenListing(listingId)} style={styles.row}>
                    <RowIcon icon="phone-in-talk-outline" tone="green" />
                    <View style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Managed contact'}</Text>
                      <Text style={styles.rowMeta}>{statusLabel(recordString(row, 'status'))}</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color="#A0A9B8" />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {tab === 'selling' ? (
        <View style={styles.section}>
          <SectionTitle title="Selling activity" copy="Listings, buyer interest and seller actions" />
          {activity.listings.length === 0 && sellingContacts.length === 0 ? (
            <EmptyState icon="truck-plus-outline" title="No active selling work" copy="List a commercial vehicle directly from your InsureIT fleet." action="Sell a vehicle" onPress={onSell} />
          ) : (
            <View style={styles.rows}>
              {activity.listings.map((row) => {
                const listingId = recordString(row, 'listing_id');
                const status = recordString(row, 'status');
                const mode = recordString(row, 'selling_mode');
                const bidCount = recordNumber(row, 'bid_count');
                return (
                  <View key={listingId} style={styles.row}>
                    <RowIcon icon="sale" tone="blue" />
                    <Pressable onPress={() => listingId && onOpenListing(listingId)} style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Vehicle listing'}</Text>
                      <Text style={styles.rowMeta}>{modeLabel(mode)} • {statusLabel(status)}</Text>
                      <Text style={styles.rowValue}>{money(recordNumber(row, 'asking_price'))}</Text>
                    </Pressable>
                    {status === 'live' && bidCount > 0 && mode !== 'fixed_price' ? (
                      <Pressable onPress={() => onReviewBids(row)} style={styles.actionPill}>
                        <Text style={styles.actionPillText}>{mode === 'managed_auction' ? 'BIDS' : 'OFFERS'} {bidCount}</Text>
                      </Pressable>
                    ) : (
                      <View style={styles.statusPill}><Text style={styles.statusPillText}>{statusLabel(status)}</Text></View>
                    )}
                  </View>
                );
              })}

              {sellingContacts.map((row) => {
                const requestId = recordString(row, 'request_id');
                const status = recordString(row, 'status');
                return (
                  <View key={requestId} style={styles.row}>
                    <RowIcon icon="phone-in-talk-outline" tone="green" />
                    <View style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Buyer contact request'}</Text>
                      <Text style={styles.rowMeta}>{statusLabel(status)}</Text>
                    </View>
                    {status === 'pending' ? (
                      <View style={styles.stackActions}>
                        <Pressable onPress={() => onRespondContact(requestId, true)} style={styles.acceptPill}><Text style={styles.acceptText}>Accept</Text></Pressable>
                        <Pressable onPress={() => onRespondContact(requestId, false)} style={styles.declinePill}><Text style={styles.declineText}>Decline</Text></Pressable>
                      </View>
                    ) : (
                      <View style={styles.statusPill}><Text style={styles.statusPillText}>{statusLabel(status)}</Text></View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {tab === 'saved' ? (
        <View style={styles.section}>
          <SectionTitle title="Saved vehicles" copy="Your shortlist for later review" />
          {activity.favorites.length === 0 ? (
            <EmptyState icon="heart-outline" title="No saved vehicles" copy="Tap the heart on any Exchange listing to keep it here." action="Browse inventory" onPress={onBrowse} />
          ) : (
            <View style={styles.rows}>
              {activity.favorites.map((row) => {
                const listingId = recordString(row, 'listing_id');
                return (
                  <Pressable key={listingId} onPress={() => listingId && onOpenListing(listingId)} style={styles.row}>
                    <RowIcon icon="heart-outline" tone="red" />
                    <View style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Exchange vehicle'}</Text>
                      <Text style={styles.rowMeta}>{modeLabel(recordString(row, 'selling_mode'))} • {recordString(row, 'city') || 'Marketplace'}</Text>
                      <Text style={styles.rowValue}>{money(recordNumber(row, 'asking_price'))}</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color="#A0A9B8" />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {tab === 'deals' ? (
        <View style={styles.section}>
          <SectionTitle title="Deals" copy="Confirmed transactions and next steps" />
          {activity.deals.length === 0 ? (
            <EmptyState icon="handshake-outline" title="No deals yet" copy="Accepted offers and confirmed Exchange transactions will appear here." action="Explore vehicles" onPress={onBrowse} />
          ) : (
            <View style={styles.rows}>
              {activity.deals.map((row) => {
                const dealId = recordString(row, 'deal_id');
                const listingId = recordString(row, 'listing_id');
                const status = recordString(row, 'status');
                const side = recordString(row, 'side');
                return (
                  <View key={dealId} style={styles.row}>
                    <RowIcon icon="handshake-outline" tone="orange" />
                    <Pressable onPress={() => dealId ? onOpenDeal(dealId) : listingId && onOpenListing(listingId)} style={styles.rowBody}>
                      <Text numberOfLines={1} style={styles.rowTitle}>{recordString(row, 'title') || 'Exchange deal'}</Text>
                      <Text style={styles.rowMeta}>{side === 'buying' ? 'Buying' : 'Selling'} • {statusLabel(status)}</Text>
                      <Text style={styles.rowValue}>{money(recordNumber(row, 'agreed_price'))}</Text>
                    </Pressable>
                    {side === 'buying' && status === 'seller_accepted' ? (
                      <Pressable onPress={() => onConfirmDeal(dealId)} style={styles.actionPill}><Text style={styles.actionPillText}>CONFIRM</Text></Pressable>
                    ) : (
                      <View style={styles.statusPill}><Text style={styles.statusPillText}>{statusLabel(status)}</Text></View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      <View style={styles.supportCard}>
        <View style={styles.supportIcon}><MaterialCommunityIcons name="shield-account-outline" size={22} color="#FFFFFF" /></View>
        <View style={styles.flex}>
          <Text style={styles.supportTitle}>Exchange stays managed</Text>
          <Text style={styles.supportCopy}>Private contact, inspections and transaction steps remain coordinated through InsureIT.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

function Summary({ value, label, icon }: { value: number; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }) {
  return (
    <View style={styles.summaryItem}>
      <View style={styles.summaryIcon}><MaterialCommunityIcons name={icon} size={17} color="#BA2852" /></View>
      <View style={styles.summaryCopy}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>
    </View>
  );
}

function SectionTitle({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.headingAccent} />
      <View style={styles.rowBody}><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.sectionCopy}>{copy}</Text></View>
      <View style={styles.filterIcon}><MaterialCommunityIcons name="tune-variant" size={18} color="#57667A" /></View>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  copy,
  action,
  onPress,
}: {
  icon: 'truck-outline' | 'truck-plus-outline' | 'heart-outline' | 'handshake-outline';
  title: string;
  copy: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><MaterialCommunityIcons name={icon} size={24} color="#164BB8" /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
      <Pressable onPress={onPress} style={styles.emptyAction}><Text style={styles.emptyActionText}>{action}</Text></Pressable>
    </View>
  );
}

function RowIcon({ icon, tone }: { icon: 'gavel' | 'handshake-outline' | 'phone-in-talk-outline' | 'sale' | 'heart-outline'; tone: 'blue' | 'green' | 'orange' | 'red' }) {
  const bg = tone === 'green' ? '#E8F7F1' : tone === 'orange' ? '#FFF2E6' : tone === 'red' ? '#FCEEF2' : '#EEF4FF';
  const fg = tone === 'green' ? '#0D7C58' : tone === 'orange' ? '#C56A12' : tone === 'red' ? '#D7385E' : '#164BB8';
  return <View style={[styles.rowIcon, { backgroundColor: bg }]}><MaterialCommunityIcons name={icon} size={21} color={fg} /></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 10, paddingBottom: 32, backgroundColor: '#FAFAFC' },
  hero: { height: 168, borderRadius: 17, overflow: 'hidden', justifyContent: 'center', backgroundColor: '#FCE9ED' },
  heroArtwork: { borderRadius: 17 },
  heroCopy: { width: '61%', paddingLeft: 15, paddingVertical: 12, justifyContent: 'center' },
  heroBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.80)' },
  eyebrow: { color: '#BC3158', fontSize: 8, fontWeight: '900' },
  title: { marginTop: 5, color: '#FFFFFF', textShadowColor: 'rgba(16, 5, 42, 0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3, fontSize: 20, lineHeight: 22, fontWeight: '900' },
  subtitle: { marginTop: 5, maxWidth: 225, color: '#F1E8FF', textShadowColor: 'rgba(16, 5, 42, 0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3, fontSize: 9, lineHeight: 12.5, fontWeight: '600' },
  heroBenefits: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  heroBenefit: { color: '#E9D5FF', textShadowColor: 'rgba(16, 5, 42, 0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3, fontSize: 6.5, fontWeight: '800' },
  summary: { marginTop: 9, flexDirection: 'row', gap: 5 },
  summaryItem: { flex: 1, minWidth: 0, minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE7EB' },
  summaryIcon: { width: 24, height: 28, borderRadius: 8, backgroundColor: '#FFF0F4', alignItems: 'center', justifyContent: 'center' },
  summaryCopy: { alignItems: 'center' },
  summaryValue: { color: '#0F1D33', fontSize: 13, fontWeight: '900' },
  summaryLabel: { marginTop: 1, color: '#69758A', fontSize: 7.5, fontWeight: '700' },

  tabs: { marginTop: 10, height: 40, borderRadius: 19, padding: 3, flexDirection: 'row', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9E4E9' },
  tab: { flex: 1, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabActive: { backgroundColor: '#C52C55' },
  tabText: { color: '#59677B', fontSize: 9.5, fontWeight: '800' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '900' },
  tabCount: { minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2E9EC' },
  tabCountActive: { backgroundColor: 'rgba(255,255,255,0.24)' },
  tabCountText: { color: '#7F6270', fontSize: 7, fontWeight: '900' },
  tabCountTextActive: { color: '#FFFFFF' },

  section: { marginTop: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  headingAccent: { height: 30, width: 4, borderRadius: 4, backgroundColor: '#D12B57' },
  filterIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#E7E9EF', backgroundColor: '#FFFFFF' },
  sectionTitle: { color: '#0F1D33', fontSize: 14, fontWeight: '900' },
  sectionCopy: { marginTop: 2, color: '#788498', fontSize: 8.2, fontWeight: '700' },
  rows: { gap: 7 },
  marketplacePreview: { gap: 6 },
  marketplaceCaption: { color: '#9C6677', fontSize: 8.3, fontWeight: '700', marginBottom: 2 },
  marketplaceRow: { minHeight: 79, padding: 7, gap: 9, borderRadius: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE8ED' },
  marketplaceImage: { width: 84, height: 64, borderRadius: 9, backgroundColor: '#EDF0F5' },
  marketplaceTitle: { color: '#111D32', fontSize: 10, fontWeight: '900' },
  marketplaceMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  marketplaceMeta: { flex: 1, color: '#657185', fontSize: 8, fontWeight: '600' },
  browseMore: { alignSelf: 'flex-end', paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 4 },
  browseMoreText: { color: '#B51D49', fontSize: 9, fontWeight: '800' },
  row: { minHeight: 76, borderRadius: 15, padding: 9, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#F8F9FB', borderWidth: 1, borderColor: '#E5E9EF' },
  rowIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1 },
  rowTitle: { color: '#0F1D33', fontSize: 9.8, fontWeight: '900' },
  rowMeta: { marginTop: 3, color: '#7A8799', fontSize: 7.8, fontWeight: '700' },
  rowValue: { marginTop: 5, color: '#26364D', fontSize: 10.5, fontWeight: '900' },

  actionPill: { minHeight: 30, borderRadius: 15, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#164BB8' },
  actionPillText: { color: '#FFFFFF', fontSize: 6.9, fontWeight: '900' },
  statusPill: { maxWidth: 90, minHeight: 28, borderRadius: 14, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EDF0F4' },
  statusPillText: { color: '#647286', textAlign: 'center', fontSize: 6.5, fontWeight: '900' },
  stackActions: { gap: 4 },
  acceptPill: { minHeight: 28, borderRadius: 14, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DFF4EA' },
  acceptText: { color: '#0D7C58', fontSize: 6.8, fontWeight: '900' },
  declinePill: { minHeight: 28, borderRadius: 14, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F3F6' },
  declineText: { color: '#657286', fontSize: 6.8, fontWeight: '900' },
  withdrawPill: { minHeight: 29, borderRadius: 15, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FCEEF2' },
  withdrawText: { color: '#B93A55', fontSize: 6.7, fontWeight: '900' },

  empty: { marginTop: 8, padding: 16, borderRadius: 14, alignItems: 'center', backgroundColor: '#F8F9FB' },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF4FF' },
  emptyTitle: { marginTop: 9, color: '#0F1D33', fontSize: 10.5, fontWeight: '900' },
  emptyCopy: { marginTop: 4, color: '#7B8798', textAlign: 'center', fontSize: 8.2, lineHeight: 11.5, fontWeight: '700' },
  emptyAction: { marginTop: 10, minHeight: 36, borderRadius: 18, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#164BB8' },
  emptyActionText: { color: '#FFFFFF', fontSize: 8.3, fontWeight: '900' },

  supportCard: { marginTop: 10, borderRadius: 16, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0F1D33' },
  supportIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#164BB8' },
  supportTitle: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  supportCopy: { marginTop: 3, color: '#B4BFCE', fontSize: 8, lineHeight: 11.5, fontWeight: '700' },
});

export default ExchangeActivityCenter;
