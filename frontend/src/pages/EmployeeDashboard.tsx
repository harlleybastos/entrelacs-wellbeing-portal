import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, LockKeyhole, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { apiRequest } from '../lib/api';
import { formatDate, formatScore, scoreTone } from '../lib/format';
import type { AssessmentResult, DraftAssessment } from '../types';

export function EmployeeDashboard() {
  const { user } = useAuth();
  const [assessments, setAssessments] = useState<AssessmentResult[]>([]);
  const [draft, setDraft] = useState<DraftAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<AssessmentResult[]>('/assessments/me'),
      apiRequest<DraftAssessment | null>('/assessments/draft'),
    ])
      .then(([history, savedDraft]) => {
        if (!active) return;
        setAssessments(history);
        setDraft(savedDraft);
      })
      .catch((caught: Error) => {
        if (active) setError(caught.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading)
    return (
      <div role="status" className="page-loading">
        Loading your activity...
      </div>
    );
  if (error)
    return (
      <div className="inline-error" role="alert">
        {error}
      </div>
    );

  const latest = assessments[0];
  const firstName = user?.full_name.split(' ')[0] ?? 'there';
  const checkInLink = '/employee/assessment';

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">YOUR PERSONAL SPACE</div>
          <h1>Good to see you, {firstName}.</h1>
          <p className="page-subtitle">A moment to reflect on your current experience.</p>
        </div>
        <div className="date-chip">
          <CalendarDays size={16} /> Employee workspace
        </div>
      </section>

      <section className="employee-hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <Sparkles size={14} /> WELLBEING CHECK-IN
          </div>
          <h2>How are things feeling at the moment?</h2>
          <p>
            Reflect on your connection, the support you feel at work and how manageable your workload feels.
            There are no right or wrong answers.
          </p>
          <Link className="hero-button" to={checkInLink}>
            {draft ? 'Resume saved check-in' : latest ? 'Start another check-in' : 'Start your check-in'}{' '}
            <ArrowRight size={17} />
          </Link>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-ring ring-a" />
          <div className="hero-ring ring-b" />
          <div className="hero-ring ring-c" />
          <div className="hero-orb">
            <span />
            <span />
            <span />
          </div>
          <div className="hero-note note-top">Connection</div>
          <div className="hero-note note-bottom">Wellbeing</div>
        </div>
      </section>

      {draft && (
        <section className="surface-card draft-resume-card">
          <div className="card-icon lavender-icon">
            <Clock3 size={19} />
          </div>
          <div>
            <div className="eyebrow">SAVED DRAFT</div>
            <h3>Your check-in is waiting for you.</h3>
            <p>
              {draft.answers.length} of 3 answers saved · Updated {formatDate(draft.updated_at)}
            </p>
          </div>
          <Link className="secondary-button" to={checkInLink}>
            Resume <ArrowRight size={15} />
          </Link>
        </section>
      )}

      <section className="section-heading-row">
        <div>
          <div className="eyebrow">YOUR ACTIVITY</div>
          <h2>Your latest submitted check-in</h2>
        </div>
        <span className="section-meta">Private to you</span>
      </section>

      {latest ? (
        <div className="activity-grid">
          <article className="surface-card latest-card">
            <div className="latest-card-top">
              <div className="card-icon coral-icon">
                <CheckCircle2 size={19} />
              </div>
              <span className="completed-label">
                <span /> SUBMITTED
              </span>
            </div>
            <div className="latest-card-main">
              <div>
                <div className="eyebrow">LATEST CHECK-IN</div>
                <h3>Your wellbeing snapshot</h3>
                <p>Submitted on {formatDate(latest.completed_at)}</p>
              </div>
              <div className={`score-bubble ${scoreTone(latest.overall_score)}`}>
                <strong>{formatScore(latest.overall_score)}</strong>
                <span>/100</span>
              </div>
            </div>
            <Link className="card-link" to={`/employee/results/${latest.id}`}>
              View your answers and score <ArrowRight size={16} />
            </Link>
          </article>
          <article className="surface-card activity-side-card">
            <div className="card-icon lavender-icon">
              <Clock3 size={19} />
            </div>
            <div className="eyebrow">CHECK-IN HISTORY</div>
            <div className="history-count">{assessments.length.toString().padStart(2, '0')}</div>
            <p>{assessments.length === 1 ? 'check-in submitted' : 'check-ins submitted'}</p>
            <span className="muted-small">Your history is visible only to you.</span>
          </article>
        </div>
      ) : (
        <div className="surface-card empty-state-card">
          <div className="empty-state-icon">
            <Clock3 size={22} />
          </div>
          <div>
            <h3>Your first check-in is waiting</h3>
            <p>Save a draft if you need to return later, or submit when all three answers are complete.</p>
          </div>
          <Link className="secondary-button" to={checkInLink}>
            Begin check-in <ArrowRight size={16} />
          </Link>
        </div>
      )}

      {assessments.length > 1 && (
        <section aria-label="Previous check-ins" className="surface-card history-list">
          <h2>Previous check-ins</h2>
          {assessments.slice(1).map((item) => (
            <Link key={item.id} to={`/employee/results/${item.id}`}>
              <time dateTime={item.completed_at}>{new Date(item.completed_at).toLocaleString()}</time>
              <strong>{formatScore(item.overall_score)} / 100</strong>
              <ArrowRight size={16} />
            </Link>
          ))}
        </section>
      )}

      <section className="privacy-banner">
        <div className="privacy-banner-icon">
          <LockKeyhole size={19} />
        </div>
        <div>
          <strong>Your individual answers are private.</strong>
          <p>HR sees group results only. Groups need five respondents before HR can see an average.</p>
        </div>
        <div className="privacy-banner-stamp">
          PRIVATE
          <br />
          BY DESIGN
        </div>
      </section>
    </div>
  );
}
