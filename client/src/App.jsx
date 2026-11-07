import { useEffect, useState } from 'react';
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

  useEffect(() => {
    api.listJobs().then(setJobs).catch((e) => setError(e.message));
  }, []);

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
      <header className="site-header">
        <a className="site-name" href={SITE}>
          CDO 2 Cycles
        </a>
        <nav aria-label="Main">
          {NAV.map(([label, href]) => (
            <a key={label} href={href} aria-current={label === 'Careers' ? 'page' : undefined}>
              {label}
            </a>
          ))}
          <a className="cta" href={`${SITE}/online-motorcycle-loan-application-form`}>
            Apply now
          </a>
        </nav>
      </header>
      <main className="container">
        <h1>CDO 2 Cycles Careers</h1>
        {error && <p className="error">{error}</p>}

        <form onSubmit={onSubmit} className="card">
          <h2>Post a job</h2>
          <input name="title" placeholder="Title" value={form.title} onChange={onChange} required />
          <input name="department" placeholder="Department" value={form.department} onChange={onChange} />
          <input name="location" placeholder="Location" value={form.location} onChange={onChange} />
          <textarea
            name="description"
            placeholder="Description"
            value={form.description}
            onChange={onChange}
            required
          />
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
