import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, ChevronLeft } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

/**
 * Edit Profile — matches the dark reference: back chip, avatar + camera, field card, CTAs.
 */
export function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [fullName, setFullName] = useState('Your Name');
  const [phone, setPhone] = useState('0000-0000-0000');
  const [email, setEmail] = useState('youremail@email.com');
  const [username, setUsername] = useState('@yourname');

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/profile');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={styles.backBtn}
        >
          <ChevronLeft size={22} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <Text style={styles.topTitle}>Edit Profile</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.avatarBlock}>
          <View style={styles.avatarWrap}>
            <Image
              source={require('../../../../assets/avatars/dummy-user.jpg')}
              style={styles.avatar}
              contentFit="cover"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            style={styles.cameraBadge}
          >
            <Camera
              size={17}
              color={colors.primaryForeground}
              strokeWidth={2.45}
            />
          </Pressable>
        </View>

        <View style={styles.fieldsCard}>
          <FieldRow
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            colors={colors}
          />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <FieldRow
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            colors={colors}
            keyboardType="phone-pad"
          />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <FieldRow
            label="Email"
            value={email}
            onChangeText={setEmail}
            colors={colors}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <FieldRow
            label="Username"
            value={username}
            onChangeText={setUsername}
            colors={colors}
            autoCapitalize="none"
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save changes"
          style={styles.saveBtn}
        >
          <Text style={styles.saveText}>Save Changes</Text>
        </Pressable>
      </ScrollView>

      <View
        style={[
          styles.deleteWrap,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete account"
          style={styles.deleteBtn}
        >
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>
      </View>
    </View>
  );
}

function FieldRow({
  label,
  value,
  onChangeText,
  colors,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  colors: ThemeColors;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  return (
    <View style={stylesRow.row}>
      <Text style={[stylesRow.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        style={[stylesRow.value, { color: colors.text }]}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}

const stylesRow = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
  },
  label: {
    flexShrink: 0,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
    paddingVertical: 0,
  },
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 22,
    },
    backBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    topSpacer: {
      width: 42,
    },
    content: {
      paddingHorizontal: 20,
      alignItems: 'stretch',
    },
    avatarBlock: {
      alignSelf: 'center',
      width: 128,
      height: 128,
      marginBottom: 28,
    },
    avatarWrap: {
      width: 128,
      height: 128,
      borderRadius: 64,
      overflow: 'hidden',
      backgroundColor: colors.chip,
    },
    avatar: {
      width: '100%',
      height: '100%',
    },
    cameraBadge: {
      position: 'absolute',
      right: 2,
      bottom: 2,
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      borderWidth: 3,
      borderColor: colors.background,
    },
    fieldsCard: {
      backgroundColor: colors.card,
      borderRadius: 22,
      overflow: 'hidden',
      marginBottom: 28,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 18,
    },
    saveBtn: {
      minHeight: 56,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveText: {
      fontSize: 17,
      lineHeight: 22,
      fontFamily: 'Inter_700Bold',
      color: colors.primaryForeground,
    },
    deleteWrap: {
      paddingHorizontal: 20,
      paddingTop: 8,
      backgroundColor: colors.background,
    },
    deleteBtn: {
      minHeight: 56,
      borderRadius: 999,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteText: {
      fontSize: 16,
      lineHeight: 21,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
  });
}
