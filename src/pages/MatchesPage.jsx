import { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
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
  const [notification, setNotification] = useState(null);
  const socketRef = useRef(null);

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

      // Process matches to add API_URL to image paths
      const matches = data.matches
        .filter(match => match && match.missingImage && match.foundImage)
        .map(match => {
          console.log('Processing match data:', match);
          
          // Ensure image paths are properly formatted with API_URL
          const processImageUrl = (imageUrl) => {
            if (!imageUrl) return null;
            return imageUrl.startsWith('/') ? `${API_URL}${imageUrl}` : `${API_URL}/${imageUrl}`;
          };

          // Process missing person data if it exists
          const missingPerson = match.missingPerson ? {
            ...match.missingPerson,
            image: processImageUrl(`/uploads/missing-persons/${match.missingImage}`),
            matchImage: processImageUrl(`/uploads/missing-persons/${match.missingImage}`)
          } : {
            id: match.missingPersonId,
            fullName: 'Unknown',
            age: 'Unknown',
            lastSeenDate: match.createdAt,
            lastSeenLocation: 'Unknown',
            image: processImageUrl(`/uploads/missing-persons/${match.missingImage}`),
            matchImage: processImageUrl(`/uploads/missing-persons/${match.missingImage}`)
          };

          // Process found person data if it exists
          const foundPerson = match.foundPerson ? {
            ...match.foundPerson,
            image: processImageUrl(`/uploads/found-persons/${match.foundImage}`),
            matchImage: processImageUrl(`/uploads/found-persons/${match.foundImage}`)
          } : {
            id: match.foundPersonId,
            foundDate: match.createdAt,
            locationFound: 'Unknown',
            currentStatus: 'Unknown',
            image: processImageUrl(`/uploads/found-persons/${match.foundImage}`),
            matchImage: processImageUrl(`/uploads/found-persons/${match.foundImage}`)
          };

          return {
            ...match,
            missingPerson,
            foundPerson
          };
        });      const result = {
        matches,
        total: data.total,
        hasMore: data.hasMore
      };

      if (isInitial) {
        setMatches(result.matches);
        setCurrentPage(1); // Reset page for fresh load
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

  // Function to refresh matches and reset pagination
  const refreshMatches = useCallback(async () => {
    console.log('[MatchesPage] Refreshing matches due to real-time update');
    setCurrentPage(1);
    await loadMatches(true);
  }, [loadMatches]);

  // Show notification for new matches or form submissions
  const showNotification = useCallback((message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000); // Auto-hide after 5 seconds
  }, []);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    setCurrentPage(prev => prev + 1);
  }, [hasMore, loadingMore]);

  // WebSocket connection and real-time updates
  useEffect(() => {
    console.log('[MatchesPage] Setting up WebSocket connection');
    
    // Connect to WebSocket server
    socketRef.current = io(API_URL, {
      transports: ['websocket', 'polling']
    });

    socketRef.current.on('connect', () => {
      console.log('[MatchesPage] WebSocket connected');
    });

    socketRef.current.on('disconnect', () => {
      console.log('[MatchesPage] WebSocket disconnected');
    });

    socketRef.current.on('matchUpdate', (update) => {
      console.log('[MatchesPage] Received match update:', update);
      
      switch (update.type) {
        case 'newMatch':
          showNotification(`🎉 New match found! A ${update.data.similarity * 100}% match has been detected.`, 'success');
          refreshMatches();
          break;
          
        case 'formSubmitted':
          const personType = update.data.type === 'missing-person' ? 'missing person' : 'found person';
          if (update.data.matchesFound > 0) {
            showNotification(`✅ New ${personType} report submitted with ${update.data.matchesFound} potential match(es) found!`, 'success');
          } else {
            showNotification(`📝 New ${personType} report submitted. Checking for matches...`, 'info');
          }
          // Refresh matches even if no immediate matches, as the system might find them shortly
          setTimeout(() => refreshMatches(), 2000);
          break;
          
        default:
          console.log('[MatchesPage] Unknown update type:', update.type);
      }
    });

    socketRef.current.on('connect_error', (error) => {
      console.error('[MatchesPage] WebSocket connection error:', error);
    });

    // Cleanup function
    return () => {
      if (socketRef.current) {
        console.log('[MatchesPage] Cleaning up WebSocket connection');
        socketRef.current.disconnect();
      }
    };
  }, [refreshMatches, showNotification]);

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
    // Convert the similarity score (0-1) to a percentage
    return Math.round(similarity * 100) + '%';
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
      {notification && (
        <div className={`notification ${notification.type}`}>
          <span>{notification.message}</span>
          <button 
            className="notification-close"
            onClick={() => setNotification(null)}
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}
      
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
                        <p>Name: {match.missingPerson?.fullName || 'Unknown'}</p>
                        <p>Age: {match.missingPerson?.age || 'Unknown'}</p>
                        <p>Last Seen: {match.missingPerson?.lastSeenDate ? formatDate(match.missingPerson.lastSeenDate) : 'Unknown'}</p>
                        <p>Location: {match.missingPerson?.lastSeenLocation || 'Unknown'}</p>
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
                        <p>Found Date: {match.foundPerson?.foundDate ? formatDate(match.foundPerson.foundDate) : 'Unknown'}</p>
                        <p>Location: {match.foundPerson?.locationFound || 'Unknown'}</p>
                        <p>Current Status: {match.foundPerson?.currentStatus || 'Unknown'}</p>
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