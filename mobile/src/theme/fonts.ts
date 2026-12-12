import { Cinzel_700Bold, Cinzel_900Black } from '@expo-google-fonts/cinzel';
import { PlayfairDisplay_700Bold_Italic, PlayfairDisplay_800ExtraBold } from '@expo-google-fonts/playfair-display';
import {
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  Poppins_800ExtraBold_Italic,
} from '@expo-google-fonts/poppins';

/** Keys are the font-family names referenced by the --font-* tokens in theme.css. */
export const appFonts = {
  Cinzel_700Bold,
  Cinzel_900Black,
  PlayfairDisplay_700Bold_Italic,
  PlayfairDisplay_800ExtraBold,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  Poppins_800ExtraBold_Italic,
};

/** For SVG text (logo), which takes a family name rather than a className. */
export const DISPLAY_FONT_FAMILY = 'Cinzel_900Black';
export const HEADING_FONT_FAMILY = 'Cinzel_700Bold';
export const SERIF_TITLE_FONT_FAMILY = 'PlayfairDisplay_800ExtraBold';
/** Heavy italic for the win screen banner. */
export const BANNER_FONT_FAMILY = 'Poppins_800ExtraBold_Italic';
