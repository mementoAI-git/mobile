/**
 * The frosted fade under the bottom dock (tab bar, chat composer): the page colour with a
 * blur on the sky themes. On Light Sky the full white fade washed the sky out to near-white
 * at the bottom of the screen, so it shows at half strength with a lighter blur there.
 */
export const LIGHT_SKY_DOCK_FADE_OPACITY = 0.5;
const DOCK_BLUR = 90;
const LIGHT_SKY_DOCK_BLUR = 50;

/** `blur` keeps the blur on every theme: the chat composer during a voice call. */
export function dockFade({ dark, background, blur = false }: { dark: boolean; background: string; blur?: boolean }) {
  const sky = background === 'transparent';
  const lightSky = !dark && sky;
  return {
    opacity: lightSky ? LIGHT_SKY_DOCK_FADE_OPACITY : 1,
    /** 0 off the sky, where the opaque page colour covers it. */
    blurIntensity: blur || sky ? (lightSky ? LIGHT_SKY_DOCK_BLUR : DOCK_BLUR) : 0,
  };
}
