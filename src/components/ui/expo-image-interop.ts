import { Image } from 'expo-image';
import { cssInterop } from 'nativewind';

/**
 * The app draws images with expo-image (disk cache, downscaled to the view, decoded off
 * the main thread). Registered once at startup so `className` styles it like RN's Image.
 */
cssInterop(Image, { className: 'style' });
