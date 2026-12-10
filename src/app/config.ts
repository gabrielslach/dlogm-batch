export interface LutPreset { id: string; label: string; url: string }

// Add more LUTs by dropping files into /public/luts and listing them here.
export const LUTS: LutPreset[] = [
  { id: 'dji-dlogm-709', label: 'DJI D-Log M → Rec.709', url: `${import.meta.env.BASE_URL}luts/DJI_DLogM_Rec709.cube` },
];
