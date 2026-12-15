import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, LockKeyhole } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { formatDate, formatScore, scoreTone } from '../lib/format';
import type { AssessmentResult } from '../types';

const QUESTION_LABELS: Record<string, string> = {
  connection: 'How connected do you feel to the people around you?',
  support: 'How supported do you feel at work?',
  workload: 'How manageable does your workload feel?',
};

export function ResultsPage() {
  const { id } = useParams();
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    setResult(null);
    apiRequest<AssessmentResult>(`/assessments/${encodeURIComponent(id)}`)
      .then((data) => {
        if (active) setResult(data);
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
  }, [id]);

  if (loading)
    return (
      <div className="page-loading" role="status">
        Loading your results...
      </div>
    );
  if (!result)
    return (
      <div className="page-stack">
        <div className="inline-error" role="alert">
          {error || 'This result could not be found.'}
        </div>
        <Link className="text-link" to="/employee">
          <ArrowLeft size={15} /> Back to overview
        </Link>
      </div>
    );

  return (
    <div className="page-stack results-page">
      <div className="breadcrumb-row">
        <Link to="/employee">
          <ArrowLeft size={15} /> Back to overview
        </Link>
        <span>YOUR RESULTS</span>
      </div>
      <section className="results-heading">
        <div className="eyebrow">YOUR PERSONAL CHECK-IN</div>
        <h1>Check-in submitted</h1>
        <p>
          This score is a simple summary of your three responses. It is intended for this fictional exercise
          only and has no clinical or diagnostic meaning.
        </p>
        <div className="result-date">
          <CalendarDays size={15} /> Submitted {formatDate(result.completed_at)}
        </div>
      </section>

      <section className="surface-card overall-result-card result-score-card">
        <div className="eyebrow">YOUR WELLBEING SCORE</div>
        <div className="overall-score-row">
          <div className={`overall-score ${scoreTone(result.overall_score)}`}>
            {formatScore(result.overall_score)}
            <span>/100</span>
          </div>
          <div className="overall-score-copy">
            <h2>One snapshot in time.</h2>
            <p>Calculated on the server as the arithmetic mean of your three answers, multiplied by ten.</p>
          </div>
        </div>
        <div className="overall-scale">
          <span>0</span>
          <div className="overall-scale-track">
            <div style={{ width: `${result.overall_score}%` }} />
          </div>
          <span>100</span>
        </div>
      </section>

      <section className="section-heading-row results-section-heading">
        <div>
          <div className="eyebrow">YOUR RESPONSES</div>
          <h2>Three questions</h2>
        </div>
        <span className="section-meta">Visible only to you</span>
      </section>
      <section className="response-list">
        {result.answers.map((answer) => (
          <article className="surface-card response-card" key={answer.question_key}>
            <div>
              <div className="eyebrow">{answer.question_key.toUpperCase()}</div>
              <h3>{QUESTION_LABELS[answer.question_key] ?? answer.question_key}</h3>
            </div>
            <strong>
              {answer.score}
              <span>/10</span>
            </strong>
          </article>
        ))}
      </section>

      <section className="privacy-banner result-privacy-banner">
        <div className="privacy-banner-icon">
          <LockKeyhole size={19} />
        </div>
        <div>
          <strong>Your result belongs to you.</strong>
          <p>
            HR dashboards do not contain individual answers, scores or employee identifiers. Only group-level
            aggregates are made available, subject to the minimum respondent threshold.
          </p>
        </div>
        <div className="privacy-banner-stamp">
          PRIVATE
          <br />
          BY DESIGN
        </div>
      </section>
      <p className="results-disclaimer">
        This is a fictional demonstration exercise using synthetic data. It is not the Lacis psychometric
        engine, a clinically validated instrument, or a medical device.
      </p>
    </div>
  );
}
