import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import Toast from '../common/Toast';

export default function PageContainer({ children, className = '' }) {
  const { pathname } = useLocation();

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className={`page-container ${className}`}>
      <Header />
      <main className="main-content" id="main-content">
        {children}
      </main>
      <Footer />
      <Toast />
    </div>
  );
}
