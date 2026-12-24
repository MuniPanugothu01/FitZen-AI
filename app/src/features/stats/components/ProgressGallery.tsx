import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  X,
} from 'lucide-react-native';
import {
  PROGRESS_GALLERY,
  type ProgressGalleryItem,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';
import { mediaApi } from '@/src/lib/api/mediaApi';
import { describeApiError } from '@/src/lib/api/errors';

const GAP = 10;
const BASE_H = 140;
const RADIUS = 18;

/**
 * Pinterest-style masonry + swipeable lightbox sized to each photo.
 */
export function ProgressGallery({ reloadKey = 0 }: { reloadKey?: number }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [items, setItems] = useState<ProgressGalleryItem[]>(PROGRESS_GALLERY);

  useEffect(() => {
    let cancelled = false;
    mediaApi
      .list({ category: 'progress_image', limit: 50 })
      .then((page) => {
        if (cancelled || page.items.length === 0) return;
        setItems(
          page.items.map((item) => ({
            id: item.mediaId,
            mediaId: item.mediaId,
            title: item.purpose ?? 'Progress photo',
            heightRatio: item.width && item.height ? item.height / item.width : 1.2,
            image: { uri: item.delivery?.thumbnailUrl ?? item.delivery?.url ?? '' },
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const contentW = Math.max(280, width - 32);
  const colW = (contentW - GAP) / 2;

  const { left, right } = useMemo(() => {
    const leftCol: ProgressGalleryItem[] = [];
    const rightCol: ProgressGalleryItem[] = [];
    let leftH = 0;
    let rightH = 0;

    for (const item of items) {
      const h = BASE_H * item.heightRatio;
      if (leftH <= rightH) {
        leftCol.push(item);
        leftH += h + GAP + 36;
      } else {
        rightCol.push(item);
        rightH += h + GAP + 36;
      }
    }
    return { left: leftCol, right: rightCol };
  }, [items]);

  const activeIndex = activeId
    ? items.findIndex((item) => item.id === activeId)
    : -1;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.text }]}>
        Progress Gallery
      </Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>
        Your workouts & milestones
      </Text>

      <View style={styles.masonry}>
        <View style={[styles.column, { width: colW }]}>
          {left.map((item) => (
            <GalleryCard
              key={item.id}
              item={item}
              width={colW}
              onPress={() => setActiveId(item.id)}
              onDeleted={(id) => setItems((current) => current.filter((entry) => entry.id !== id))}
            />
          ))}
        </View>
        <View style={[styles.column, { width: colW }]}>
          {right.map((item) => (
            <GalleryCard
              key={item.id}
              item={item}
              width={colW}
              onPress={() => setActiveId(item.id)}
              onDeleted={(id) => setItems((current) => current.filter((entry) => entry.id !== id))}
            />
          ))}
        </View>
      </View>

      <GalleryLightbox
        items={items}
        visible={activeIndex >= 0}
        index={Math.max(0, activeIndex)}
        onClose={() => setActiveId(null)}
        onChangeIndex={(next) => {
          const item = items[next];
          if (item) setActiveId(item.id);
        }}
      />
    </View>
  );
}

function GalleryCard({
  item,
  width,
  onPress,
  onDeleted,
}: {
  item: ProgressGalleryItem;
  width: number;
  onPress: () => void;
  onDeleted: (id: string) => void;
}) {
  const { colors, isDark } = useTheme();
  const imageH = Math.round(BASE_H * item.heightRatio);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={onPress}
      style={[styles.card, { width, marginBottom: GAP }]}
    >
      <View
        style={[
          styles.imageWrap,
          {
            height: imageH,
            backgroundColor: isDark ? colors.surface : colors.chip,
          },
        ]}
      >
        <Image
          source={item.image}
          contentFit="cover"
          contentPosition="center"
          style={styles.image}
          recyclingKey={item.id}
        />
      </View>
      <View style={styles.metaRow}>
        <Text
          style={[styles.cardTitle, { color: colors.text }]}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.mediaId ? 'Delete progress photo' : item.title}
          onPress={() => {
            if (!item.mediaId) return;
            Alert.alert('Delete progress photo?', 'This photo will be removed from your private gallery.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  mediaApi
                    .remove(item.mediaId!)
                    .then(() => onDeleted(item.id))
                    .catch((err: unknown) => Alert.alert('Photo not deleted', describeApiError(err)));
                },
              },
            ]);
          }}
          hitSlop={8}
        >
          <MoreHorizontal size={16} color={colors.textMuted} strokeWidth={2.2} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function GalleryLightbox({
  items,
  visible,
  index,
  onClose,
  onChangeIndex,
}: {
  items: ProgressGalleryItem[];
  visible: boolean;
  index: number;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<ProgressGalleryItem>>(null);
  const pageW = width;
  const sidePad = 12;
  const frameW = pageW - sidePad * 2;
  const maxStageH = Math.round(height * 0.74);

  const item = items[index] ?? items[0];
  const canPrev = index > 0;
  const canNext = index < items.length - 1;

  /** Frame sized to each photo’s real aspect — no letterbox inside the card. */
  const frameSizeFor = (ratio: number) => {
    let w = frameW;
    let h = Math.round(w * ratio);
    if (h > maxStageH) {
      h = maxStageH;
      w = Math.round(h / ratio);
    }
    return { w, h };
  };

  const listH = useMemo(() => {
    let max = 240;
    for (const slide of items) {
      let h = Math.round(frameW * slide.heightRatio);
      if (h > maxStageH) h = maxStageH;
      max = Math.max(max, h);
    }
    return max;
  }, [frameW, maxStageH, items]);

  const closeBtnBg = isDark
    ? 'rgba(255,255,255,0.92)'
    : 'rgba(255,255,255,0.96)';
  const closeBtnBorder = isDark
    ? 'rgba(255,255,255,0.55)'
    : 'rgba(0,0,0,0.12)';
  /** Lighter discs + thicker borders so prev/next read clearly on photos. */
  const navBtnBg = isDark
    ? 'rgba(255,255,255,0.94)'
    : 'rgba(255,255,255,0.98)';
  const navBtnBorder = isDark
    ? 'rgba(255,255,255,0.85)'
    : 'rgba(0,0,0,0.16)';
  const navIconColor = '#111111';
  const closeIconColor = '#111111';

  useEffect(() => {
    if (!visible) return;
    const id = requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index, animated: false });
    });
    return () => cancelAnimationFrame(id);
  }, [visible, index]);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(items.length - 1, next));
    onChangeIndex(clamped);
    listRef.current?.scrollToIndex({ index: clamped, animated: true });
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / pageW);
    if (next !== index && next >= 0 && next < items.length) {
      onChangeIndex(next);
    }
  };

  if (!item) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.lightboxRoot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close preview"
          onPress={onClose}
          style={styles.lightboxBackdrop}
        />

        <View
          style={[
            styles.lightboxShell,
            {
              paddingTop: Math.max(insets.top, 14),
              paddingBottom: Math.max(insets.bottom, 14),
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.lightboxHeader} pointerEvents="box-none">
            <View style={styles.headerSpacer} />
            <Text style={styles.lightboxTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.roundBtn,
                {
                  backgroundColor: closeBtnBg,
                  borderColor: closeBtnBorder,
                },
              ]}
            >
              <X size={18} color={closeIconColor} strokeWidth={2.2} />
            </Pressable>
          </View>

          <View style={[styles.stageWrap, { height: listH }]}>
            <FlatList
              ref={listRef}
              horizontal
              pagingEnabled
              data={items}
              keyExtractor={(entry) => entry.id}
              showsHorizontalScrollIndicator={false}
              bounces
              decelerationRate="fast"
              onMomentumScrollEnd={onMomentumEnd}
              getItemLayout={(_, i) => ({
                length: pageW,
                offset: pageW * i,
                index: i,
              })}
              initialScrollIndex={index}
              style={{ width: pageW, height: listH }}
              renderItem={({ item: slide }) => {
                const { w, h } = frameSizeFor(slide.heightRatio);
                return (
                  <View
                    style={{
                      width: pageW,
                      height: listH,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <View
                      style={[styles.lightboxStage, { width: w, height: h }]}
                    >
                      <Image
                        source={slide.image}
                        contentFit="cover"
                        contentPosition="center"
                        style={{ width: w, height: h }}
                        recyclingKey={`lightbox-${slide.id}`}
                      />
                    </View>
                  </View>
                );
              }}
            />

            <View style={styles.navRow} pointerEvents="box-none">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous photo"
                disabled={!canPrev}
                onPress={() => goTo(index - 1)}
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: navBtnBg,
                    borderColor: navBtnBorder,
                    opacity: canPrev ? 1 : 0.35,
                  },
                ]}
              >
                <ChevronLeft
                  size={22}
                  color={navIconColor}
                  strokeWidth={2.1}
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next photo"
                disabled={!canNext}
                onPress={() => goTo(index + 1)}
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: navBtnBg,
                    borderColor: navBtnBorder,
                    opacity: canNext ? 1 : 0.35,
                  },
                ]}
              >
                <ChevronRight
                  size={22}
                  color={navIconColor}
                  strokeWidth={2.1}
                />
              </Pressable>
            </View>
          </View>

          <Text style={styles.lightboxCounter}>
            {index + 1} / {items.length}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 4,
  },
  heading: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
  },
  sub: {
    marginTop: 4,
    marginBottom: 14,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  masonry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  column: {
    flexGrow: 0,
  },
  card: {
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  metaRow: {
    marginTop: 8,
    paddingHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  lightboxRoot: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
  },
  lightboxBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  lightboxShell: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxHeader: {
    width: '100%',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  headerSpacer: {
    width: 44,
  },
  lightboxTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
    color: '#FFFFFF',
  },
  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageWrap: {
    width: '100%',
    justifyContent: 'center',
  },
  lightboxStage: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
  navRow: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    zIndex: 4,
  },
  navBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  lightboxCounter: {
    marginTop: 16,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.7)',
  },
});
