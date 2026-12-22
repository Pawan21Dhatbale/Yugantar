/** Minimal segmented stone-arch bridge mark ("Setu" = Bridge), inspired by Celeres' clean geometry. */
export default function BrandMark({
  className = "h-7 w-7",
  color = "currentColor",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="28" width="12" height="12" rx="1.5" fill={color} />
      <rect x="46" y="28" width="12" height="12" rx="1.5" fill={color} />
      <path d="M6.8 25.2C8.1 18.6 11.7 13 16.7 9.1L22.9 18.3C20.2 20.3 18.3 23 17.5 26.2L6.8 25.2Z" fill={color} />
      <path d="M57.2 25.2C55.9 18.6 52.3 13 47.3 9.1L41.1 18.3C43.8 20.3 45.7 23 46.5 26.2L57.2 25.2Z" fill={color} />
      <path d="M19.2 7.5C22.4 5.5 26.1 4.2 30 4V15.1C28.2 15.2 26.5 15.8 25 16.8L19.2 7.5Z" fill={color} />
      <path d="M44.8 7.5C41.6 5.5 37.9 4.2 34 4V15.1C35.8 15.2 37.5 15.8 39 16.8L44.8 7.5Z" fill={color} />
    </svg>
  );
}
