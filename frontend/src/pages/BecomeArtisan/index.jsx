import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { artisanApplicationService } from '../../services/artisanApplicationService';
import './BecomeArtisan.css';

const fieldClass = 'artisan-field';
const labelClass = 'artisan-field-label';

const benefits = [
  { icon: '◇', title: 'Showcase your craft', detail: 'Tell your story to people who value handmade.' },
  { icon: '↗', title: 'Meet genuine buyers', detail: 'Find a wider audience for your work.' },
  { icon: '✳', title: 'Grow your skills', detail: 'Discover workshops and learn together.' },
  { icon: '♡', title: 'Keep heritage alive', detail: 'Help traditional crafts thrive for generations.' }
];

const BecomeArtisan = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [existingApplication, setExistingApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    businessName: '',
    description: '',
    craftTypes: '',
    skills: '',
    yearsOfExperience: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    portfolio: ''
  });

  useEffect(() => {
    let active = true;

    artisanApplicationService.getMyApplication()
      .then((response) => {
        if (active && response.data.success) {
          setExistingApplication(response.data.application);
        }
      })
      .catch((err) => {
        if (active && err.response?.status !== 404) {
          console.error('Error checking application:', err);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const data = {
        ...formData,
        craftTypes: formData.craftTypes.split(',').map(c => c.trim()).filter(Boolean),
        skills: formData.skills.split(',').map(s => s.trim()).filter(Boolean),
        yearsOfExperience: parseInt(formData.yearsOfExperience),
        location: {
          address: formData.address,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode
        }
      };

      const response = await artisanApplicationService.submitApplication(data);
      if (response.data.success) {
        navigate('/customer/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="artisan-page-loading" role="status">
        <span className="artisan-loading-mark" aria-hidden="true">✳</span>
        <span>Preparing your application…</span>
      </div>
    );
  }

  if (existingApplication) {
    return (
      <section className="artisan-application-page">
        <div className="artisan-status-card">
          <div className="artisan-pottery-mark" aria-hidden="true">♧</div>
          <p className="artisan-eyebrow">CraftVeda artisan community</p>
          <h1>Your craft journey is underway</h1>
          <p className="artisan-status-intro">Thank you for sharing your craft with us, {user?.name || 'artisan'}.</p>
          <div className="artisan-status-panel">
            <h2>Your application status</h2>
            <p className="artisan-status-value">
              <span className={`artisan-status-dot artisan-status-${existingApplication.status?.toLowerCase()}`} />
              {existingApplication.status}
            </p>
            {existingApplication.adminNotes && (
              <p className="artisan-status-notes">Notes: {existingApplication.adminNotes}</p>
            )}
          </div>
          <button
            onClick={() => navigate('/customer/dashboard')}
            className="artisan-submit-button"
          >
            Back to Dashboard <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="artisan-application-page">
      <div className="artisan-application-layout">
        <aside className="artisan-story-panel">
          <img
            src="/images/artisan-application-pottery.png"
            alt="An artisan hand-painting a decorative pottery cup"
            className="artisan-story-image"
          />
          <div className="artisan-story-shade" />
          <div className="artisan-story-content">
            <span className="artisan-story-kicker"><span aria-hidden="true">✳</span> MADE WITH MEANING</span>
            <div>
              <p className="artisan-story-quote">“Every handmade piece carries a little piece of home.”</p>
              <span className="artisan-story-caption">Your hands hold a heritage worth sharing.</span>
            </div>
            <div className="artisan-story-signoff">
              <span className="artisan-story-seal" aria-hidden="true">CV</span>
              <span>Rooted in tradition<br /><strong>Made for the world</strong></span>
            </div>
          </div>
        </aside>

        <div className="artisan-form-card">
          <header className="artisan-form-heading">
            <span className="artisan-pottery-mark" aria-hidden="true">♧</span>
            <p className="artisan-eyebrow">Your next chapter starts here</p>
            <h1>Become an Artisan</h1>
            <p>Share your craft with the world</p>
            <span className="artisan-heading-flourish" aria-hidden="true">✣</span>
          </header>

          {error && (
            <div className="artisan-form-error" role="alert">
              <span aria-hidden="true">!</span>{error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="artisan-application-form">
            <div className="artisan-fields-grid">
              <div className="artisan-form-field">
                <label htmlFor="businessName" className={labelClass}>Business Name <span>*</span></label>
                <input
                  id="businessName"
                  type="text"
                  name="businessName"
                  value={formData.businessName}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                  placeholder="Your craft business name"
                />
              </div>

              <div className="artisan-form-field">
                <label htmlFor="yearsOfExperience" className={labelClass}>Years of Experience <span>*</span></label>
                <input
                  id="yearsOfExperience"
                  type="number"
                  name="yearsOfExperience"
                  value={formData.yearsOfExperience}
                  onChange={handleChange}
                  required
                  min="0"
                  className={fieldClass}
                  placeholder="How many years have you been crafting?"
                />
              </div>

              <div className="artisan-form-field">
                <label htmlFor="craftTypes" className={labelClass}>Craft Types <span>*</span> <span className="artisan-label-hint">(comma-separated)</span></label>
                <input
                  id="craftTypes"
                  type="text"
                  name="craftTypes"
                  value={formData.craftTypes}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                  placeholder="e.g., Pottery, Handloom, Woodwork"
                />
              </div>

              <div className="artisan-form-field">
                <label htmlFor="skills" className={labelClass}>Skills <span className="artisan-label-hint">(comma-separated)</span></label>
                <input
                  id="skills"
                  type="text"
                  name="skills"
                  value={formData.skills}
                  onChange={handleChange}
                  className={fieldClass}
                  placeholder="e.g., Wheel throwing, Natural dyes"
                />
              </div>

              <div className="artisan-form-field artisan-form-field-wide">
                <label htmlFor="description" className={labelClass}>Description <span>*</span></label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  required
                  rows={3}
                  className={fieldClass}
                  placeholder="Tell us about your craft and business"
                />
              </div>
            </div>

            <fieldset className="artisan-location-fields">
              <legend>Your location <span>Where your craft comes to life</span></legend>
              <div className="artisan-fields-grid">
                <div className="artisan-form-field artisan-form-field-wide">
                  <label htmlFor="address" className={labelClass}>Address</label>
                  <input
                    id="address"
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    className={fieldClass}
                    placeholder="Street, village or neighbourhood"
                  />
                </div>

                <div className="artisan-form-field">
                  <label htmlFor="city" className={labelClass}>City</label>
                  <input
                    id="city"
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    className={fieldClass}
                  />
                </div>
                <div className="artisan-form-field">
                  <label htmlFor="state" className={labelClass}>State</label>
                  <input
                    id="state"
                    type="text"
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                    className={fieldClass}
                  />
                </div>

                <div className="artisan-form-field artisan-form-field-wide">
                  <label htmlFor="pincode" className={labelClass}>Pincode</label>
                  <input
                    id="pincode"
                    type="text"
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleChange}
                    className={fieldClass}
                    placeholder="Postal code"
                  />
                </div>
              </div>
            </fieldset>

            <div className="artisan-form-field">
              <label htmlFor="portfolio" className={labelClass}>Portfolio URL</label>
              <input
                id="portfolio"
                type="url"
                name="portfolio"
                value={formData.portfolio}
                onChange={handleChange}
                className={fieldClass}
                placeholder="Link to your website or social media"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="artisan-submit-button"
            >
              {submitting ? 'Submitting…' : 'Submit Application'}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
            <p className="artisan-form-footnote"><span aria-hidden="true">✧</span> Your story will be reviewed by our artisan team.</p>
          </form>
        </div>

        <aside className="artisan-benefits-card">
          <p className="artisan-eyebrow">A community that cares</p>
          <h2>Why join<br />CraftVeda?</h2>
          <div className="artisan-benefits-list">
            {benefits.map((benefit) => (
              <div className="artisan-benefit" key={benefit.title}>
                <span className="artisan-benefit-icon" aria-hidden="true">{benefit.icon}</span>
                <span>
                  <strong>{benefit.title}</strong>
                  <small>{benefit.detail}</small>
                </span>
              </div>
            ))}
          </div>
          <div className="artisan-benefits-note">
            <span aria-hidden="true">“</span>
            <p>Tradition in your hands. Possibility at your fingertips.</p>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default BecomeArtisan;
