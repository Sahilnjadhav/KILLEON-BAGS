import React, { useState, useMemo } from 'react';
import { Search, X, MapPin, Phone, Mail, ExternalLink, Store } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import { STORE_LOCATIONS, STORE_STATES, STORE_CITIES } from '../data/storesData';

const GOOGLE_MAPS_BASE = 'https://www.google.com/maps/search/?api=1&query=';

export default function StoresPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  // Derived city list — if a state is selected, show only cities from that state
  const availableCities = useMemo(() => {
    if (!selectedState) return STORE_CITIES;
    return [
      ...new Set(
        STORE_LOCATIONS
          .filter((s) => s.state === selectedState)
          .map((s) => s.city)
      ),
    ].sort();
  }, [selectedState]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STORE_LOCATIONS.filter((store) => {
      const matchesSearch =
        !q ||
        store.city.toLowerCase().includes(q) ||
        store.name.toLowerCase().includes(q) ||
        store.state.toLowerCase().includes(q) ||
        store.address.toLowerCase().includes(q);
      const matchesState = !selectedState || store.state === selectedState;
      const matchesCity = !selectedCity || store.city === selectedCity;
      return matchesSearch && matchesState && matchesCity;
    });
  }, [searchQuery, selectedState, selectedCity]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedState('');
    setSelectedCity('');
  };

  const hasActiveFilters = searchQuery.trim() || selectedState || selectedCity;

  const openMap = (mapQuery) => {
    window.open(`${GOOGLE_MAPS_BASE}${encodeURIComponent(mapQuery)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <PageContainer>
      {/* ── Hero Banner ── */}
      <div className="stores-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Find Our Stores' }]} />
          <div className="stores-hero-content">
            <span className="stores-hero-eyebrow">Offline Experience</span>
            <h1 className="stores-hero-title">Find a KILLEON Store Near You</h1>
            <p className="stores-hero-desc">
              Visit one of our premium experience stores across India to touch, feel and choose
              your perfect KILLEON bag — guided by our in-store craft specialists.
            </p>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      <div className="stores-filter-bar">
        <div className="container">
          <div className="stores-filter-row">
            {/* City / Name Search */}
            <div className="stores-search-wrapper">
              <Search size={16} className="stores-search-icon" aria-hidden="true" />
              <input
                id="store-search-input"
                type="search"
                className="stores-search-input"
                placeholder="Search by city, store name or area…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search stores by city or name"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="stores-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* State Filter */}
            <select
              id="store-state-filter"
              className="stores-select"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedCity(''); // reset city when state changes
              }}
              aria-label="Filter by state"
            >
              <option value="">All States</option>
              {STORE_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* City Filter */}
            <select
              id="store-city-filter"
              className="stores-select"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              aria-label="Filter by city"
            >
              <option value="">All Cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Reset */}
            {hasActiveFilters && (
              <button
                type="button"
                id="store-filter-reset"
                className="stores-reset-btn"
                onClick={handleReset}
                aria-label="Reset all filters"
              >
                <X size={14} />
                <span>Reset</span>
              </button>
            )}
          </div>

          <p className="stores-results-count" aria-live="polite">
            {filteredStores.length === 0
              ? 'No stores found'
              : `${filteredStores.length} store${filteredStores.length !== 1 ? 's' : ''} found`}
          </p>
        </div>
      </div>

      {/* ── Store Cards Grid ── */}
      <div className="stores-body">
        <div className="container">
          {filteredStores.length === 0 ? (
            /* Empty State */
            <div className="stores-empty">
              <div className="stores-empty-icon">
                <Store size={40} />
              </div>
              <h2 className="stores-empty-title">No Stores Found</h2>
              <p className="stores-empty-desc">
                We couldn't find a store matching your search or filters. Try a different city or
                clear the filters to view all available stores.
              </p>
              <button
                type="button"
                id="stores-empty-reset"
                className="btn btn-primary"
                onClick={handleReset}
              >
                View All Stores
              </button>
            </div>
          ) : (
            <div className="stores-grid">
              {filteredStores.map((store) => (
                <article key={store.id} className="store-card" id={`store-card-${store.id}`}>
                  {/* Store Image */}
                  <div className="store-card-img-wrap">
                    <img
                      src={store.imageUrl}
                      alt={`${store.name} store`}
                      className="store-card-img"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    {store.isDemo && (
                      <span className="store-demo-badge" title="This is a demo location — not a verified KILLEON physical address">
                        Demo Location
                      </span>
                    )}
                  </div>

                  {/* Store Body */}
                  <div className="store-card-body">
                    <div className="store-card-header">
                      <h2 className="store-card-name">{store.name}</h2>
                      <span className="store-city-pill">{store.city}, {store.state}</span>
                    </div>

                    <address className="store-card-address">
                      <MapPin size={14} className="store-info-icon" aria-hidden="true" />
                      <span>{store.address}</span>
                    </address>

                    <div className="store-card-contacts">
                      <a
                        href={`tel:${store.phone.replace(/\s/g, '')}`}
                        className="store-contact-link"
                        aria-label={`Call ${store.name}`}
                      >
                        <Phone size={13} aria-hidden="true" />
                        <span>{store.phone}</span>
                      </a>
                      <a
                        href={`mailto:${store.email}`}
                        className="store-contact-link"
                        aria-label={`Email ${store.name}`}
                      >
                        <Mail size={13} aria-hidden="true" />
                        <span>{store.email}</span>
                      </a>
                    </div>

                    <button
                      type="button"
                      id={`map-btn-${store.id}`}
                      className="store-map-btn"
                      onClick={() => openMap(store.mapQuery)}
                      aria-label={`View ${store.name} on Google Maps`}
                    >
                      <MapPin size={14} aria-hidden="true" />
                      <span>View on Map</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Demo Data Notice */}
      <div className="stores-demo-notice">
        <div className="container">
          <p>
            <strong>Note:</strong> Store locations shown are demo data for UI purposes only and are not verified
            KILLEON physical addresses. Actual store addresses will replace this data when officially confirmed.
          </p>
        </div>
      </div>
    </PageContainer>
  );
}
