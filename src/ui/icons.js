/** Icon vocabulary (lucide; SF Symbols cannot ship on the web — ADR-0003). */
import {
  Accessibility, Anchor, Baby, Droplets, Dumbbell, Fish, Flower2, Heart, Shell, Sparkles, Waves, Wallet, Wind, Wine,
} from 'lucide-react';

export const BEACH_ICONS = { sandy: Waves, house_reef: Fish, lagoon: Shell, pontoon: Anchor, mixed: Sparkles };
export const GUEST_ICONS = { family: Baby, couples: Heart, adults_only: Wine, divers: Fish, kitesurfers: Wind, budget: Wallet };
export const FACILITY_ICONS = {
  aqua_park: Droplets, kids_club: Baby, dive_centre: Fish, kite_centre: Wind, spa: Flower2, gym: Dumbbell, accessible: Accessibility,
};
/** Icons per filter group option (only groups that have them). */
export const OPTION_ICONS = { guestProfiles: GUEST_ICONS, beachTypes: BEACH_ICONS, facilities: FACILITY_ICONS };
