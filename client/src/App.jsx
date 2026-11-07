import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const SITE = 'https://www.cdo2cycles.com';
const NAV = [
  ['Spare parts', `${SITE}/yamaha-genuine-parts`],
  ['News', `${SITE}/news-and-events`],
  ['Careers', '/'],
  ['Kando card', `${SITE}/my-kandocard`],
  ['Contact us', `${SITE}/contact-us`],
];

const emptyForm = { title: '', department: '', location: '', description: '' };

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);

  useEffect(() => {
    api.listJobs().then(setJobs).catch((e) => setError(e.message));
  }, []);

  // Escape closes the mobile/tablet menu and returns focus to the menu button.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const job = await api.createJob(form);
      setJobs([job, ...jobs]);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onDelete(id) {
    try {
      await api.deleteJob(id);
      setJobs(jobs.filter((j) => j._id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <header className={`site-header${menuOpen ? ' is-open' : ''}`}>
        <a className="site-name" href={SITE}>
          CDO 2 Cycles
        </a>
        <button
          type="button"
          className="nav-toggle"
          ref={toggleRef}
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="nav-toggle__bar" />
          <span className="nav-toggle__bar" />
          <span className="nav-toggle__bar" />
        </button>
        <nav id="site-nav" aria-label="Main">
          {NAV.map(([label, href]) => (
            <a
              key={label}
              href={href}
              aria-current={label === 'Careers' ? 'page' : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}
          <a
            className="cta"
            href={`${SITE}/online-motorcycle-loan-application-form`}
            onClick={() => setMenuOpen(false)}
          >
            Apply now
          </a>
        </nav>
      </header>
      <main className="container">
        <h1>CDO 2 Cycles Careers</h1>
        {error && <p className="error" role="alert">{error}</p>}

        <form onSubmit={onSubmit} className="card">
          <h2>Post a job</h2>
          <div className="field">
            <label htmlFor="job-title">Title <span className="note">(required)</span></label>
            <input
              id="job-title"
              name="title"
              placeholder="e.g. Service mechanic"
              value={form.title}
              onChange={onChange}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="job-department">Department <span className="note">(optional)</span></label>
            <input
              id="job-department"
              name="department"
              placeholder="e.g. Service"
              value={form.department}
              onChange={onChange}
            />
          </div>
          <div className="field">
            <label htmlFor="job-location">Location <span className="note">(optional)</span></label>
            <input
              id="job-location"
              name="location"
              placeholder="e.g. Cagayan de Oro"
              value={form.location}
              onChange={onChange}
            />
          </div>
          <div className="field">
            <label htmlFor="job-description">Description <span className="note">(required)</span></label>
            <textarea
              id="job-description"
              name="description"
              value={form.description}
              onChange={onChange}
              required
            />
          </div>
          <button type="submit">Create job</button>
        </form>

        <h2>Open positions</h2>
        {jobs.length === 0 && <p>No jobs yet.</p>}
        {jobs.map((job) => (
          <article key={job._id} className="card">
            <h3>{job.title}</h3>
            <p className="meta">
              {[job.department, job.location, job.type].filter(Boolean).join(' · ')}
            </p>
            <p>{job.description}</p>
            <button onClick={() => onDelete(job._id)}>Delete</button>
          </article>
        ))}
      </main>
    </>
  );
}
