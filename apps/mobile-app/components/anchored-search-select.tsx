import { MaterialCommunityIcons } from '@expo/vector-icons';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { Dimensions, Image, type ImageSourcePropType, Keyboard, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '@/lib/theme';

// The Add Policy form supplies its scroll offset so inline results follow the visible field.
export const InlineSelectorScrollContext = createContext(0);
export type VehicleOverlayBounds = { x: number; y: number; width: number; height: number };
export type VehicleOverlayEntry = { owner: object; content: ReactNode; anchor: VehicleOverlayBounds; dismiss: () => void };
export const VehicleSelectorOverlayContext = createContext<{
  bounds: VehicleOverlayBounds | null;
  publish: (entry: VehicleOverlayEntry) => void;
  clear: (owner: object) => void;
} | null>(null);

export type AnchoredSearchOption = {
  id: string;
  label: string;
  meta?: string | null;
  logo?: ImageSourcePropType | null;
  disabled?: boolean;
};

export function AnchoredSearchSelect({
  label,
  selectedId,
  selectedLabel,
  placeholder,
  searchPlaceholder,
  query,
  open,
  options,
  icon,
  onToggle,
  onQueryChange,
  onSelect,
  emptyText = 'No matching options found.',
  autoCapitalize = 'none',
  allowCustomValue = false,
  onCustomValue,
  hideLeadingIcon = false,
  fixedInput = false,
  anchorSearchAtField = false,
  keyboardAwareOverlay = false,
  floatingBelowField = false,
  inlineInput = false,
  redRequiredMarker = false,
  selectedMeta,
  selectedLogo,
}: {
  label: string;
  selectedId?: string | null;
  selectedLabel?: string | null;
  placeholder: string;
  searchPlaceholder: string;
  query: string;
  open: boolean;
  options: AnchoredSearchOption[];
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onToggle: () => void;
  onQueryChange: (value: string) => void;
  onSelect: (option: AnchoredSearchOption) => void;
  emptyText?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  allowCustomValue?: boolean;
  onCustomValue?: (value: string) => void;
  hideLeadingIcon?: boolean;
  fixedInput?: boolean;
  anchorSearchAtField?: boolean;
  keyboardAwareOverlay?: boolean;
  floatingBelowField?: boolean;
  inlineInput?: boolean;
  redRequiredMarker?: boolean;
  selectedMeta?: string | null;
  selectedLogo?: ImageSourcePropType | null;
}) {
  const inline = inlineInput;
  // Add Vehicle keeps the search and results in normal form flow. Unlike an
  // absolute-positioned modal, this panel cannot detach from its field when
  // iOS/Android changes the viewport for the keyboard.
  const scrollAnchored = keyboardAwareOverlay && !inline && !floatingBelowField;
  const scrollOffset = useContext(InlineSelectorScrollContext);
  const vehicleHost = useContext(VehicleSelectorOverlayContext);
  const overlayOwner = useRef({});
  const hostedFloating = floatingBelowField && vehicleHost !== null;
  const insets = useSafeAreaInsets();
  const viewport = useWindowDimensions();
  const anchorRef = useRef<View>(null);
  const searchInputRef = useRef<TextInput>(null);
  const [anchor, setAnchor] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const windowSize = Dimensions.get('window');


  const measureAnchor = useCallback(() => {
    return requestAnimationFrame(() => {
      anchorRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) setAnchor(previous => previous.x === x && previous.y === y && previous.width === width && previous.height === height ? previous : { x, y, width, height });
      });
    });
  }, []);

  useEffect(() => {
    if (!open || (fixedInput && !floatingBelowField) || inline || scrollAnchored) return;
    const frame = measureAnchor();
    return () => cancelAnimationFrame(frame);
  }, [open, fixedInput, inline, scrollAnchored, floatingBelowField, measureAnchor]);

  // The keyboard and scroll-aware Customer Add Vehicle picker must remeasure its
  // actual field after keyboard-induced resizing, not reuse pre-keyboard coordinates.
  useEffect(() => {
    if (!open || !keyboardAwareOverlay || inline || scrollAnchored) return;
    const frame = measureAnchor();
    return () => cancelAnimationFrame(frame);
  }, [open, keyboardAwareOverlay, inline, scrollAnchored, keyboardTop, viewport.height, viewport.width, scrollOffset, measureAnchor]);

  useEffect(() => {
    if (!inline || !open) return;
    const frame = measureAnchor();
    return () => cancelAnimationFrame(frame);
  }, [inline, open, keyboardTop, keyboardHeight, scrollOffset, viewport.height, viewport.width, measureAnchor]);

  useEffect(() => {
    if ((!inline && !scrollAnchored) || !open) return;
    const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [inline, scrollAnchored, open]);

  useEffect(() => {
    const update = (event: import('react-native').KeyboardEvent) => { setKeyboardHeight(event.endCoordinates.height); setKeyboardTop(event.endCoordinates.screenY); };
    const show = Keyboard.addListener('keyboardDidShow', update);
    const hide = Keyboard.addListener('keyboardDidHide', () => { setKeyboardHeight(0); setKeyboardTop(null); });
    const change = (inline || keyboardAwareOverlay) && Platform.OS === 'ios' ? Keyboard.addListener('keyboardWillChangeFrame', update) : null;
    return () => {
      show.remove();
      hide.remove();
      change?.remove();
    };
  }, [inline, keyboardAwareOverlay]);

  function focusSearchInput() {
    requestAnimationFrame(() => {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    });
  }

  function closeSelector() {
    Keyboard.dismiss();
    if (open) onToggle();
  }

  function toggleSelector() {
    if (open) {
      closeSelector();
      return;
    }
    if (scrollAnchored) { onToggle(); return; }
    if (inline) { measureAnchor(); onToggle(); return; }
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) setAnchor({ x, y, width, height });
      onToggle();
    });
  }

  const visibleBottom = Math.max(160, windowSize.height - keyboardHeight - 8);
  const belowSpace = Math.max(0, visibleBottom - (anchor.y + anchor.height + 4));
  const aboveSpace = Math.max(0, anchor.y - 8);
  const openBelow = belowSpace >= 180 || belowSpace >= aboveSpace;
  // An opt-in floating search field keeps the exact measured input position;
  // the parent form never grows or changes its scroll offset.
  const fixedTop = Math.max(0, anchor.y);
  const fixedBottom = keyboardTop ?? windowSize.height;
  const fixedHeight = Math.max(anchor.height || 45, Math.min(330, fixedBottom - fixedTop - 8));
  const menuMaxHeight = fixedInput ? fixedHeight : Math.max(120, Math.min(330, openBelow ? belowSpace : aboveSpace));
  const fallbackWidth = Math.max(220, windowSize.width - 24);
  const menuWidth = anchor.width > 0 ? anchor.width : fallbackWidth;
  const menuLeft = anchor.width > 0 ? Math.min(anchor.x, Math.max(8, windowSize.width - menuWidth - 8)) : 12;
  const menuTop = (fixedInput || anchorSearchAtField) ? fixedTop : openBelow
    ? Math.min(anchor.y + anchor.height + 4, Math.max(8, visibleBottom - menuMaxHeight))
    : Math.max(8, anchor.y - menuMaxHeight - 4);
  // measureInWindow may exclude the Android status bar; conservatively reserve it
  // when translating the keyboard's screen coordinate. Never force a minimum menu height.
  const inlineKeyboardBoundary = keyboardTop == null ? viewport.height - insets.bottom : keyboardTop - (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0);
  const inlineVisibleBottom = Math.min(viewport.height - (keyboardTop == null ? insets.bottom : 0), inlineKeyboardBoundary);
  const inlineResultsHeight = anchor.height > 0 ? Math.max(0, Math.min(270, Math.floor(inlineVisibleBottom - anchor.y - anchor.height - 10))) : 0;
  // Keep floating search results visible when the phone keyboard opens.
  const keyboardBoundary = keyboardTop === null ? windowSize.height : Math.min(windowSize.height, keyboardTop - (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0));
  // A floating Add Vehicle selector is a popup BELOW its measured input, not a
  // replacement drawn over it. Calculate the *whole* popup (search + results)
  // against the visible screen/keyboard, rather than shifting its top by a
  // fixed number of pixels when the keyboard appears.
  const overlayBottom = Math.min(windowSize.height - insets.bottom, keyboardBoundary);
  const overlayTop = insets.top + 8;
  const popupGap = 4;
  const popupBottomStart = anchor.y + anchor.height + popupGap;
  const availableBelow = Math.max(0, overlayBottom - popupBottomStart - 8);
  const availableAbove = Math.max(0, anchor.y - overlayTop - popupGap);
  // Allow a search field and at least one result below whenever possible.
  // If the keyboard leaves less space, use the larger side without reflowing
  // or scrolling the underlying form.
  const placeBelow = availableBelow >= 112 || availableBelow >= availableAbove;
  const availablePopupHeight = placeBelow ? availableBelow : availableAbove;
  const anchoredPopupHeight = Math.max(0, Math.min(330, availablePopupHeight));
  const anchoredPopupTop = placeBelow
    ? popupBottomStart
    : Math.max(overlayTop, anchor.y - popupGap - anchoredPopupHeight);
  const adjustedMenuTop = floatingBelowField ? popupBottomStart : keyboardAwareOverlay ? anchoredPopupTop : menuTop;
  const adjustedMenuMaxHeight = floatingBelowField ? Math.min(330, availableBelow) : keyboardAwareOverlay ? anchoredPopupHeight : menuMaxHeight;
  const customValue = query.trim();
  const hasExactOption = options.some((option) => option.label.trim().toLowerCase() === customValue.toLowerCase());

  const searchField = (
    <View style={[styles.search, fixedInput && styles.fixedSearch, fixedInput && { minHeight: anchor.height } ]}>
              <MaterialCommunityIcons name="magnify" size={19} color="#145ED7" />
              <CustomerAnimatedSearchInput
                ref={searchInputRef}
                value={query}
                onChangeText={onQueryChange}
                autoCapitalize={autoCapitalize}
                returnKeyType="search"
                placeholder={searchPlaceholder}
                idleHints={[searchPlaceholder, "Search by name", "Type to filter options"]}
                style={fixedInput ? styles.fixedSearchInput : styles.searchInput}
              />
            </View>
  );
  const optionList = (
    <ScrollView keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={inline || scrollAnchored || floatingBelowField} nestedScrollEnabled={inline || scrollAnchored || floatingBelowField} style={[styles.options, inline && { maxHeight: inlineResultsHeight }, scrollAnchored && { maxHeight: Math.min(240, Math.max(120, viewport.height * 0.28)) }]}>
              {allowCustomValue && customValue && !hasExactOption && onCustomValue ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss();
                    onCustomValue(customValue);
                  }}
                  style={[styles.option, styles.customOption]}
                >
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionText} numberOfLines={1}>Use “{customValue}”</Text>
                    <Text style={styles.optionMeta}>Enter this value manually</Text>
                  </View>
                  <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#0A43A3" />
                </Pressable>
              ) : null}
              {options.length ? options.map((option) => {
                const active = selectedId === option.id;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: !!option.disabled }}
                    disabled={option.disabled}
                    onPress={() => {
                      Keyboard.dismiss();
                      onSelect(option);
                    }}
                    style={[styles.option, active && styles.optionActive, option.disabled && styles.optionDisabled]}
                  >
                    {option.logo ? <Image source={option.logo} resizeMode="contain" style={styles.optionLogo} accessible={false} /> : null}
                    <View style={styles.optionCopy}>
                      <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>{option.label}</Text>
                      {option.meta ? <Text style={styles.optionMeta} numberOfLines={1}>{option.meta}</Text> : null}
                    </View>
                    {active ? <MaterialCommunityIcons name="check-circle" size={17} color="#0A43A3" /> : null}
                  </Pressable>
                );
              }) : (!allowCustomValue || !customValue ? <Text style={styles.emptyText}>{emptyText}</Text> : null)}
            </ScrollView>
  );

  // The Add Vehicle host is a clipped sibling of the page ScrollView, not a
  // native Modal or a child of a clipped form section. Its empty area never
  // intercepts touches, so the page can scroll while the options stay open.
  const hostBounds = vehicleHost?.bounds;
  const hostedTop = hostBounds ? popupBottomStart - hostBounds.y : 0;
  const hostedLeft = hostBounds ? Math.max(0, anchor.x - hostBounds.x) : 0;
  const hostedWidth = hostBounds ? Math.max(0, Math.min(anchor.width, hostBounds.width - hostedLeft)) : 0;
  const hostedBottom = hostBounds ? Math.min(hostBounds.height, keyboardTop === null ? hostBounds.height : keyboardBoundary - hostBounds.y) : 0;
  const hostedHeight = Math.max(0, Math.min(330, hostedBottom - hostedTop - 4));
  const hostedAnchorVisible = !!hostBounds && anchor.height > 0 && anchor.y >= hostBounds.y && hostedTop < hostedBottom && hostedWidth > 0;
  const hostedMenu = hostedAnchorVisible && hostedHeight >= 72 ? (
    <View style={[styles.menu, styles.anchorAtFieldMenu, { left: hostedLeft, top: hostedTop, width: hostedWidth, maxHeight: hostedHeight }]}>
      {searchField}
      {optionList}
    </View>
  ) : null;
  const publishHosted = vehicleHost?.publish;
  const clearHosted = vehicleHost?.clear;
  // Publish after layout; the host stores content outside the scroll body.
  // The owner guard prevents an old selector cleanup from clearing a new one.
  useLayoutEffect(() => {
    if (hostedFloating && open && publishHosted) {
      publishHosted({ owner: overlayOwner.current, content: hostedMenu, anchor, dismiss: closeSelector });
    }
  });
  useLayoutEffect(() => {
    if (!hostedFloating || !open || !clearHosted) return;
    const owner = overlayOwner.current;
    return () => clearHosted(owner);
  }, [hostedFloating, open, clearHosted]);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{redRequiredMarker && /\s*\*$/.test(label) ? <>{label.replace(/\s*\*$/, '')}<Text style={styles.requiredMarker}> *</Text></> : label}</Text>
      <View ref={anchorRef} collapsable={false} onLayout={(inline || hostedFloating) && open ? () => { measureAnchor(); } : undefined} style={[styles.selectButton, inline && styles.stableInputShell, !inline && open && !floatingBelowField && styles.selectButtonHidden]}>
        {!hideLeadingIcon ? <View style={styles.selectIcon}>
          {selectedLogo ? <Image source={selectedLogo} resizeMode="contain" style={styles.selectedLogo} accessible={false} /> : <MaterialCommunityIcons name={icon} size={18} color="#0A43A3" />}
        </View> : null}
        {inline && open ? <TextInput
          ref={searchInputRef}
          value={query}
          onChangeText={onQueryChange}
          autoCapitalize={autoCapitalize}
          returnKeyType="search"
          accessibilityLabel={searchPlaceholder}
          placeholder={searchPlaceholder}
          placeholderTextColor="#7A8798"
          style={styles.stableSearchText}
        /> : fixedInput ? <View style={styles.selectedCopy}>
          <Text style={[styles.selectValue, !selectedLabel && styles.placeholder]} numberOfLines={1}>{selectedLabel || placeholder}</Text>
          {selectedLabel && selectedMeta ? <Text style={styles.optionMeta} numberOfLines={1}>{selectedMeta}</Text> : null}
        </View> : <Text style={[styles.selectValue, styles.legacySelectValue, !selectedLabel && styles.placeholder]} numberOfLines={1}>{selectedLabel || placeholder}</Text>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${(inline || hostedFloating) && open ? 'Close' : 'Open'} ${label.replace(/\s*\*$/, '').toLowerCase()} selector`}
          accessibilityState={{ expanded: open }}
          hitSlop={8}
          onPress={toggleSelector}
          style={({ pressed }) => [styles.selectorTrigger, pressed && styles.selectorTriggerPressed]}
        >
          <MaterialCommunityIcons name={(inline || hostedFloating) && open ? 'close' : 'format-list-bulleted'} size={20} color={palette.navy} />
        </Pressable>
      </View>
      {scrollAnchored && open ? (
        <View style={styles.belowFieldResults}>
          {searchField}
          {optionList}
        </View>
      ) : null}
      {inline && open && inlineResultsHeight >= 24 ? <View style={styles.inlineResults}>{optionList}</View> : null}
      {inline && open && inlineResultsHeight < 24 ? <Text style={styles.inlineHint}>Scroll the form or hide the keyboard to see results.</Text> : null}

      {!hostedFloating && !inline && !scrollAnchored && (!fixedInput || open) ? <Modal
        visible={open && (!floatingBelowField || anchor.width > 0)}
        transparent
        animationType="none"
        statusBarTranslucent
        presentationStyle={anchorSearchAtField ? 'overFullScreen' : undefined}
        onRequestClose={closeSelector}
        onShow={() => { if (keyboardAwareOverlay) measureAnchor(); if (!floatingBelowField) focusSearchInput(); }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel={`Close ${label.replace(/\s*\*$/, '').toLowerCase()} selector`} onPress={closeSelector} style={styles.overlay}>
          {floatingBelowField && adjustedMenuMaxHeight < 72 ? <View pointerEvents="none" style={[styles.noRoomHint, { top: Math.max(overlayTop, anchor.y - 44), left: menuLeft, width: menuWidth }]}><Text style={styles.emptyText}>Close and scroll up to make room for options.</Text></View> : null}
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={[
              styles.menu,
              fixedInput && styles.fixedMenu,
              anchorSearchAtField && styles.anchorAtFieldMenu,
              {
                left: menuLeft,
                top: adjustedMenuTop,
                width: menuWidth,
                maxHeight: adjustedMenuMaxHeight,
              },
            ]}
          >
            {floatingBelowField && adjustedMenuMaxHeight < 72 ? null : <>{searchField}{optionList}</>}
          </Pressable>
        </Pressable>
      </Modal> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 5 },
  requiredMarker: { color: '#DC2626' },
  fieldLabel: { color: '#3F4D63', fontSize: 10.5, fontWeight: '700', letterSpacing: 0 },
  selectButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FBFDFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  selectButtonHidden: { opacity: 0 },
  selectIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  selectedLogo: { width: 24, height: 24 },
  legacySelectValue: { flex: 1 },
  selectedCopy: { flex: 1, minWidth: 0 },
  selectValue: { color: palette.navy, fontSize: 12.1, fontWeight: '700' },
  placeholder: { color: '#7A8798' },
  selectorTrigger: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  selectorTriggerPressed: { backgroundColor: '#EEF5FF', transform: [{ scale: 0.96 }] },
  overlay: { flex: 1, backgroundColor: 'transparent' },
  noRoomHint: { position: 'absolute', backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#C8D9EF' },
  menu: { position: 'absolute', maxHeight: 330, borderRadius: 15, borderWidth: 1, borderColor: '#C8D9EF', backgroundColor: '#FFFFFF', overflow: 'hidden', shadowColor: '#071D49', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 12 },
  search: { minHeight: 50, margin: 7, borderRadius: 12, borderWidth: 2, borderColor: '#6FA1EA', backgroundColor: '#F0F6FF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minHeight: 46, color: palette.navy, fontSize: 13, fontWeight: '700' },
  stableInputShell: { height: 48, minHeight: 48, flexShrink: 0 },
  stableSearchText: { flex: 1, minWidth: 0, height: 44, paddingVertical: 0, paddingHorizontal: 0, color: palette.navy, fontSize: 12.1, fontWeight: '700' },
  inlineResults: { borderRadius: 12, borderWidth: 1, borderColor: '#C8D9EF', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  belowFieldResults: { borderRadius: 12, borderWidth: 1, borderColor: '#C8D9EF', backgroundColor: '#FFFFFF', overflow: 'hidden', shadowColor: '#071D49', shadowOpacity: 0.09, shadowRadius: 8, elevation: 3 },
  inlineHint: { color: '#607089', fontSize: 11, paddingHorizontal: 4 },
  fixedMenu: { borderWidth: 0, borderRadius: 11 },
  anchorAtFieldMenu: { borderWidth: 1, borderColor: '#C8D9EF', borderRadius: 12, backgroundColor: '#FFFFFF' },
  fixedSearch: { margin: 0, borderRadius: 11, minHeight: 45, flexShrink: 0 },
  fixedSearchInput: { flex: 1, minHeight: 40, color: palette.navy, fontSize: 12.5, fontWeight: '600' },
  optionLogo: { width: 28, height: 28, marginRight: 8 },
  optionDisabled: { opacity: 0.45 },
  options: { maxHeight: 270, flexShrink: 1 },
  option: { minHeight: 54, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEF2F6' },
  optionActive: { backgroundColor: '#EEF5FF' },
  customOption: { backgroundColor: '#F8FBFF' },
  optionCopy: { flex: 1, minWidth: 0 },
  optionText: { color: '#607089', fontSize: 12, fontWeight: '800' },
  optionTextActive: { color: palette.navy, fontWeight: '900' },
  optionMeta: { color: '#8A94A6', fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  emptyText: { color: '#7A8799', fontSize: 11, fontWeight: '700', paddingHorizontal: 11, paddingVertical: 13 },
});
