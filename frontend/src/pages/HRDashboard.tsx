import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, ShieldCheck, UsersRound } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { HRDashboard as HRDashboardData } from '../types';

export function HRDashboard() {
  const [dashboard, setDashboard] = useState<HRDashboardData | null>(null);
  const [teamId, setTeamId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const query = teamId ? `?team_id=${encodeURIComponent(teamId)}` : '';
    apiRequest<HRDashboardData>(`/dashboard/hr${query}`)
      .then((data) => {
        if (active) setDashboard(data);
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
  }, [teamId]);

  if (loading && !dashboard)
    return (
      <div className="page-loading" role="status">
        Loading organization insights...
      </div>
    );
  if (error && !dashboard)
    return (
      <div className="inline-error" role="alert">
        {error}
      </div>
    );
  if (!dashboard)
    return (
      <div className="inline-error" role="alert">
        Dashboard data is unavailable.
      </div>
    );

  const pending = loading || teamId !== (dashboard.selected_team_id ?? '');
  const groupLabel = dashboard.selected_team_name ?? 'All teams';
  const averageLabel = dashboard.average_score === null ? 'Withheld' : dashboard.average_score.toFixed(1);
  const participationLabel =
    dashboard.participation_rate === null ? '—' : `${dashboard.participation_rate.toFixed(1)}%`;

  return (
    <div className="page-stack hr-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">ORGANIZATION OVERVIEW</div>
          <h1>Team wellbeing</h1>
          <p className="page-subtitle">Aggregate check-in results for {dashboard.organization_name}.</p>
        </div>
        <div className="date-chip">
          <Building2 size={16} /> Reporting month: {dashboard.reporting_month}
        </div>
      </section>

      <section className="hr-filter-row surface-card">
        <div>
          <label htmlFor="team-filter">Team filter</label>
          <select id="team-filter" value={teamId} onChange={(event) => setTeamId(event.target.value)}>
            <option value="">All teams</option>
            {dashboard.teams.map((team) => (
              <option value={team.id} key={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </div>
        {!pending && (
          <p>
            {groupLabel} · Fixed reporting period · {dashboard.reporting_month}
          </p>
        )}
      </section>

      {error && (
        <div className="inline-error" role="alert">
          {error}
        </div>
      )}

      {pending && !error && <div role="status">Updating results...</div>}
      {!pending && !error && (
        <>
          <section className="hr-privacy-callout">
            <div className="hr-callout-icon">
              <ShieldCheck size={19} />
            </div>
            <div>
              <strong>Aggregate insights only</strong>
              <p>
                HR sees group results only. Average scores are withheld when fewer than{' '}
                {dashboard.minimum_cohort_size} employees have responded.
              </p>
            </div>
            <span className="privacy-status">
              <span /> PRIVACY ACTIVE
            </span>
          </section>

          <section className="metric-grid">
            <article className="surface-card metric-card">
              <div className="metric-card-top">
                <span className="eyebrow">AVERAGE WELLBEING SCORE</span>
                <div className="metric-icon coral-metric">
                  <CheckCircle2 size={18} />
                </div>
              </div>
              <div className="metric-value metric-value-text">
                {averageLabel}
                {dashboard.average_score !== null && <span>/100</span>}
              </div>
              <p>
                {dashboard.suppressed
                  ? 'Insufficient responses'
                  : 'Mean of each respondent’s latest submitted check-in'}
              </p>
              <div className="metric-footnote">
                <span className="metric-dot coral-dot" />{' '}
                {dashboard.suppressed ? 'Score withheld for privacy' : 'Aggregate score only'}
              </div>
            </article>
            <article className="surface-card metric-card">
              <div className="metric-card-top">
                <span className="eyebrow">RESPONDENTS</span>
                <div className="metric-icon blue-metric">
                  <UsersRound size={18} />
                </div>
              </div>
              <div className="metric-value">
                {dashboard.respondents}
                <span>/{dashboard.eligible_employees}</span>
              </div>
              <p>Distinct employees with a submitted check-in</p>
              <div className="metric-footnote">
                <span className="metric-dot blue-dot" /> Drafts are not counted
              </div>
            </article>
            <article className="surface-card metric-card">
              <div className="metric-card-top">
                <span className="eyebrow">PARTICIPATION RATE</span>
                <div className="metric-icon lavender-metric">
                  <Building2 size={18} />
                </div>
              </div>
              <div className="metric-value">{participationLabel}</div>
              <p>
                {dashboard.eligible_employees === 0
                  ? 'No eligible employees'
                  : `${dashboard.respondents} of ${dashboard.eligible_employees} eligible employees`}
              </p>
              <div className="metric-footnote">
                <span className="metric-dot lavender-dot" /> Fixed reporting month
              </div>
            </article>
          </section>
        </>
      )}
      <section className="hr-footnote-card">
        <div className="hr-footnote-icon">
          <ShieldCheck size={17} />
        </div>
        <div>
          <strong>How to read these aggregates</strong>
          <p>
            Each employee contributes only their latest submitted check-in in the reporting month. Drafts are
            excluded. Small-group suppression reduces direct disclosure but cannot eliminate every inference
            risk, especially when comparing overlapping groups or repeated reporting periods.
          </p>
        </div>
      </section>
    </div>
  );
}
