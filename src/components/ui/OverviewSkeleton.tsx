import React from 'react';
import { View, ScrollView } from 'react-native';
import { Skeleton } from './Skeleton';

export function OverviewSkeleton() {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerClassName="px-4 pt-6 pb-32 gap-10"
    >
      <View className="gap-6">
        {/* Greeting, then the streak and capture cards as one group. */}
        <View className="flex-row items-start gap-4">
          <Skeleton className="size-10 rounded-full" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-7 w-48 rounded-lg" />
            <Skeleton className="h-7 w-32 rounded-lg" />
          </View>
        </View>
        <View className="gap-4">
          <Skeleton className="h-[120px] w-full rounded-[24px]" />
          <Skeleton className="h-[178px] w-full rounded-[24px]" />
        </View>
      </View>

      <Skeleton className="h-[230px] w-full rounded-[24px]" />

      {/* Journey stat cards (3 full-width cards) */}
      <View className="gap-3">
        <Skeleton className="h-[96px] w-full rounded-[20px]" />
        <Skeleton className="h-[96px] w-full rounded-[20px]" />
        <Skeleton className="h-[96px] w-full rounded-[20px]" />
      </View>

      {/* Enrichment score summary (after stat cards) */}
      <Skeleton className="h-[92px] w-full rounded-[20px]" />

      {/* Calendar Card Skeleton (~340px) */}
      <Skeleton className="h-[340px] w-full rounded-[24px]" />
    </ScrollView>
  );
}
