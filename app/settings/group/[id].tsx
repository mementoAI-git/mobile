import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import UserPlus from 'lucide-react-native/icons/user-plus';
import * as Haptics from '@/lib/haptics';
import { useUiStore } from '@/store';
import { useGroups } from '@/hooks/queries/use-groups';
import { useBeneficiaries } from '@/hooks/queries/use-beneficiaries';
import { useRemoveGroupMember } from '@/hooks/mutations/use-group-mutations';
import { COLORS as LIGHT_COLORS } from '@/constants/tokens';
import { Button, ResponsiveScreen, Skeleton } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { PersonCard } from '@/components/beneficiaries/PersonCard';
import { SettingsListGroup } from '@/components/settings/SettingsList';
import { OptionsMenuButton } from '@/components/ui/OptionsMenuButton';
import { normalizeCollection } from '@/features/beneficiaries/collections';
import { groupCardDetails, isGroupMember } from '@/features/beneficiaries/people-cards';
import { GROUP_COLOR_PALETTE } from '@/features/beneficiaries/sheet-forms';
import { TYPE } from '@/constants/typography';
import type { IBeneficiary, IGroup } from '@/types';

// Web --group-on-color: dark ink on the pastel group colours in every theme.
const GROUP_ON_COLOR = LIGHT_COLORS.textStrong;

/** Mirrors web group-detail-page.tsx: coloured summary, "Group members" and member cards. */
export default function GroupDetailScreen() {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const openSheet = useUiStore((s) => s.openSheet);

  const { data: groupsData, isLoading: loadingGroups } = useGroups();
  const { data: beneficiariesData, isLoading: loadingBeneficiaries } = useBeneficiaries();
  const { mutateAsync: removeGroupMember } = useRemoveGroupMember();

  const group = useMemo(
    () => normalizeCollection<IGroup>(groupsData).find((item) => item._id === id) ?? null,
    [groupsData, id],
  );

  // People whose groups include this one, plus anyone the group lists directly.
  const members = useMemo(() => {
    const people = normalizeCollection<IBeneficiary>(beneficiariesData);
    return id ? people.filter((person) => isGroupMember(person, group, id)) : [];
  }, [beneficiariesData, group, id]);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings/beneficiaries');
  }, [router]);

  const handleAddMember = useCallback(() => {
    openSheet('add-member-to-group', { groupId: group?._id });
  }, [openSheet, group]);

  const handleEditGroup = useCallback(() => {
    if (!group) return;
    openSheet('create-group', { editData: group });
  }, [openSheet, group]);

  const handleRemoveMember = useCallback((member: IBeneficiary) => {
    Haptics.selectionAsync();
    const name = member.name || member.email || 'this person';
    openSheet('security-confirmation', {
      kind: 'remove-member',
      title: `Remove ${name} from this group?`,
      confirmLabel: 'Remove from group',
      onConfirm: async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        if (!member._id || !id) return;
        await removeGroupMember({ beneficiaryId: member._id, groupId: id });
      },
    });
  }, [id, openSheet, removeGroupMember]);

  const loading = loadingGroups || loadingBeneficiaries;
  const swatchColor = group ? GROUP_COLOR_PALETTE[group.color ?? 1]?.color ?? COLORS.info : COLORS.info;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <SettingsSubpageHeader title={group?.name || 'Group'} onBack={handleBack} />
      <ResponsiveScreen maxWidth={720}>

        {loading ? (
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Skeleton className="h-[96px] w-full rounded-[20px]" />
            <Skeleton className="h-[96px] w-full rounded-[20px]" />
          </View>
        ) : !group ? (
          <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, paddingTop: 8 }}>
            This group no longer exists.
          </Text>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 16, paddingBottom: 48, gap: 40 }}>
            <View style={[styles.summary, { backgroundColor: swatchColor }]} accessibilityLabel="Group summary">
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ ...TYPE.profileName, color: GROUP_ON_COLOR }}>{group.name}</Text>
                <Text style={{ ...TYPE.bodySmall, color: GROUP_ON_COLOR, marginTop: 4 }}>
                  {groupCardDetails(group, members.length).join('  ·  ')}
                </Text>
              </View>
              {/* One place for what you can do with the group, as on web. */}
              <OptionsMenuButton
                accessibilityLabel="Group options"
                iconColor={GROUP_ON_COLOR}
                background={LIGHT_COLORS.strokeWeak}
                items={[
                  { label: 'Add people', systemImage: 'person.badge.plus', onPress: handleAddMember },
                  { label: 'Edit group', systemImage: 'pencil', onPress: handleEditGroup },
                ]}
              />
            </View>

            <View style={{ gap: 16 }}>
              <Text style={{ ...TYPE.body, color: COLORS.textStrong }}>Group members</Text>

              {members.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={{ ...TYPE.label, color: COLORS.textStrong, textAlign: 'center' }}>No members yet</Text>
                  <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, textAlign: 'center' }}>
                    Add people from your connections.
                  </Text>
                  <Button
                    variant="secondary"
                    rounded="full"
                    className="mt-3 h-11 self-center px-4"
                    leftIcon={<UserPlus size={18} color={COLORS.textStrong} />}
                    onPress={handleAddMember}
                  >
                    Add people
                  </Button>
                </View>
              ) : (
                <SettingsListGroup accessibilityLabel="Group members">
                  {members.map((member) => (
                    <PersonCard
                      key={member._id}
                      grouped
                      name={member.name || member.email || 'Unknown person'}
                      email={member.email}
                      user={member.user}
                      details={member.relationship ? [member.relationship.charAt(0).toUpperCase() + member.relationship.slice(1)] : []}
                      onOptions={() => handleRemoveMember(member)}
                    />
                  ))}
                </SettingsListGroup>
              )}
            </View>
          </ScrollView>
        )}
      </ResponsiveScreen>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    padding: 20,
    borderRadius: 20,
  },
  empty: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 40,
    borderRadius: 20,
    backgroundColor: colors.fillWeak,
  },
});
