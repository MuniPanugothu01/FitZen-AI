import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Heart, MessageCircle, MoreHorizontal, Send } from 'lucide-react-native';
import { COMMENT_TEXT_MAX, type Comment, type Post } from '@fitzen/contracts';
import { timeAgo } from '@/src/features/profile/utils/timeAgo';
import { describeApiError } from '@/src/lib/api/errors';
import { socialApi } from '@/src/lib/api/socialApi';
import type { ThemeColors } from '@/src/theme/tokens';

const LIKED_RED = '#FF3B5C';

export function PostCard({
  post,
  avatarSource,
  placeholder,
  photoToken,
  onLike,
  onDelete,
  onCommentCount,
  colors,
}: {
  post: Post;
  avatarSource: ImageSource | number;
  placeholder: number;
  photoToken: string | null;
  onLike: (postId: string, liked: boolean) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onCommentCount: (postId: string, count: number) => void;
  colors: ThemeColors;
}) {
  const styles = createStyles(colors);
  const [liking, setLiking] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [photoAspectRatio, setPhotoAspectRatio] = useState(1);

  const toggleLike = async () => {
    if (liking) return;
    setLiking(true);
    try {
      await onLike(post.id, !post.likedByMe);
    } catch (err) {
      Alert.alert('Couldn’t update like', describeApiError(err));
    } finally {
      setLiking(false);
    }
  };

  const openMenu = () => {
    if (!post.mine) return;
    Alert.alert('Delete post?', 'This removes the post, its photo, likes and comments.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onDelete(post.id).catch((err: unknown) => Alert.alert('Post not deleted', describeApiError(err)));
        },
      },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Image source={avatarSource} placeholder={placeholder} style={styles.avatar} contentFit="cover" />
        <View style={styles.headerCopy}>
          <Text style={styles.name}>{post.authorName}</Text>
          <Text style={styles.time}>{timeAgo(post.createdAt)}</Text>
        </View>
      </View>

      {post.text ? <Text style={styles.caption}>{post.text}</Text> : null}

      {post.photoUrl && photoToken ? (
        <Image
          source={socialApi.photoSource(post.photoUrl, photoToken)}
          style={[styles.photo, { aspectRatio: photoAspectRatio }]}
          contentFit="cover"
          onLoad={({ source }) => {
            if (source.width > 0 && source.height > 0) {
              setPhotoAspectRatio(source.width / source.height);
            }
          }}
          transition={150}
          accessibilityLabel="Post photo"
        />
      ) : null}

      <View style={styles.footer}>
        <View style={styles.reactions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Comments, ${post.commentCount}`}
            onPress={() => setShowComments((v) => !v)}
            style={styles.chip}
          >
            <MessageCircle size={15} color={colors.text} strokeWidth={2.1} />
            <Text style={styles.chipText}>{post.commentCount}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={post.likedByMe ? 'Unlike' : 'Like'}
            accessibilityState={{ selected: post.likedByMe, busy: liking }}
            onPress={toggleLike}
            style={styles.chip}
          >
            <Heart
              size={15}
              color={post.likedByMe ? LIKED_RED : colors.text}
              fill={post.likedByMe ? LIKED_RED : 'transparent'}
              strokeWidth={2.1}
            />
            <Text style={styles.chipText}>{post.likeCount}</Text>
          </Pressable>
        </View>
        {post.mine ? (
          <Pressable accessibilityRole="button" accessibilityLabel="More options" onPress={openMenu} style={styles.moreBtn}>
            <MoreHorizontal size={20} color={colors.text} strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>

      {showComments ? <PostComments postId={post.id} onCount={(n) => onCommentCount(post.id, n)} colors={colors} /> : null}
    </View>
  );
}

function PostComments({ postId, onCount, colors }: { postId: string; onCount: (n: number) => void; colors: ThemeColors }) {
  const styles = createStyles(colors);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const onCountRef = useRef(onCount);
  useEffect(() => {
    onCountRef.current = onCount;
  });

  useEffect(() => {
    let cancelled = false;
    socialApi.listComments(postId).then(
      (res) => {
        if (cancelled) return;
        setComments(res.comments);
        onCountRef.current(res.commentCount);
      },
      (err: unknown) => {
        if (!cancelled) setError(describeApiError(err));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [postId]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await socialApi.addComment(postId, body);
      setComments(res.comments);
      onCount(res.commentCount);
      setText('');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.comments}>
      {comments === null && !error ? <ActivityIndicator color={colors.textMuted} /> : null}
      {comments?.length === 0 ? <Text style={styles.time}>No comments yet. Be the first.</Text> : null}
      {comments?.map((c) => (
        <View key={c.id} style={styles.comment}>
          <Text style={styles.commentText}>
            <Text style={styles.commentName}>{c.mine ? 'You' : c.authorName} </Text>
            {c.text}
          </Text>
          <Text style={styles.time}>{timeAgo(c.createdAt)}</Text>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.commentInputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Add a comment…"
          placeholderTextColor={colors.textMuted}
          maxLength={COMMENT_TEXT_MAX}
          accessibilityLabel="Comment text"
          style={styles.commentInput}
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send comment"
          disabled={!text.trim() || sending}
          onPress={send}
          style={[styles.sendBtn, (!text.trim() || sending) && styles.sendDisabled]}
        >
          {sending ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Send size={16} color={colors.primaryForeground} strokeWidth={2.4} />}
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 24, padding: 14, marginBottom: 12 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    avatar: { width: 40, height: 40, borderRadius: 20 },
    headerCopy: { flex: 1 },
    name: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter_700Bold', color: colors.text },
    time: { marginTop: 1, fontSize: 12, lineHeight: 16, fontFamily: 'Inter_400Regular', color: colors.textMuted },
    caption: { fontSize: 15, lineHeight: 21, fontFamily: 'Inter_400Regular', color: colors.text, marginBottom: 12 },
    photo: { width: '100%', borderRadius: 18, backgroundColor: colors.chip, marginBottom: 12 },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    reactions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    chip: {
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    chipText: { fontSize: 13, lineHeight: 17, fontFamily: 'Inter_600SemiBold', color: colors.text },
    moreBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
    comments: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 10 },
    comment: { gap: 2 },
    commentName: { fontFamily: 'Inter_700Bold' },
    commentText: { fontSize: 14, lineHeight: 19, fontFamily: 'Inter_400Regular', color: colors.text },
    error: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium', color: colors.danger },
    commentInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    commentInput: {
      flex: 1,
      minHeight: 38,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: colors.chip,
      fontSize: 14,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
    },
    sendBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
    sendDisabled: { opacity: 0.5 },
  });
}
