import { useCallback, useMemo, useRef, useState } from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import * as Haptics from '@/lib/haptics';
import { toast } from '@/components/ui/Toast';
import { useUpdateMemory } from '@/hooks/mutations/use-memory-mutations';
import {
  buildMemoryAudiencePayload,
  deriveMemoryAudience,
  formatMemoryAudienceLabel,
  type MemoryAudienceSelection,
} from '@/features/memories/memory-audience';
import type { PrivacyMode } from '@/components/sheets/PublishPrivacySheet';
import type { IMemory } from '@/types';

/** Splits typed text into lowercase tags (spaces and commas separate them). */
export function parseTags(text: string): string[] {
  return text.split(/[\s,]+/).map((part) => part.trim().toLowerCase()).filter(Boolean);
}

/**
 * The Story details edit (who can see it, tags) shared by the iOS Form and the Android
 * sheet. Nothing is saved until `save` (the ✓); closing discards the draft.
 */
export function useStoryDetailsDraft(memory: IMemory, onClose?: () => void) {
  const { mutate: updateMemory, isPending } = useUpdateMemory(memory._id);
  const originalAudience = useMemo(() => deriveMemoryAudience(memory), [memory]);
  const [audience, setAudience] = useState<MemoryAudienceSelection>(originalAudience);
  const [tags, setTags] = useState<string[]>(memory.tags ?? []);
  const privacySheetRef = useRef<BottomSheetModal>(null);

  const addTags = useCallback((parts: string[]) => {
    if (!parts.length) return;
    setTags((previous) => [...previous, ...parts.filter((part, i) => !previous.includes(part) && parts.indexOf(part) === i)]);
  }, []);
  const removeTag = useCallback((tag: string) => {
    void Haptics.selectionAsync();
    setTags((previous) => previous.filter((t) => t !== tag));
  }, []);

  /** `pendingInput`: text still in the tag field, kept as tags too. */
  const save = useCallback((pendingInput = '') => {
    const allTags = [...tags, ...parseTags(pendingInput).filter((t) => !tags.includes(t))];
    const tagsChanged = JSON.stringify([...allTags].sort()) !== JSON.stringify([...(memory.tags ?? [])].sort());
    const audienceChanged = JSON.stringify(buildMemoryAudiencePayload(audience)) !== JSON.stringify(buildMemoryAudiencePayload(originalAudience));
    if (!tagsChanged && !audienceChanged) { onClose?.(); return; }
    updateMemory(
      { tags: allTags, ...(audienceChanged ? buildMemoryAudiencePayload(audience) : {}) },
      {
        onSuccess: () => { toast('Story updated', 'success'); onClose?.(); },
        onError: () => toast('Could not save changes', 'error'),
      },
    );
  }, [audience, memory.tags, onClose, originalAudience, tags, updateMemory]);

  const openAudience = useCallback(() => {
    void Haptics.selectionAsync();
    privacySheetRef.current?.present();
  }, []);

  const toggleIn = useCallback((key: 'beneficiaryIds' | 'groupIds') => (id: string) => setAudience((current) => ({
    ...current,
    [key]: current[key].includes(id) ? current[key].filter((value) => value !== id) : [...current[key], id],
  })), []);

  /** Props for the PublishPrivacySheet that picks who can see the story. */
  const privacySheetProps = {
    ref: privacySheetRef,
    mode: (audience.mode === 'everyone' ? 'all' : audience.mode) as PrivacyMode,
    selectedBeneficiaryIds: audience.beneficiaryIds,
    selectedGroupIds: audience.groupIds,
    onModeChange: (mode: PrivacyMode) => setAudience((current) => ({ ...current, mode: mode === 'all' ? 'everyone' : mode })),
    onToggleBeneficiary: toggleIn('beneficiaryIds'),
    onToggleGroup: toggleIn('groupIds'),
    onApply: (mode: PrivacyMode, beneficiaryIds: string[], groupIds: string[]) => {
      setAudience({ mode: mode === 'all' ? 'everyone' : mode, beneficiaryIds, groupIds });
      privacySheetRef.current?.dismiss();
    },
    onClose: () => privacySheetRef.current?.dismiss(),
  };

  return {
    audienceLabel: formatMemoryAudienceLabel(audience),
    tags, addTags, removeTag, save, isPending, openAudience, privacySheetProps,
  };
}
