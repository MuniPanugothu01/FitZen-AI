import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import {
  ACTIVITY_LEVELS,
  DIETS,
  EXPERIENCE_LEVELS,
  FITNESS_GOALS,
  SESSION_DURATIONS,
  WORKOUT_FREQUENCIES,
  WORKOUT_LOCATIONS,
  type Profile,
} from '@fitzen/contracts';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { DEFAULT_AVATAR, useAvatarSource } from '@/src/features/profile/hooks/useAvatarSource';
import { isPhotoPickerAvailable, pickAvatar } from '@/src/features/profile/utils/pickPhoto';
import {
  buildProfileUpdate,
  heightUnit,
  mapServerErrors,
  toEditForm,
  weightUnit,
  type FormErrors,
  type ProfileEditForm,
} from '@/src/features/profile/utils/profileEditForm';
import {
  ACTIVITY_LEVEL_LABELS,
  DIET_LABELS,
  EXPERIENCE_LABELS,
  FREQUENCY_LABELS,
  GOAL_LABELS,
  LOCATION_LABELS,
} from '@/src/features/profile/utils/profileFormat';
import { ApiError, describeApiError } from '@/src/lib/api/errors';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const goBack = () => {
  if (router.canGoBack()) router.back();
  else router.navigate('/profile');
};

/**
 * Edit Profile — back chip, avatar, field card, choice groups, save CTA.
 * Changes are saved with PATCH /v1/profile; the screen only reflects them
 * after the server confirms.
 */
export function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { profile, status, fromCache } = useProfile();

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

      {profile ? (
        // Edits survive a reload after a conflict; changes are diffed against the latest version.
        <EditForm key={profile.userId} profile={profile} offline={fromCache} />
      ) : (
        <View style={styles.centered}>
          {status === 'loading' ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.mutedText}>Your profile isn&apos;t available right now.</Text>
          )}
        </View>
      )}
    </View>
  );
}

function EditForm({ profile, offline }: { profile: Profile; offline: boolean }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { user } = useAuth();
  const { update, refresh, uploadAvatar } = useProfile();
  const avatarSource = useAvatarSource();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [form, setForm] = useState<ProfileEditForm>(() => toEditForm(profile));
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hUnit = heightUnit(profile.unitSystem);
  const wUnit = weightUnit(profile.unitSystem);

  const set = <K extends keyof ProfileEditForm>(key: K, value: ProfileEditForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  };

  const changePhoto = async () => {
    if (uploadingPhoto) return;
    if (offline) {
      Alert.alert('You’re offline', 'Connect to the internet to change your photo.');
      return;
    }
    if (!isPhotoPickerAvailable()) {
      Alert.alert('Update needed', 'This version of the app can’t open your photos yet. Install the latest build and try again.');
      return;
    }
    try {
      const photo = await pickAvatar();
      if (!photo) return;
      setUploadingPhoto(true);
      await uploadAvatar({ mimeType: photo.mimeType, data: photo.data });
    } catch (err) {
      Alert.alert('Photo not updated', err instanceof ApiError ? describeApiError(err) : 'We couldn’t use that photo. Try another one.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const save = async () => {
    if (saving) return;
    setFormError(null);
    const result = buildProfileUpdate(form, profile);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    if (!result.update) {
      goBack();
      return;
    }
    setSaving(true);
    try {
      await update(result.update);
      goBack();
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'conflict') {
        setFormError('Your profile changed on another device. We loaded the latest version; please review and save again.');
        await refresh({ force: true });
      } else if (err instanceof ApiError && err.kind === 'validation' && err.details.length) {
        const mapped = mapServerErrors(err.details);
        setErrors(mapped.fields);
        setFormError(mapped.other);
      } else {
        setFormError(describeApiError(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 90 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.avatarBlock}>
          <View style={styles.avatarWrap}>
            <Image
              source={avatarSource}
              placeholder={DEFAULT_AVATAR}
              style={styles.avatar}
              contentFit="cover"
              transition={150}
            />
            {uploadingPhoto ? (
              <View style={styles.avatarBusy}>
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            accessibilityState={{ disabled: uploadingPhoto || offline, busy: uploadingPhoto }}
            disabled={uploadingPhoto}
            onPress={changePhoto}
            hitSlop={8}
            style={styles.cameraBadge}
          >
            <Camera size={19} color={colors.primaryForeground} strokeWidth={2.5} />
          </Pressable>
        </View>

        <View style={styles.fieldsCard}>
          <FieldRow label="Full name" value={form.displayName} onChangeText={(v) => set('displayName', v)} error={errors.displayName} colors={colors} autoCapitalize="words" />
          <Divider colors={colors} />
          <FieldRow label="Email" value={user?.email ?? ''} colors={colors} readOnly />
          <Divider colors={colors} />
          <FieldRow label={`Height (${hUnit})`} value={form.height} onChangeText={(v) => set('height', v)} error={errors.height} colors={colors} keyboardType="decimal-pad" />
          <Divider colors={colors} />
          <FieldRow label={`Weight (${wUnit})`} value={form.weight} onChangeText={(v) => set('weight', v)} error={errors.weight} colors={colors} keyboardType="decimal-pad" />
          <Divider colors={colors} />
          <FieldRow label={`Target (${wUnit})`} value={form.targetWeight} onChangeText={(v) => set('targetWeight', v)} error={errors.targetWeight} colors={colors} keyboardType="decimal-pad" />
        </View>

        <ChoiceGroup title="Goal" options={FITNESS_GOALS} labels={GOAL_LABELS} value={form.fitnessGoal} onChange={(v) => set('fitnessGoal', v)} error={errors.fitnessGoal} colors={colors} />
        <ChoiceGroup title="Activity level" options={ACTIVITY_LEVELS} labels={ACTIVITY_LEVEL_LABELS} value={form.activityLevel} onChange={(v) => set('activityLevel', v)} colors={colors} />
        <ChoiceGroup title="Experience" options={EXPERIENCE_LEVELS} labels={EXPERIENCE_LABELS} value={form.experienceLevel} onChange={(v) => set('experienceLevel', v)} colors={colors} />
        <ChoiceGroup title="Workout location" options={WORKOUT_LOCATIONS} labels={LOCATION_LABELS} value={form.workoutLocation} onChange={(v) => set('workoutLocation', v)} colors={colors} />
        <ChoiceGroup title="Frequency" options={WORKOUT_FREQUENCIES} labels={FREQUENCY_LABELS} value={form.workoutFrequency} onChange={(v) => set('workoutFrequency', v)} colors={colors} />
        <ChoiceGroup
          title="Session length"
          options={SESSION_DURATIONS}
          labels={Object.fromEntries(SESSION_DURATIONS.map((d) => [d, `${d} min`])) as Record<(typeof SESSION_DURATIONS)[number], string>}
          value={form.sessionDurationMin}
          onChange={(v) => set('sessionDurationMin', v)}
          colors={colors}
        />
        <ChoiceGroup title="Diet" options={DIETS} labels={DIET_LABELS} value={form.diet} onChange={(v) => set('diet', v)} colors={colors} />

        <Text style={styles.hint}>
          Allergies, health details and preferences are edited from onboarding answers and will move here in a later update.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        {offline ? <Text style={styles.formError}>You&apos;re offline. Connect to save changes.</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save changes"
          accessibilityState={{ disabled: saving || offline, busy: saving }}
          disabled={saving || offline}
          onPress={save}
          style={[styles.saveBtn, (saving || offline) && styles.saveBtnDisabled]}
        >
          {saving ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={styles.saveText}>Save Changes</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete account"
          onPress={() => Alert.alert('Delete account', 'Account deletion is not available in the app yet.')}
          style={styles.deleteBtn}
        >
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>
      </View>
    </>
  );
}

function Divider({ colors }: { colors: ThemeColors }) {
  return <View style={{ height: StyleSheet.hairlineWidth, marginLeft: 18, backgroundColor: colors.border }} />;
}

function FieldRow({
  label,
  value,
  onChangeText,
  error,
  colors,
  keyboardType,
  autoCapitalize = 'none',
  readOnly,
}: {
  label: string;
  value: string;
  onChangeText?: (next: string) => void;
  error?: string;
  colors: ThemeColors;
  keyboardType?: 'default' | 'decimal-pad';
  autoCapitalize?: 'none' | 'words';
  readOnly?: boolean;
}) {
  return (
    <View>
      <View style={stylesRow.row}>
        <Text style={[stylesRow.label, { color: colors.textMuted }]}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          editable={!readOnly}
          accessibilityLabel={label}
          style={[stylesRow.value, { color: readOnly ? colors.textMuted : colors.text }]}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
        />
      </View>
      {error ? <Text style={[stylesRow.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

function ChoiceGroup<T extends string | number>({
  title,
  options,
  labels,
  value,
  onChange,
  error,
  colors,
}: {
  title: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (next: T) => void;
  error?: string;
  colors: ThemeColors;
}) {
  return (
    <View style={stylesChoice.group}>
      <Text style={[stylesChoice.title, { color: colors.text }]}>{title}</Text>
      <View style={stylesChoice.chips}>
        {options.map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={String(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(option)}
              style={[stylesChoice.chip, { backgroundColor: active ? colors.primary : colors.chip }]}
            >
              <Text style={[stylesChoice.chipText, { color: active ? colors.primaryForeground : colors.text }]}>
                {labels[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={[stylesRow.error, { color: colors.danger, paddingHorizontal: 0 }]}>{error}</Text> : null}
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
  error: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
});

const stylesChoice = StyleSheet.create({
  group: {
    marginBottom: 18,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_600SemiBold',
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
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    mutedText: {
      fontSize: 14,
      lineHeight: 19,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
      textAlign: 'center',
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
    avatarBusy: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.35)',
    },
    cameraBadge: {
      position: 'absolute',
      right: -2,
      bottom: 0,
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      borderWidth: 4,
      borderColor: colors.background,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.18,
      shadowRadius: 4,
      elevation: 4,
      zIndex: 2,
    },
    fieldsCard: {
      backgroundColor: colors.card,
      borderRadius: 22,
      overflow: 'hidden',
      marginBottom: 24,
    },
    hint: {
      fontSize: 12,
      lineHeight: 17,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
      marginTop: 4,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 8,
      gap: 10,
      backgroundColor: colors.background,
    },
    formError: {
      fontSize: 13,
      lineHeight: 18,
      fontFamily: 'Inter_500Medium',
      color: colors.danger,
      textAlign: 'center',
    },
    saveBtn: {
      minHeight: 56,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnDisabled: {
      opacity: 0.55,
    },
    saveText: {
      fontSize: 17,
      lineHeight: 22,
      fontFamily: 'Inter_700Bold',
      color: colors.primaryForeground,
    },
    deleteBtn: {
      minHeight: 48,
      borderRadius: 999,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteText: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
  });
}
