import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';

export function MediaPreview({ uri, kind }: { uri: string; kind: 'image' | 'video' }) {
  if (kind === 'video') return <VideoPreview uri={uri} />;
  return <Image source={{ uri }} style={styles.media} contentFit="cover" />;
}

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });
  return (
    <View style={styles.media}>
      <VideoView style={styles.media} player={player} nativeControls fullscreenOptions={{ enable: true }} />
    </View>
  );
}

const styles = StyleSheet.create({
  media: { width: '100%', height: 220, borderRadius: 16, overflow: 'hidden' },
});
