/** Material Symbols icon (same icon set as the Stitch designs). */
export default function Icon({ name, size = 18, className = '' }) {
  return (
    <span className={`material-symbols-outlined ${className}`} style={{ fontSize: size }} aria-hidden="true">
      {name}
    </span>
  );
}
