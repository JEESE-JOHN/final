import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom'
import './App.css'
import Auth from './components/Auth'
import { useAuth } from './firebase/useAuth'
import { HomePage } from './pages/HomePage'
import { ReportMissingPage } from './pages/ReportMissingPage'
import { ReportFoundPage } from './pages/ReportFoundPage'
import { MatchesPage } from './pages/MatchesPage'
import { ProfilePage } from './pages/ProfilePage'
import { Footer } from './components/Footer'

function App() {
  const { user, loading, logout } = useAuth()

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      console.error('Error logging out:', error)
    }
  }

  if (loading) {
    return <div className="loading">Loading...</div>
  }

  if (!user) {
    return <Auth onAuthSuccess={() => {}} />
  }

  return (
    <Router>
      <div className="app">
        <div className="background-decoration">
          <div className="gradient-overlay"></div>
          <div className="floating-shapes">
            <div className="shape shape-1"></div>
            <div className="shape shape-2"></div>
            <div className="shape shape-3"></div>
            <div className="shape shape-4"></div>
            <div className="shape shape-5"></div>
          </div>
        </div>
        
        <header className="header sticky">
          <div className="header-content">
            <Link to="/" className="logo-link">
              <h1 className="logo">LO&FO</h1>
            </Link>
            <nav className="nav">
              <Link to="/" className="nav-link">
                Home
              </Link>
              <Link to="/report-missing" className="nav-link">
                Report Missing
              </Link>
              <Link to="/report-found" className="nav-link">
                Report Found
              </Link>
              <Link to="/matches" className="nav-link">
                View Matches
              </Link>
            </nav>
            <div className="user-section">
              <button className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
              <Link to="/profile" className="profile-icon-link">
                <div className="profile-icon">
                  {user.displayName ? user.displayName[0].toUpperCase() : user.email[0].toUpperCase()}
                </div>
              </Link>
            </div>
          </div>
        </header>

        <main className="main-content">
          <div className="content-wrapper">
            <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/report-missing" element={<ReportMissingPage />} />
            <Route path="/report-found" element={<ReportFoundPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

export default App
