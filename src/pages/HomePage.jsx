import { useAuth } from '../firebase/useAuth';
import { FaUserCheck, FaSearch, FaChartLine } from 'react-icons/fa';
import '../styles/HomePage.css';

export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="home-section">
      <div className="hero-content">
        <h2 className="hero-title">Reuniting Hearts, Restoring Hope</h2>
        <p className="hero-subtitle">Your Partner in Finding Missing Family & Friends</p>
        <div className="hero-description">
          <p>Every person has a story, every family deserves closure. Join our community of hope where technology and compassion work together to bring families back together.</p>
        </div>
      </div>
      <div className="stats">
        <div className="stat-card">
          <div className="stat-icon">
            <FaUserCheck className="icon" />
          </div>
          <h3>People Found</h3>
          <p>124</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            <FaSearch className="icon" />
          </div>
          <h3>Active Cases</h3>
          <p>45</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            <FaChartLine className="icon" />
          </div>
          <h3>Success Rate</h3>
          <p>73%</p>
        </div>
      </div>
    </div>
  );
}
