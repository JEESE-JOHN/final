import { useState, useEffect, useCallback } from 'react';
import '../styles/loading.css';
import '../styles/MatchesPage.css';

const MATCHES_PER_PAGE = 5;
const API_URL = 'http://localhost:3000';

export function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadMatches = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) {
        setInitialLoading(true);
      } else {
        setLoadingMore(true);
      }

      const response = await fetch(`${API_URL}/api/matches?page=${currentPage}&pageSize=${MATCHES_PER_PAGE}`, {
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch matches');
      }

      const data = await response.json();
      console.log('Raw API response:', data);

      // Process matches and construct image URLs
      const matches = data.matches.map(match => {
        console.log('Processing match data:', match);
        
        // Handle missing person image
        const missingPersonImage = match.missingPerson?.image 
          ? (match.missingPerson.image.startsWith('http') 
              ? new URL(match.missingPerson.image).pathname 
              : match.missingPerson.image).startsWith('/') 
            ? `${API_URL}${match.missingPerson.image}`
            : `${API_URL}/${match.missingPerson.image}`
          : null;
        
        // Handle found person image
        const foundPersonImage = match.foundPerson?.image 
          ? (match.foundPerson.image.startsWith('http')
              ? new URL(match.foundPerson.image).pathname
              : match.foundPerson.image).startsWith('/')
            ? `${API_URL}${match.foundPerson.image}`
            : `${API_URL}/${match.foundPerson.image}`
          : null;

        console.log('Missing person image:', missingPersonImage);
        console.log('Found person image:', foundPersonImage);

        return {
          ...match,
          missingPerson: match.missingPerson ? {
            ...match.missingPerson,
            image: missingPersonImage
          } : null,
          foundPerson: match.foundPerson ? {
            ...match.foundPerson,
            image: foundPersonImage
          } : null
        };
      });

      const result = {
        matches,
        total: data.total,
        hasMore: data.hasMore
      };

      if (isInitial) {
        setMatches(result.matches);
      } else {
        setMatches(prev => [...prev, ...result.matches]);
      }

      setHasMore(result.hasMore);
      setTotal(result.total);
    } catch (error) {
      setError(error.message);
    } finally {
      if (isInitial) {
        setInitialLoading(false);
        setLoading(false);
      } else {
        setLoadingMore(false);
      }
    }
  }, [currentPage]);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    setCurrentPage(prev => prev + 1);
  }, [hasMore, loadingMore]);

  useEffect(() => {
    loadMatches(true);
  }, []);

  useEffect(() => {
    if (!initialLoading && currentPage > 1) {
      loadMatches(false);
    }
  }, [currentPage, initialLoading, loadMatches]);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatSimilarity = (similarity) => {
    return similarity + '%';
  };

  if (initialLoading) {
    return (
      <div className="loading">
        <div className="loading-content">
          <div className="loading-spinner"></div>
          <p>Loading potential matches...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  return (
    <div className="matches-section">
      <h2>Potential Matches</h2>
      {total > 0 && (
        <div className="matches-summary">
          Showing {matches.length} out of {total} potential matches
        </div>
      )}
      {matches.length === 0 ? (
        <p className="no-matches">No potential matches found.</p>
      ) : (
        <>
          <div className="matches-list">
            {matches.map(match => (
              <div key={match.id} className="match-card">
                <div className="match-info">
                  <div className="match-details">
                    <h3>Missing Person Details</h3>
                    <div className="person-details-container">
                      <div className="person-image">
                        {console.log('Rendering image URL:', match.missingPerson?.image)}
                        {match.missingPerson?.image ? (
                          <img 
                            src={match.missingPerson.image}
                            alt="Missing person"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0yNCAxMmMwIDYuNjI3LTUuMzczIDEyLTEyIDEycy0xMi01LjM3My0xMi0xMiA1LjM3My0xMiAxMi0xMiAxMiA1LjM3MyAxMiAxMnptLTE4LjAwNS0xLjU2OGw1LjAwNS0uMDAxIDEuMDAxLTIuOTEtMS4wMDEtMy4wMjEtNC45OTktLjAwMy0xIDIuOTY3IDEuOTk0IDIuOTY4em0xMi4wMDQtLjAwMmw1LS4wMDEgMS0yLjg4Ny0xLTMuMDQxLTUtLjAwMy0xIDIuOTY3IDIgMi45NjV6bS0xMiA2LjU3bDUuMDA1LjAwMSAxLjAwMS0yLjkxLTEuMDAxLTMuMDIxLTQuOTk5LS4wMDMtMSAyLjk2NyAxLjk5NCAyLjk2NnptMTIgMGw1IC4wMDEgMS0yLjg4Ny0xLTMuMDQxLTUtLjAwMy0xIDIuOTY3IDIgMi45NjN6Ii8+PC9zdmc+';
                              e.target.classList.add('image-error');
                            }}
                            loading="lazy"
                          />
                        ) : (
                          <div className="no-image">No image available</div>
                        )}
                      </div>
                      <div className="person-info">
                        <p>Name: {match.missingPerson.fullName}</p>
                        <p>Age: {match.missingPerson.age}</p>
                        <p>Last Seen: {formatDate(match.missingPerson.lastSeenDate)}</p>
                        <p>Location: {match.missingPerson.lastSeenLocation}</p>
                      </div>
                    </div>
                  </div>
                  <div className="match-details">
                    <h3>Found Person Details</h3>
                    <div className="person-details-container">
                      <div className="person-image">
                        {match.foundPerson?.image ? (
                          <img 
                            src={match.foundPerson.image}
                            alt="Found person"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0yNCAxMmMwIDYuNjI3LTUuMzczIDEyLTEyIDEycy0xMi01LjM3My0xMi0xMiA1LjM3My0xMiAxMi0xMiAxMiA1LjM3MyAxMiAxMnptLTE4LjAwNS0xLjU2OGw1LjAwNS0uMDAxIDEuMDAxLTIuOTEtMS4wMDEtMy4wMjEtNC45OTktLjAwMy0xIDIuOTY3IDEuOTk0IDIuOTY4em0xMi4wMDQtLjAwMmw1LS4wMDEgMS0yLjg4Ny0xLTMuMDQxLTUtLjAwMy0xIDIuOTY3IDIgMi45NjV6bS0xMiA2LjU3bDUuMDA1LjAwMSAxLjAwMS0yLjkxLTEuMDAxLTMuMDIxLTQuOTk5LS4wMDMtMSAyLjk2NyAxLjk5NCAyLjk2NnptMTIgMGw1IC4wMDEgMS0yLjg4Ny0xLTMuMDQxLTUtLjAwMy0xIDIuOTY3IDIgMi45NjN6Ii8+PC9zdmc+';
                              e.target.classList.add('image-error');
                            }}
                            loading="lazy"
                          />
                        ) : (
                          <div className="no-image">No image available</div>
                        )}
                      </div>
                      <div className="person-info">
                        <p>Found Date: {formatDate(match.foundPerson.foundDate)}</p>
                        <p>Location: {match.foundPerson.locationFound}</p>
                        <p>Current Status: {match.foundPerson.currentStatus}</p>
                      </div>
                    </div>
                  </div>
                  <div className="match-confidence">
                    <p className="confidence-score">
                      Match Confidence: {formatSimilarity(match.similarity)}
                    </p>
                    <p className="match-date">
                      Match found on: {formatDate(match.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {hasMore && (
            <div className="load-more">
              <button
                className="load-more-btn"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <>
                    <span className="loading-spinner small"></span>
                    Loading more...
                  </>
                ) : (
                  'Load More Matches'
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}