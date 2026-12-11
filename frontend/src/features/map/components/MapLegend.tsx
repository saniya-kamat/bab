export function MapLegend({ showSuggested = false }: { showSuggested?: boolean }) {
    return (
      <ul className="bab-legend" aria-label="Map key">
        <li><span className="bab-swatch bab-level--good" aria-hidden="true">8</span> Many rooms free</li>
        <li><span className="bab-swatch bab-level--limited" aria-hidden="true">2</span> Few rooms free</li>
        <li><span className="bab-swatch bab-level--none" aria-hidden="true">0</span> No rooms free</li>
        {showSuggested && (
          <li><span className="bab-swatch bab-swatch--star" aria-hidden="true">★</span> Suggested</li>
        )}
      </ul>
    );
  }