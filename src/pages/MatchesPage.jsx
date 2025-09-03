export function MatchesPage() {
  return (
    <div className="matches-section">
      <h2>Potential Matches</h2>
      <div className="matches-grid">
        <div className="match-card">
          <div className="match-info">
            <h3>John Doe</h3>
            <p>Missing since: Sept 1, 2025</p>
            <p>Match confidence: 89%</p>
          </div>
        </div>
        {/* Add more match cards as needed */}
      </div>
    </div>
  );
}
