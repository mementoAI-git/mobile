import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useMemo } from "react";
import {
    StyleSheet,
    Text,
    View,
} from "react-native";
import { Pressable } from "@/components/ui/Touchable";
import { isFutureCalendarDay } from '@/features/overview/calendar-selection';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import * as Haptics from "expo-haptics";
import { COLORS } from "@/constants/tokens";
import { TYPE } from "@/constants/typography";

const WEEKDAYS = [
    "SUN",
    "MON",
    "TUE",
    "WED",
    "THU",
    "FRI",
    "SAT",
];

export type CalendarCardProps = {
    month: Date;
    selectedDate?: number | null;
    eventDates?: number[];

    time?: string;

    onPreviousMonth?: () => void;
    onNextMonth?: () => void;
    onMonthPress?: () => void;
    onDatePress?: (day: number) => void;
    onTimePress?: () => void;
};

export function CalendarCard({
    month,
    selectedDate,
    eventDates = [],
    time = "9:41 AM",

    onPreviousMonth,
    onNextMonth,
    onMonthPress,
    onDatePress,
    onTimePress,
}: CalendarCardProps) {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
    const eventSet = useMemo(
        () => new Set(eventDates),
        [eventDates],
    );

    const year = month.getFullYear();
    const monthIndex = month.getMonth();

    const monthName = month.toLocaleString("en-US", {
        month: "long",
    });

    const today = new Date();
    const isCurrentMonth =
        year === today.getFullYear() && monthIndex === today.getMonth();
    const todayDate = isCurrentMonth ? today.getDate() : null;

    const daysInMonth = new Date(
        year,
        monthIndex + 1,
        0,
    ).getDate();

    const firstWeekday = new Date(
        year,
        monthIndex,
        1,
    ).getDay();

    const weeks = useMemo(() => {
        const cells: Array<number | null> = [
            ...Array(firstWeekday).fill(null),
            ...Array.from(
                { length: daysInMonth },
                (_, index) => index + 1,
            ),
        ];

        while (cells.length % 7 !== 0) {
            cells.push(null);
        }

        const result: Array<Array<number | null>> = [];

        for (let i = 0; i < cells.length; i += 7) {
            result.push(cells.slice(i, i + 7));
        }

        return result;
    }, [firstWeekday, daysInMonth]);

    const handlePrevious = () => {
        Haptics.selectionAsync();
        onPreviousMonth?.();
    };

    const handleNext = () => {
        Haptics.selectionAsync();
        onNextMonth?.();
    };

    const handleDatePress = (day: number) => {
        Haptics.selectionAsync();
        onDatePress?.(day);
    };

    const handleMonthPress = () => {
        Haptics.selectionAsync();
        onMonthPress?.();
    };

    const handleTimePress = () => {
        Haptics.selectionAsync();
        onTimePress?.();
    };

    return (
        <View style={styles.card}>
            {/* Header */}
            <View style={styles.header}>
                <Pressable
                    onPress={handleMonthPress}
                    hitSlop={8}
                    style={styles.monthButton}
                >
                    <Text style={styles.month}>
                        {monthName} {year}
                    </Text>

                    <ChevronRight
                        size={18}
                        color={COLORS.textBase}
                        strokeWidth={2.4}
                    />
                </Pressable>

                <View style={styles.navigation}>
                    <Pressable
                        onPress={handlePrevious}
                        hitSlop={12}
                        style={styles.navigationButton}
                        accessibilityLabel="Previous month"
                    >
                        <ChevronLeft
                            size={24}
                            color={COLORS.textStrong}
                            strokeWidth={2.4}
                        />
                    </Pressable>

                    <Pressable
                        onPress={handleNext}
                        hitSlop={12}
                        style={styles.navigationButton}
                        accessibilityLabel="Next month"
                    >
                        <ChevronRight
                            size={24}
                            color={COLORS.textStrong}
                            strokeWidth={2.4}
                        />
                    </Pressable>
                </View>
            </View>

            {/* Weekday labels */}
            <View style={styles.weekdays}>
                {WEEKDAYS.map((weekday) => (
                    <View
                        key={weekday}
                        style={styles.weekdayCell}
                    >
                        <Text style={styles.weekday}>
                            {weekday}
                        </Text>
                    </View>
                ))}
            </View>

            {/* Calendar */}
            <View style={styles.calendar}>
                {weeks.map((week, weekIndex) => (
                    <View
                        key={weekIndex}
                        style={styles.week}
                    >
                        {week.map((day, columnIndex) => {
                            if (!day) {
                                return (
                                    <View
                                        key={`blank-${columnIndex}`}
                                        style={styles.dayCell}
                                    />
                                );
                            }

                            const isFuture = isFutureCalendarDay(new Date(year, monthIndex, day), today);
                            const isToday = day === todayDate;
                            const isSelected = selectedDate != null && day === selectedDate && !isToday && !isFuture;
                            const hasEvent = eventSet.has(day);

                            return (
                                <Pressable
                                    key={day}
                                    disabled={isFuture}
                                    accessibilityState={{ disabled: isFuture }}
                                    onPress={() => handleDatePress(day)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${monthName} ${day}, ${year}${hasEvent ? ", stories added" : ""}`}
                                    hitSlop={3}
                                    style={styles.dayCell}
                                >
                                    <View
                                        style={[
                                            styles.dayNumberContainer,
                                            isToday && styles.todayDay,
                                            isSelected && styles.selectedDay,
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.dayNumber,
                                                isToday && styles.todayDayNumber,
                                                isSelected && styles.selectedDayNumber,
                                                isFuture && { color: COLORS.textWeak },
                                            ]}
                                        >
                                            {day}
                                        </Text>
                                    </View>

                                    {hasEvent && (
                                        <Check size={12} color={COLORS.success} strokeWidth={3} style={[styles.eventDot, (isToday || isSelected) && styles.eventDotUnderCircle]} />
                                    )}
                                </Pressable>
                            );
                        })}
                    </View>
                ))}
            </View>

            {/* Footer */}
            <View style={styles.footer}>
                <Text style={styles.timeLabel}>
                    Time
                </Text>

                <Pressable
                    onPress={handleTimePress}
                    style={styles.timeButton}
                >
                    <Text style={styles.timeText}>
                        {time}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
    card: {
        width: "100%",

        backgroundColor: COLORS.fillWeak,

        borderRadius: 20,
        borderWidth: 1,
        borderColor: COLORS.strokeWeaker,

        overflow: "hidden",

        paddingHorizontal: 16,
        paddingTop: 24,
        paddingBottom: 16,
    },

    // ─────────────────────────────
    // Header
    // ─────────────────────────────

    header: {
        height: 24,

        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    monthButton: {
        height: 24,

        flexDirection: "row",
        alignItems: "center",

        gap: 6,
    },

    month: {
        // ...TYPE.uiTitle,
        color: COLORS.textStrong,
        letterSpacing: -0.3,
        includeFontPadding: false,
    },

    navigation: {
        flexDirection: "row",
        alignItems: "center",
        gap: 20,
    },

    navigationButton: {
        width: 24,
        height: 24,

        alignItems: "center",
        justifyContent: "center",
    },

    // ─────────────────────────────
    // Weekday header
    // ─────────────────────────────

    weekdays: {
        height: 18,

        flexDirection: "row",

        marginTop: 18,
    },

    weekdayCell: {
        flex: 1,

        alignItems: "center",
        justifyContent: "flex-start",
    },

    weekday: {
        ...TYPE.bodySmall,
        color: COLORS.textWeak,
        letterSpacing: -0.1,
        includeFontPadding: false,
    },

    // ─────────────────────────────
    // Dates
    // ─────────────────────────────

    calendar: {
        marginTop: 8,
    },

    // Row height leaves room for the check under a filled day circle (40 + 12).
    week: {
        height: 54,

        flexDirection: "row",
    },

    dayCell: {
        flex: 1,
        height: 54,

        position: "relative",

        alignItems: "center",
    },

    dayNumberContainer: {
        width: 40,
        height: 40,

        borderRadius: 20,

        alignItems: "center",
        justifyContent: "center",

        position: "absolute",
        top: 0,
    },

    dayNumber: {
        // ...TYPE.uiTitle,
        ...TYPE.body,
        color: COLORS.textStrong,
        letterSpacing: -0.35,
        includeFontPadding: false,
    },

    // Brand only on today's number: a weak neutral fill, the date in brand.
    todayDay: {
        backgroundColor: COLORS.fillWeak,
    },

    todayDayNumber: {
        ...TYPE.stat,
        color: COLORS.brand,
    },

    // A picked day that isn't today: a neutral ring, so it never outshines today.
    selectedDay: {
        borderWidth: 1.5,
        borderColor: COLORS.strokeStrong,
    },

    selectedDayNumber: {
        ...TYPE.stat,
        color: COLORS.textStrong,
    },

    // Tucked just under the number; below the circle on today / the selected day.
    eventDot: {
        position: "absolute",
        top: 31,
    },

    eventDotUnderCircle: {
        top: 41,
    },

    // ─────────────────────────────
    // Time
    // ─────────────────────────────

    footer: {
        height: 34,

        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",

        marginTop: 14,
    },

    timeLabel: {
        ...TYPE.button,
        color: COLORS.textStrong,
        letterSpacing: -0.25,
        includeFontPadding: false,
    },

    timeButton: {
        height: 34,
        paddingHorizontal: 14,

        borderRadius: 10,

        backgroundColor: COLORS.fillWeak,

        alignItems: "center",
        justifyContent: "center",
    },

    timeText: {
        ...TYPE.body,
        color: COLORS.textStrong,
        letterSpacing: -0.35,
        includeFontPadding: false,
    },
});