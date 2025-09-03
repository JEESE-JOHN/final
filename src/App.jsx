import { useState } from 'react'
import './App.css'
import Auth from './components/Auth'
import { useAuth } from './firebase/useAuth'

function App() {
  const [activeTab, setActiveTab] = useState('home')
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
    <div className="app">
      <header className="header">
        <div className="header-top">
          <h1 className="logo">LO&FO</h1>
          <div className="user-section">
            <span className="user-name">{user.name}</span>
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
        <nav className="nav">
          <button 
            className={`nav-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            Home
          </button>
          <button 
            className={`nav-btn ${activeTab === 'report-missing' ? 'active' : ''}`}
            onClick={() => setActiveTab('report-missing')}
          >
            Report Missing
          </button>
          <button 
            className={`nav-btn ${activeTab === 'report-found' ? 'active' : ''}`}
            onClick={() => setActiveTab('report-found')}
          >
            Report Found
          </button>
          <button 
            className={`nav-btn ${activeTab === 'matches' ? 'active' : ''}`}
            onClick={() => setActiveTab('matches')}
          >
            View Matches
          </button>
        </nav>
      </header>

      <main className="main-content">
        {activeTab === 'home' && (
          <div className="home-section">
            <h2>Welcome to LO&FO</h2>
            <p>Helping reunite missing people with their loved ones</p>
            <div className="stats">
              <div className="stat-card">
                <h3>People Found</h3>
                <p>124</p>
              </div>
              <div className="stat-card">
                <h3>Active Cases</h3>
                <p>45</p>
              </div>
              <div className="stat-card">
                <h3>Success Rate</h3>
                <p>73%</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'report-missing' && (
          <div className="form-section">
            <h2>Report a Missing Person</h2>
            <form className="report-form">
              <div className="form-group">
                <label>Full Name</label>
                <input type="text" placeholder="Enter full name" />
              </div>
              <div className="form-group">
                <label>Age</label>
                <input type="number" placeholder="Enter age" />
              </div>
              <div className="form-group">
                <label>Last Seen Location</label>
                <input type="text" placeholder="Enter last known location" />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea placeholder="Enter physical description and other relevant details"></textarea>
              </div>
              <button type="submit" className="submit-btn">Submit Report</button>
            </form>
          </div>
        )}

        {activeTab === 'report-found' && (
          <div className="form-section">
            <h2>Report Found Person</h2>
            <form className="report-form">
              <div className="form-group">
                <label>Location Found</label>
                <input type="text" placeholder="Enter location where person was found" />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea placeholder="Enter physical description and condition"></textarea>
              </div>
              <div className="form-group">
                <label>Current Status</label>
                <input type="text" placeholder="Enter current status/situation" />
              </div>
              <button type="submit" className="submit-btn">Submit Report</button>
            </form>
          </div>
        )}

        {activeTab === 'matches' && (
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
        )}
      </main>
    </div>
  )
}

export default App
