// Line icons, 24×24, stroke = currentColor. Agent glyphs are abstract on purpose.
const S = ({ children, size = 20, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);

// ---- agent glyphs
export const GlyphRadar = (p) => (<S {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12 18 6" /><circle cx="16.2" cy="14.6" r="1" fill="currentColor" stroke="none" /></S>);
export const GlyphDoc = (p) => (<S {...p}><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5Z" /><path d="M14 3.5V8h4" /><path d="M9.5 12h6M9.5 15h6M9.5 18h3.5" /></S>);
export const GlyphLetter = (p) => (<S {...p}><rect x="3.5" y="6" width="17" height="12.5" rx="1.5" /><path d="m4 7 8 6.2L20 7" /><path d="M14.5 16h3" /></S>);
export const GlyphDialog = (p) => (<S {...p}><path d="M8 5H5.5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1H8" /><path d="M16 5h2.5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H16" /><path d="M9 10h6M9 14h4" /></S>);

// ---- ui
export const IconUpload = (p) => (<S {...p}><path d="M12 15V4" /><path d="m7.5 8.5 4.5-4.5 4.5 4.5" /><path d="M4.5 15v3.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V15" /></S>);
export const IconPaste = (p) => (<S {...p}><rect x="6" y="4.5" width="12" height="16" rx="1.5" /><path d="M9.5 4.5V3.5h5v1" /><path d="M9 10h6M9 13.5h6M9 17h3.5" /></S>);
export const IconArrow = (p) => (<S {...p}><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></S>);
export const IconExternal = (p) => (<S {...p}><path d="M14 4.5h5.5V10" /><path d="M19.5 4.5 11 13" /><path d="M17 13.5V19a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V7.5A.5.5 0 0 1 5 7h5.5" /></S>);
export const IconCopy = (p) => (<S {...p}><rect x="8.5" y="8.5" width="11" height="11" rx="1.5" /><path d="M15.5 8.5V5a.5.5 0 0 0-.5-.5H5a.5.5 0 0 0-.5.5v10a.5.5 0 0 0 .5.5h3.5" /></S>);
export const IconDownload = (p) => (<S {...p}><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M4.5 19.5h15" /></S>);
export const IconEdit = (p) => (<S {...p}><path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10v3Z" /><path d="m13.5 8 2.5 2.5" /></S>);
export const IconKey = (p) => (<S {...p}><circle cx="8" cy="15" r="3.8" /><path d="m10.8 12.3 8.2-8.2" /><path d="m16.5 6.5 2.5 2.5" /><path d="m14 9 2 2" /></S>);
export const IconCheck = (p) => (<S {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>);
export const IconFile = (p) => (<S {...p}><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5Z" /><path d="M14 3.5V8h4" /></S>);
export const IconX = (p) => (<S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>);
export const IconSend = (p) => (<S {...p}><path d="M20 4 9.5 14.5" /><path d="m20 4-6.5 16-4-5.5L4 10.5 20 4Z" /></S>);
export const IconRefresh = (p) => (<S {...p}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" /></S>);
export const IconPin = (p) => (<S {...p}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></S>);
export const IconShield = (p) => (<S {...p}><path d="M12 3.5 5 6.5v5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9v-5l-7-3Z" /><path d="M12 9v4M12 16v.01" /></S>);
export const IconGithub = (p) => (<svg width={p.size || 18} height={p.size || 18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>);

export function Logo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="12.5" height="12.5" rx="3.2" fill="#7FB3FF" />
      <rect x="17.5" y="2" width="12.5" height="12.5" rx="3.2" fill="none" stroke="#3A4256" strokeWidth="1.6" />
      <rect x="2" y="17.5" width="12.5" height="12.5" rx="3.2" fill="none" stroke="#3A4256" strokeWidth="1.6" />
      <rect x="17.5" y="17.5" width="12.5" height="12.5" rx="3.2" fill="none" stroke="#3A4256" strokeWidth="1.6" />
    </svg>
  );
}
