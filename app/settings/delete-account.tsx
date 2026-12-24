import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import { Button, Checkbox, ResponsiveScreen, TextInput } from '@/components/ui';
import { toast } from '@/components/ui/Toast';
import { SheetHeader } from '@/components/sheets/SheetHeader';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import { TYPE } from '@/constants/typography';
import { useDeleteAccount } from '@/hooks/mutations/use-auth-mutations';
import { useSubscription } from '@/hooks/queries/use-subscription';
import { iapService } from '@/features/billing/iap-service';
import { useUiStore, useUserStore } from '@/store';
import {
  buildDeleteAccountPayload,
  DELETE_CONFIRMATION_WORD,
  deletionReasonLabel,
  getStoreSubscriptionNotice,
  isDeletionConfirmed,
  maskEmail,
  type DeletionReason,
} from '@/features/account-deletion/deletion';

type Step = 'overview' | 'confirm';

/** Delete my account: what happens and why you're leaving, then type DELETE to confirm. */
export default function DeleteAccountScreen() {
  const COLORS = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const openSheet = useUiStore((s) => s.openSheet);
  const email = useUserStore((s) => s.user?.email);
  const { isProOrAbove, summary } = useSubscription();
  const storeNotice = isProOrAbove ? getStoreSubscriptionNotice(summary?.provider, Platform.OS) : null;
  const deleteAccount = useDeleteAccount();

  const [step, setStep] = useState<Step>('overview');
  const [reason, setReason] = useState<DeletionReason | null>(null);
  const [details, setDetails] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [exportData, setExportData] = useState(false);
  const busy = deleteAccount.isPending;

  const leave = useCallback(() => {
    if (busy) return;
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings/privacy');
  }, [busy, router]);

  /** Deleting the account doesn't stop store billing; open the store's subscription settings. */
  const manageSubscription = useCallback(() => {
    if (!storeNotice) return;
    void iapService.openSubscriptionManagement(undefined, storeNotice.store);
  }, [storeNotice]);

  const chooseReason = useCallback(() => {
    openSheet('delete-account-reason', {
      reason,
      details,
      onSave: (nextReason: DeletionReason | null, nextDetails: string) => {
        setReason(nextReason);
        setDetails(nextDetails);
      },
    });
  }, [details, openSheet, reason]);

  const startDeletion = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStep('confirm');
  }, []);

  const confirmed = isDeletionConfirmed(confirmation);

  const deleteNow = useCallback(async () => {
    if (!confirmed || busy) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    try {
      // On success the session ends and the app returns to sign-in.
      await deleteAccount.mutateAsync(buildDeleteAccountPayload({ reason, details, exportData }));
    } catch {
      toast('We couldn’t delete your account. Please try again.', 'error');
    }
  }, [busy, confirmed, deleteAccount, details, exportData, reason]);

  const strong = { ...TYPE.bodyStrong, color: COLORS.textStrong };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ResponsiveScreen maxWidth={720}>
          <SheetHeader
            title={step === 'overview' ? 'Delete my account' : 'One final step'}
            onClose={leave}
            closeLabel="Close and keep my account"
            style={{ paddingTop: 12 }}
          />

          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 24, paddingBottom: 24, gap: 24 }}
          >
            {step === 'overview' ? (
              <>
                {/* Same words as web: one short paragraph, then an optional reason. */}
                <Text style={{ ...TYPE.body, color: COLORS.textWeak }}>
                  You’ll be logged out right away. Log in within <Text style={strong}>14 days</Text> to restore your
                  account; after that, your data is permanently deleted.
                  {isProOrAbove ? <Text style={strong}> Your Pro plan benefits end immediately.</Text> : null}
                </Text>

                {storeNotice ? (
                  <SettingsListGroup footer={storeNotice.body}>
                    <SettingsListRow label="Manage subscription" onPress={manageSubscription} />
                  </SettingsListGroup>
                ) : null}

                <SettingsListGroup>
                  <SettingsListRow
                    label="Why are you leaving?"
                    value={reason ? deletionReasonLabel(reason) : 'Optional'}
                    onPress={chooseReason}
                    accessibilityLabel={`Why are you leaving? ${reason ? deletionReasonLabel(reason) : 'Optional'}`}
                  />
                </SettingsListGroup>
              </>
            ) : (
              <>
                <TextInput
                  bordered
                  label={`Type “${DELETE_CONFIRMATION_WORD}” to confirm`}
                  value={confirmation}
                  onChangeText={setConfirmation}
                  placeholder={DELETE_CONFIRMATION_WORD}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="off"
                  editable={!busy}
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
                  <Checkbox checked={exportData} onCheckedChange={setExportData} disabled={busy} size={22} />
                  <Text
                    onPress={() => !busy && setExportData((value) => !value)}
                    style={{ ...TYPE.body, color: COLORS.textStrong, flex: 1 }}
                  >
                    Email me a copy of my data{email ? ` (${maskEmail(email)})` : ''}
                  </Text>
                </View>
              </>
            )}
          </ScrollView>

          <View style={{ gap: 12, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16) }}>
            {step === 'overview' ? (
              <Button variant="destructive" size="lg" rounded="full" className="h-14 w-full" onPress={startDeletion}>
                Continue
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="lg"
                rounded="full"
                className="h-14 w-full"
                disabled={!confirmed || busy}
                loading={busy}
                onPress={() => void deleteNow()}
              >
                {busy ? 'Deleting…' : 'Delete account'}
              </Button>
            )}
            <Button variant="secondary" size="lg" rounded="full" className="h-14 w-full" disabled={busy} onPress={leave}>
              Cancel
            </Button>
          </View>
        </ResponsiveScreen>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
