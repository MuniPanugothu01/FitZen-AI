import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { ImagePlus, X } from 'lucide-react-native';
import { POST_TEXT_MAX, type CreatePost } from '@fitzen/contracts';
import { isPhotoPickerAvailable, pickPostPhoto, type PickedPhoto } from '@/src/features/profile/utils/pickPhoto';
import { describeApiError } from '@/src/lib/api/errors';
import type { ThemeColors } from '@/src/theme/tokens';

function newKey() {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.();
  if (uuid) return uuid;
  const part = () => Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${part()}-${part()}`;
}

/**
 * Write a post with optional photo. The request key is kept until the server
 * confirms, so tapping Post again after a failure cannot create a duplicate.
 */
export function FeedComposer({
  avatar,
  onSubmit,
  colors,
}: {
  avatar: React.ReactNode;
  onSubmit: (post: CreatePost, idempotencyKey: string) => Promise<unknown>;
  colors: ThemeColors;
}) {
  const styles = createStyles(colors);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const canPost = !posting && (text.trim().length > 0 || photo !== null);

  const reset = () => {
    setText('');
    setPhoto(null);
    setRequestKey(null);
  };

  const addPhoto = async () => {
    if (!isPhotoPickerAvailable()) {
      Alert.alert('Update needed', 'This version of the app can’t open your photos yet. Install the latest build and try again.');
      return;
    }
    try {
      const picked = await pickPostPhoto();
      if (picked) {
        setPhoto(picked);
        setRequestKey(null);
      }
    } catch {
      Alert.alert('Photo not added', 'We couldn’t use that photo. Try another one.');
    }
  };

  const submit = async () => {
    if (!canPost) return;
    const key = requestKey ?? newKey();
    setRequestKey(key);
    setPosting(true);
    setError(null);
    try {
      await onSubmit(
        { text: text.trim(), ...(photo ? { photo: { mimeType: photo.mimeType, data: photo.data } } : {}) },
        key,
      );
      reset();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setPosting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {avatar}
        <TextInput
          value={text}
          onChangeText={(next) => {
            setText(next);
            setRequestKey(null);
          }}
          placeholder="Share a workout, meal or win…"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={POST_TEXT_MAX}
          accessibilityLabel="Post text"
          style={styles.input}
        />
      </View>

      {photo ? (
        <View style={styles.preview}>
          <Image source={{ uri: photo.uri }} style={styles.previewImage} contentFit="cover" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove photo"
            onPress={() => {
              setPhoto(null);
              setRequestKey(null);
            }}
            style={styles.removePhoto}
            hitSlop={8}
          >
            <X size={16} color="#FFFFFF" strokeWidth={2.6} />
          </Pressable>
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add photo" onPress={addPhoto} style={styles.photoBtn} disabled={posting}>
          <ImagePlus size={18} color={colors.text} strokeWidth={2.2} />
          <Text style={styles.photoText}>Photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Post"
          accessibilityState={{ disabled: !canPost, busy: posting }}
          disabled={!canPost}
          onPress={submit}
          style={[styles.postBtn, !canPost && styles.postBtnDisabled]}
        >
          {posting ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={styles.postText}>Post</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 24, padding: 14, marginBottom: 12, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    input: {
      flex: 1,
      minHeight: 40,
      maxHeight: 120,
      paddingTop: 10,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
    },
    preview: { borderRadius: 18, overflow: 'hidden' },
    previewImage: { width: '100%', height: 190, backgroundColor: colors.chip },
    removePhoto: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    error: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium', color: colors.danger },
    actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    photoBtn: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    photoText: { fontSize: 13, lineHeight: 17, fontFamily: 'Inter_600SemiBold', color: colors.text },
    postBtn: {
      minWidth: 84,
      minHeight: 36,
      paddingHorizontal: 18,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    postBtnDisabled: { opacity: 0.5 },
    postText: { fontSize: 14, lineHeight: 18, fontFamily: 'Inter_700Bold', color: colors.primaryForeground },
  });
}
