import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useCmsContent } from '../../hooks/useCmsContent';
import { INITIAL_CONTACT_CONTENT, INITIAL_FOOTER_CONTENT } from '../../data/cmsDefaults';
import { isValidEmail } from '../../utils/validation';

// Genuine SVG social brand icons
function InstagramIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function TwitterIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function LinkedinIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

export default function Footer() {
  const { brand, resetAllData } = useApp();
  const { content: contact } = useCmsContent('contact', INITIAL_CONTACT_CONTENT);
  const { content: footer } = useCmsContent('footer', INITIAL_FOOTER_CONTENT);
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState({ text: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Merge social links from CMS contact page
  const socialLinks = contact?.socialLinks || INITIAL_CONTACT_CONTENT.socialLinks;

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setFeedback({ text: 'Please enter your email address.', type: 'error' });
      return;
    }

    if (!isValidEmail(email)) {
      setFeedback({ text: 'Please enter a valid email address.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    // Simulate instantaneous demo response without external network call
    setTimeout(() => {
      setIsSubmitting(false);
      setFeedback({
        text: 'Thank you for subscribing to the KILLEON newsletter! (Demo mode)',
        type: 'success',
      });
      setEmail('');
    }, 400);
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer" id="main-footer">
      {/* Newsletter Section inside Footer */}
      <div className="footer-newsletter">
        <div className="container">
          <div className="newsletter-box">
            <div className="newsletter-info">
              <h3>Join the KILLEON Inner Circle</h3>
              <p>
                Receive early access to seasonal capsule drops, leather care guides, and exclusive 10% welcome offers.
              </p>
            </div>

            <form className="newsletter-form" onSubmit={handleNewsletterSubmit} noValidate>
              <div className="newsletter-form-row">
                <input
                  type="email"
                  className="newsletter-input"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (feedback.text) setFeedback({ text: '', type: '' });
                  }}
                  aria-label="Email for newsletter subscription"
                  required
                />
                <button
                  type="submit"
                  className="btn btn-accent btn-sm"
                  disabled={isSubmitting}
                  aria-label="Subscribe to newsletter"
                >
                  <Send size={15} aria-hidden="true" />
                  <span>{isSubmitting ? 'Subscribing...' : 'Subscribe'}</span>
                </button>
              </div>

              {feedback.text && (
                <div
                  className={`newsletter-feedback ${feedback.type}`}
                  role="status"
                  aria-live="polite"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 size={14} aria-hidden="true" />
                  ) : (
                    <AlertCircle size={14} aria-hidden="true" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="footer-top">
        <div className="container">
          <div className="footer-grid">
            {/* Col 1: Brand Info */}
            <div>
              <p className="footer-brand-title">
                {brand.name}{' '}
                <span style={{ fontSize: '0.8125rem', letterSpacing: '0.22em', color: 'var(--color-warm-accent-light)', fontWeight: 700 }}>
                  {brand.descriptor}
                </span>
              </p>
              <p className="footer-brand-desc">
                Precision-engineered executive briefcases, shockproof laptop bags, ergonomic student backpacks, and durable travel duffels handcrafted for distinction.
              </p>

              {/* Social Links */}
              <div className="footer-social-links" aria-label="Social media channels">
                {socialLinks?.instagram && (
                  <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Visit KILLEON Instagram">
                    <InstagramIcon size={18} />
                  </a>
                )}
                {socialLinks?.facebook && (
                  <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Visit KILLEON Facebook">
                    <FacebookIcon size={18} />
                  </a>
                )}
                {socialLinks?.twitter && (
                  <a href={socialLinks.twitter} target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Visit KILLEON Twitter / X">
                    <TwitterIcon size={18} />
                  </a>
                )}
                {socialLinks?.linkedin && (
                  <a href={socialLinks.linkedin} target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Visit KILLEON LinkedIn">
                    <LinkedinIcon size={18} />
                  </a>
                )}
              </div>
            </div>

            {/* Col 2: Categories */}
            <div>
              <p className="footer-col-title">Collections</p>
              <ul className="footer-link-list">
                <li><Link to="/categories/office-bags" className="footer-link">Office Bags</Link></li>
                <li><Link to="/categories/laptop-bags" className="footer-link">Laptop Bags</Link></li>
                <li><Link to="/categories/business-briefcases" className="footer-link">Business Briefcases</Link></li>
                <li><Link to="/categories/backpacks" className="footer-link">Executive Backpacks</Link></li>
                <li><Link to="/categories/college-bags" className="footer-link">College Backpacks</Link></li>
                <li><Link to="/categories/travel-bags" className="footer-link">Travel & Duffels</Link></li>
                <li><Link to="/categories/school-bags" className="footer-link">School Bags</Link></li>
              </ul>
            </div>

            {/* Col 3: Customer Service */}
            <div>
              <p className="footer-col-title">Customer Care</p>
              <ul className="footer-link-list">
                <li><Link to="/my-orders" className="footer-link">Track Your Order</Link></li>
                <li><Link to="/shipping-policy" className="footer-link">Shipping & Delivery</Link></li>
                <li><Link to="/return-policy" className="footer-link">Return & Exchange</Link></li>
                <li><Link to="/faq" className="footer-link">Frequently Asked Questions</Link></li>
                <li><Link to="/contact" className="footer-link">Contact Customer Support</Link></li>
                <li><Link to="/offers" className="footer-link">Special Offers & Coupons</Link></li>
              </ul>
            </div>

            {/* Col 4: Company & Legal */}
            <div>
              <p className="footer-col-title">Company</p>
              <ul className="footer-link-list">
                <li><Link to="/about" className="footer-link">About Us</Link></li>
                <li><Link to="/contact" className="footer-link">Contact Us</Link></li>
                <li><Link to="/stores" className="footer-link">Find Our Stores</Link></li>
                <li><Link to="/blog" className="footer-link">Leather Craft Blog</Link></li>
                <li><Link to="/privacy-policy" className="footer-link">Privacy Policy</Link></li>
                <li><Link to="/terms-and-conditions" className="footer-link">Terms & Conditions</Link></li>
                <li>
                  {/* <button
                    type="button"
                    onClick={resetAllData}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--color-warm-accent-light)',
                      fontSize: '0.8125rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      marginTop: '8px',
                      padding: 0,
                    }}
                    title="Reset all demo data back to factory seeds"
                  >
                    <RotateCcw size={12} />
                    <span>Reset Demo Data</span>
                  </button> */}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Bottom Bar */}
      <div className="container">
        <div className="footer-bottom">
          <p>© {currentYear} {brand.name} India Pvt. Ltd. All rights reserved. Handcrafted with precision.</p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.75rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={14} color="var(--color-warm-accent)" />
              Secure 256-Bit SSL Checkout
            </span>
            <span>•</span>
            <span>All Major Indian Cards & UPI Accepted</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
