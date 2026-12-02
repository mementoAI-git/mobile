import React, { forwardRef } from 'react';
import { TextInput, View, type FlatListProps, type ScrollViewProps, type TextInputProps, type ViewProps } from 'react-native';
import { BottomSheetFlatList, BottomSheetScrollView, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { useInNativeSheet } from './native-sheet-context';

/**
 * A sheet's scrolling body. In an app (gorhom) sheet it's BottomSheetScrollView; in a
 * native sheet the route already scrolls the whole sheet, so it's a plain View.
 */
export const SheetScrollView = forwardRef<any, ScrollViewProps & { children?: React.ReactNode }>(
  function SheetScrollView({ children, style, contentContainerStyle, ...props }, ref) {
    const native = useInNativeSheet();
    if (native) return <View style={[style, contentContainerStyle]}>{children}</View>;
    return (
      <BottomSheetScrollView ref={ref} style={style} contentContainerStyle={contentContainerStyle} {...(props as any)}>
        {children}
      </BottomSheetScrollView>
    );
  },
);

/** The input to hand TextInput's InputComponent: gorhom's in an app sheet, the default in a native one. */
export function useSheetInputComponent() {
  return useInNativeSheet() ? undefined : BottomSheetTextInput;
}

/** A raw text input that works in both: gorhom's (keyboard-aware) in an app sheet, React Native's in a native one. */
export const SheetTextInput = forwardRef<any, TextInputProps>(function SheetTextInput(props, ref) {
  const native = useInNativeSheet();
  return native ? <TextInput ref={ref} {...props} /> : <BottomSheetTextInput ref={ref} {...(props as any)} />;
});

/** A sheet's root view: gorhom's BottomSheetView (it measures dynamic sheets) in an app sheet, a View in a native one. */
export function SheetView(props: ViewProps) {
  const native = useInNativeSheet();
  return native ? <View {...props} /> : <BottomSheetView {...(props as any)} />;
}

/**
 * A sheet list: gorhom's BottomSheetFlatList in an app sheet. In a native sheet the route
 * scrolls the whole sheet, so it lays the (short) list out as plain rows of `numColumns`.
 */
export function SheetFlatList<T>(props: FlatListProps<T>) {
  const native = useInNativeSheet();
  if (!native) return <BottomSheetFlatList {...(props as any)} />;
  const { data, renderItem, keyExtractor, numColumns = 1, columnWrapperStyle, contentContainerStyle, ListEmptyComponent } = props;
  const items = Array.from(data ?? []) as T[];
  if (!items.length && ListEmptyComponent) {
    return <View style={contentContainerStyle}>{React.isValidElement(ListEmptyComponent) ? ListEmptyComponent : React.createElement(ListEmptyComponent as React.ComponentType)}</View>;
  }
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += numColumns) rows.push(items.slice(i, i + numColumns));
  const render = (item: T, index: number) => renderItem?.({ item, index, separators: undefined as never });
  return (
    <View style={contentContainerStyle}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={numColumns > 1 ? [{ flexDirection: 'row' }, columnWrapperStyle] : undefined}>
          {row.map((item, i) => {
            const index = rowIndex * numColumns + i;
            return <React.Fragment key={keyExtractor ? keyExtractor(item, index) : index}>{render(item, index)}</React.Fragment>;
          })}
        </View>
      ))}
    </View>
  );
}
