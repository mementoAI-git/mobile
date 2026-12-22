import React, { useCallback, useMemo, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { SheetTextInput } from '@/components/sheets/SheetScrollView';
import { TextInput } from '@/components/ui/TextInput';
import { AccountAvatar } from '@/components/ui/AccountAvatar';
import { useDigitalMindStore } from '@/store/digital-mind.store';
import { put } from '@/api/mutations';
import endpoint from '@/api/endpoint';
import { toast } from '@/components/ui/Toast';
import { DEFAULT_DIGITAL_MIND, DIGITAL_MIND_NAME_LIMIT, normalizeDigitalMind } from '@/features/chat/digital-mind';
import { SheetHeader } from './SheetHeader';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP } from '@/features/layout/sheet-safe-area';

/**
 * Names your Memento. The chat shows your own profile photo, like the web app,
 * so there is no avatar shape or colour to pick here.
 */
export function DigitalMindSheet({ userId, onClose }: { userId: string; onClose: () => void }) {
  const saved = useDigitalMindStore(state => state.profiles[userId]);
  const saveProfile = useDigitalMindStore(state => state.save);
  const [draft, setDraft] = useState(() => normalizeDigitalMind(saved));
  const preview = useMemo(() => normalizeDigitalMind(draft), [draft]);
  const changeName = useCallback((name: string) => setDraft(value => ({ ...value, name })), []);
  const save = useCallback(() => {
    if (!userId) return;
    Keyboard.dismiss(); saveProfile(userId, preview); onClose();
    // Saved on the account so it follows the member to the web app and other devices.
    put(endpoint.userDigitalMind, preview).catch(() => {
      toast('Couldn’t save your Memento to your account. Please try again.', 'error');
    });
  }, [userId, saveProfile, preview, onClose]);
  // Like Edit profile: the ✓ in the header saves, the ✕ discards.
  return <View style={{ gap: SHEET_GROUP_GAP }}>
    <SheetHeader title="Customize your Memento" onClose={onClose} closeLabel="Close customization"
      onDone={save} doneLabel="Save" doneDisabled={!userId} />
    <View style={{ gap: SHEET_SECTION_GAP }}>
      <View className="items-center py-2">
        <AccountAvatar size={128} />
      </View>
      <TextInput label="Name" accessibilityLabel="Digital mind name" value={draft.name} onChangeText={changeName} placeholder={DEFAULT_DIGITAL_MIND.name}
        maxLength={DIGITAL_MIND_NAME_LIMIT} returnKeyType="done" variant="rounded" InputComponent={SheetTextInput} />
    </View>
  </View>;
}
