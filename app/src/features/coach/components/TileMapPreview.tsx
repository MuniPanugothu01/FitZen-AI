import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { MapPin } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';

const TILE = 256;

function tileUrl(
  style: 'voyager' | 'dark_all',
  z: number,
  x: number,
  y: number,
) {
  const sub = 'abcd'[(x + y) % 4];
  return `https://${sub}.basemaps.cartocdn.com/rastertiles/${style}/${z}/${x}/${y}@2x.png`;
}

/** Web-mercator world pixel position (at TILE size) for a coordinate. */
function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const latRad = (lat * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n * TILE;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
    n *
    TILE;
  return { x, y };
}

/**
 * Lightweight static map — street tiles centred on a pin, no native module.
 */
export function TileMapPreview({
  lat,
  lng,
  zoom = 15,
  height = 180,
}: {
  lat: number;
  lng: number;
  zoom?: number;
  height?: number;
}) {
  const { colors, isDark } = useTheme();
  const [width, setWidth] = useState(0);
  const style = isDark ? 'dark_all' : 'voyager';

  const tiles: { key: string; uri: string; left: number; top: number }[] = [];
  if (width > 0) {
    const center = project(lat, lng, zoom);
    const originX = center.x - width / 2;
    const originY = center.y - height / 2;
    const maxIndex = 2 ** zoom - 1;
    const x0 = Math.floor(originX / TILE);
    const x1 = Math.floor((originX + width) / TILE);
    const y0 = Math.max(0, Math.floor(originY / TILE));
    const y1 = Math.min(maxIndex, Math.floor((originY + height) / TILE));
    for (let tx = x0; tx <= x1; tx++) {
      for (let ty = y0; ty <= y1; ty++) {
        const wrappedX =
          ((tx % (maxIndex + 1)) + maxIndex + 1) % (maxIndex + 1);
        tiles.push({
          key: `${tx}-${ty}`,
          uri: tileUrl(style, zoom, wrappedX, ty),
          left: tx * TILE - originX,
          top: ty * TILE - originY,
        });
      }
    }
  }

  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={[
        styles.map,
        { height, backgroundColor: isDark ? '#1E1E1E' : '#EDEAE3' },
      ]}
    >
      {tiles.map((tile) => (
        <Image
          key={tile.key}
          source={{ uri: tile.uri }}
          style={[styles.tile, { left: tile.left, top: tile.top }]}
          cachePolicy="memory-disk"
          transition={150}
        />
      ))}

      <View pointerEvents="none" style={styles.pinWrap}>
        <View style={[styles.pulse, { backgroundColor: colors.primary }]} />
        <View style={styles.pin}>
          <MapPin
            size={34}
            color="#111111"
            fill={colors.primary}
            strokeWidth={2}
          />
        </View>
      </View>

      <Text style={styles.attribution}>© OpenStreetMap © CARTO</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  tile: {
    position: 'absolute',
    width: TILE,
    height: TILE,
  },
  pinWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    opacity: 0.35,
  },
  pin: {
    transform: [{ translateY: -15 }],
  },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    fontSize: 9,
    color: 'rgba(0,0,0,0.55)',
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: 'hidden',
  },
});
