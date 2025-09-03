import { Link } from 'react-router-dom';
import { FaFacebook, FaTwitter, FaInstagram, FaLinkedin } from 'react-icons/fa';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>About LO&FO</h3>
          <p>
            LO&FO is dedicated to reuniting missing persons with their loved ones.
            Our platform provides a space for reporting and finding missing people,
            making a difference in communities worldwide.
          </p>
        </div>

        <div className="footer-section">
          <h3>Quick Links</h3>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/report-missing">Report Missing</Link></li>
            <li><Link to="/report-found">Report Found</Link></li>
            <li><Link to="/matches">View Matches</Link></li>
          </ul>
        </div>

        <div className="footer-section">
          <h3>Contact Us</h3>
          <ul>
            <li>Email: support@lofo.org</li>
            <li>Phone: +91 7736187644</li>
            <li>Address: Thrissur, Kerala, India</li>
          </ul>
        </div>

        <div className="footer-section">
          <h3>Help & Resources</h3>
          <ul>
            <li><Link to="/faq">FAQ</Link></li>
            <li><Link to="/privacy">Privacy Policy</Link></li>
            <li><Link to="/terms">Terms of Service</Link></li>
            <li><Link to="/support">Support</Link></li>
          </ul>
        </div>
      </div>
      
      <div className="footer-bottom">
        <div className="social-links">
          <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="social-link">
            <FaFacebook className="social-icon" />
          </a>
          <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="social-link">
            <FaTwitter className="social-icon" />
          </a>
          <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="social-link">
            <FaInstagram className="social-icon" />
          </a>
          <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="social-link">
            <FaLinkedin className="social-icon" />
          </a>
        </div>
        <p className="copyright">
          © {currentYear} LO&FO. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
