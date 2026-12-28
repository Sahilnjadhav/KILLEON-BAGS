import React, { useState } from 'react';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import Button from '../components/common/Button';
import { useApp } from '../context/AppContext';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_CONTACT_CONTENT } from '../data/cmsDefaults';
import { isValidEmail, isValidPhone } from '../utils/validation';

export default function ContactPage() {
  const { brand, addToast } = useApp();
  const { content: contact } = useCmsContent('contact', INITIAL_CONTACT_CONTENT);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const [errors, setErrors] = useState({});
  const [submittedData, setSubmittedData] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) {
      errs.name = 'Full name is required.';
    } else if (formData.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.';
    }

    if (!formData.email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!isValidEmail(formData.email)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (formData.phone && formData.phone.trim()) {
      const cleanPhone = formData.phone.replace(/\D/g, '');
      if (!isValidPhone(cleanPhone)) {
        errs.phone = 'Please enter a valid 10-digit Indian mobile number.';
      }
    }

    if (!formData.subject.trim()) {
      errs.subject = 'Please specify a subject for your inquiry.';
    } else if (formData.subject.trim().length < 3) {
      errs.subject = 'Subject must be at least 3 characters.';
    }

    if (!formData.message.trim()) {
      errs.message = 'Inquiry message cannot be empty.';
    } else if (formData.message.trim().length < 10) {
      errs.message = 'Please provide more details (minimum 10 characters).';
    }

    return errs;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setIsSubmitting(true);

    // Simulate demo transmission
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmittedData({ ...formData });
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      setErrors({});
      addToast('Demo inquiry recorded successfully!', 'success');
    }, 500);
  };

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Contact Us' }]} />

        <SectionHeading
          subtitle={contact.subtitle || 'Direct Concierge & Atelier Assistance'}
          title={contact.title || 'Contact KILLEON BAGS'}
          description={contact.description || 'Have questions? We are here to assist.'}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '2.5rem',
            marginTop: '2rem',
          }}
        >
          {/* Contact Details Card */}
          <div
            style={{
              backgroundColor: 'var(--color-primary-chocolate)',
              color: 'var(--color-white)',
              borderRadius: 'var(--radius-xl)',
              padding: '2.5rem 2rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '2rem',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div>
              <span
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 800,
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  color: 'var(--color-warm-accent-light)',
                  display: 'block',
                  marginBottom: '0.5rem',
                }}
              >
                {contact.conciergeEyebrow || 'Atelier Concierge Desk'}
              </span>
              <h3 style={{ fontSize: '1.375rem', color: 'var(--color-white)', margin: '0 0 0.75rem' }}>
                {contact.conciergeTitle || 'Customer Care & Product Support'}
              </h3>
              <p
                style={{
                  color: 'var(--color-text-inverse-muted)',
                  fontSize: '0.875rem',
                  lineHeight: 1.65,
                  margin: 0,
                }}
              >
                {contact.conciergeDescription || ''}
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Phone size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <span style={{ display: 'block', fontWeight: 600, color: 'var(--color-white)' }}>
                    Customer Hotline
                  </span>
                  <span style={{ color: 'var(--color-text-inverse-muted)' }}>
                    {contact.helplinePhone || brand.supportPhone}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Mail size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <span style={{ display: 'block', fontWeight: 600, color: 'var(--color-white)' }}>
                    Electronic Mail
                  </span>
                  <span style={{ color: 'var(--color-text-inverse-muted)' }}>
                    {contact.officialEmail || brand.supportEmail}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <MapPin size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <span style={{ display: 'block', fontWeight: 600, color: 'var(--color-white)' }}>
                    Atelier Venue
                  </span>
                  <span style={{ color: 'var(--color-text-inverse-muted)', lineHeight: 1.5, display: 'block' }}>
                    {contact.businessAddress || 'Bengaluru, Karnataka'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Clock size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <span style={{ display: 'block', fontWeight: 600, color: 'var(--color-white)' }}>
                    Operating Hours
                  </span>
                  <span style={{ color: 'var(--color-text-inverse-muted)' }}>
                    {contact.operatingHours || 'Monday – Saturday: 10:00 AM – 7:30 PM IST'}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'rgba(255,255,255,0.08)',
                padding: '1rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.75rem',
                color: 'var(--color-text-inverse-muted)',
                lineHeight: 1.5,
              }}
            >
              {contact.corporateNotice || `Looking to customize briefcases or laptop folios with corporate embossing for teams of 20+? Select "Corporate Inquiry" in the form.`}
            </div>
          </div>

          {/* Contact Form Card */}
          <div
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-xl)',
              padding: '2.5rem 2rem',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {submittedData ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '2rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-success-bg)',
                    border: '2px solid var(--color-success-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1.25rem',
                  }}
                >
                  <CheckCircle2 size={32} color="var(--color-success)" />
                </div>

                <h3 style={{ fontSize: '1.375rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>
                  Demo Submission Received
                </h3>

                <div
                  role="status"
                  style={{
                    backgroundColor: 'var(--color-cream-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1rem 1.25rem',
                    margin: '1rem 0 1.5rem',
                    textAlign: 'left',
                    width: '100%',
                    fontSize: '0.875rem',
                    lineHeight: 1.6,
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <p style={{ fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '4px' }}>
                    Notice: This is a prototype simulation.
                  </p>
                  <p style={{ margin: 0 }}>
                    No actual email or SMS was transmitted or stored on an external mail server. Your demo message has been logged in your browser session for evaluation.
                  </p>
                  <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--color-border)', paddingTop: '0.75rem', fontSize: '0.8125rem' }}>
                    <p style={{ margin: '2px 0' }}><strong>Submitted By:</strong> {submittedData.name} ({submittedData.email})</p>
                    {submittedData.phone && <p style={{ margin: '2px 0' }}><strong>Mobile:</strong> {submittedData.phone}</p>}
                    <p style={{ margin: '2px 0' }}><strong>Subject:</strong> {submittedData.subject}</p>
                  </div>
                </div>

                <Button variant="secondary" onClick={() => setSubmittedData(null)} icon={RotateCcw}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: '0 0 0.25rem' }}>
                    Send an Inquiry
                  </h3>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                    All fields marked with an asterisk (*) are required.
                  </p>
                </div>

                {/* Name */}
                <div>
                  <label htmlFor="contact-name" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (errors.name) setErrors({ ...errors, name: null });
                    }}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.875rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${errors.name ? 'var(--color-error)' : 'var(--color-border)'}`,
                      fontSize: '0.875rem',
                    }}
                    placeholder="e.g. Priya Nair"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  />
                  {errors.name && (
                    <span id="contact-name-error" role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <AlertCircle size={12} /> {errors.name}
                    </span>
                  )}
                </div>

                {/* Email & Phone */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                  <div>
                    <label htmlFor="contact-email" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      Email Address *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        if (errors.email) setErrors({ ...errors, email: null });
                      }}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.875rem',
                        borderRadius: 'var(--radius-sm)',
                        border: `1px solid ${errors.email ? 'var(--color-error)' : 'var(--color-border)'}`,
                        fontSize: '0.875rem',
                      }}
                      placeholder="e.g. priya@example.com"
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    />
                    {errors.email && (
                      <span id="contact-email-error" role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <AlertCircle size={12} /> {errors.email}
                      </span>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-phone" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      <span>Mobile Number</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 400 }}>Optional</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData({ ...formData, phone: e.target.value });
                        if (errors.phone) setErrors({ ...errors, phone: null });
                      }}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.875rem',
                        borderRadius: 'var(--radius-sm)',
                        border: `1px solid ${errors.phone ? 'var(--color-error)' : 'var(--color-border)'}`,
                        fontSize: '0.875rem',
                      }}
                      placeholder="10-digit Indian mobile"
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
                    />
                    {errors.phone && (
                      <span id="contact-phone-error" role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <AlertCircle size={12} /> {errors.phone}
                      </span>
                    )}
                  </div>
                </div>

                {/* Subject */}
                <div>
                  <label htmlFor="contact-subject" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                    Subject *
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => {
                      setFormData({ ...formData, subject: e.target.value });
                      if (errors.subject) setErrors({ ...errors, subject: null });
                    }}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.875rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${errors.subject ? 'var(--color-error)' : 'var(--color-border)'}`,
                      fontSize: '0.875rem',
                    }}
                    placeholder="e.g. Inquiring about 16-inch laptop pocket compatibility in Sovereign Briefcase"
                    aria-invalid={Boolean(errors.subject)}
                    aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                  />
                  {errors.subject && (
                    <span id="contact-subject-error" role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <AlertCircle size={12} /> {errors.subject}
                    </span>
                  )}
                </div>

                {/* Message */}
                <div>
                  <label htmlFor="contact-message" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) => {
                      setFormData({ ...formData, message: e.target.value });
                      if (errors.message) setErrors({ ...errors, message: null });
                    }}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.875rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${errors.message ? 'var(--color-error)' : 'var(--color-border)'}`,
                      fontSize: '0.875rem',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                    placeholder="How may our specialists assist you today?"
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  />
                  {errors.message && (
                    <span id="contact-message-error" role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <AlertCircle size={12} /> {errors.message}
                    </span>
                  )}
                </div>

                <Button type="submit" variant="primary" icon={Send} fullWidth disabled={isSubmitting}>
                  {isSubmitting ? 'Recording Demo Inquiry...' : 'Submit Inquiry'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
