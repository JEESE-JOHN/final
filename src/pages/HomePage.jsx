import { useAuth } from '../firebase/useAuth';

export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="home-section">
      <div className="hero-content">
        <h2 className="hero-title">Welcome to LO&FO</h2>
        <p className="hero-subtitle">Helping reunite missing people with their loved ones</p>
        <div className="hero-description">
          <p>Together we can make a difference in bringing families back together</p>
        </div>
      </div>
      <div className="stats">
        <div className="stat-card">
          <div className="stat-icon people-found"></div>
          <h3>People Found</h3>
          <p>124</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon active-cases"></div>
          <h3>Active Cases</h3>
          <p>45</p>
        </div>
        <div className="stat-card">
          <div className="stat-icon success-rate"></div>
          <h3>Success Rate</h3>
          <p>73%</p>
        </div>
      </div>
    </div>
  );
}
