import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Save, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { AssessmentResult, DraftAssessment, Questionnaire } from '../types';

export function AssessmentPage() {
  const navigate = useNavigate();
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [draft, setDraft] = useState<DraftAssessment | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<Questionnaire>('/assessments/questions'),
      apiRequest<DraftAssessment | null>('/assessments/draft'),
    ])
      .then(([loadedQuestionnaire, loadedDraft]) => {
        if (!active) return;
        setQuestionnaire(loadedQuestionnaire);
        setDraft(loadedDraft);
        if (loadedDraft) {
          setAnswers(
            Object.fromEntries(loadedDraft.answers.map((answer) => [answer.question_key, answer.score])),
          );
        }
      })
      .catch((caught: Error) => {
        if (active) setError(caught.message || 'The check-in could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const answeredCount = questionnaire
    ? questionnaire.questions.filter((question) => answers[question.id] !== undefined).length
    : 0;
  const progress = questionnaire ? (answeredCount / questionnaire.questions.length) * 100 : 0;
  const answerPayload = useMemo(
    () =>
      questionnaire
        ? questionnaire.questions
            .filter((question) => answers[question.id] !== undefined)
            .map((question) => ({ question_key: question.id, score: answers[question.id] }))
        : [],
    [answers, questionnaire],
  );

  async function persistDraft(): Promise<DraftAssessment> {
    const saved = await apiRequest<DraftAssessment>('/assessments/draft', {
      method: 'PUT',
      body: JSON.stringify({ draft_id: draft?.id, answers: answerPayload }),
    });
    setDraft(saved);
    return saved;
  }

  async function handleSaveDraft() {
    setSaving(true);
    setError('');
    try {
      await persistDraft();
      navigate('/employee');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Your draft could not be saved. Your answers are still on this page.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!questionnaire || submitting || saving) return;
    if (answeredCount !== questionnaire.questions.length) {
      setError('Answer all three questions before submitting, or save a draft to continue later.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const saved = await persistDraft();
      const result = await apiRequest<AssessmentResult>(`/assessments/${saved.id}/submit`, {
        method: 'POST',
        headers: { 'X-Draft-Updated-At': saved.updated_at },
      });
      navigate(`/employee/results/${result.id}`);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Unable to submit your check-in. Your answers remain available to save.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading)
    return (
      <div className="page-loading" role="status">
        Preparing your check-in...
      </div>
    );
  if (!questionnaire)
    return (
      <div className="page-stack">
        <div className="inline-error" role="alert">
          {error || 'The questionnaire could not be loaded.'}
        </div>
        <Link className="text-link" to="/employee">
          <ArrowLeft size={15} /> Back to overview
        </Link>
      </div>
    );

  return (
    <div className="page-stack assessment-page">
      <div className="breadcrumb-row">
        <Link to="/employee">
          <ArrowLeft size={15} /> Back to overview
        </Link>
        <span>EMPLOYEE CHECK-IN</span>
      </div>
      <section className="assessment-intro">
        <div className="eyebrow">A MOMENT FOR YOURSELF</div>
        <h1>How are things feeling?</h1>
        <p>
          Answer each question based on your experience. You can save an incomplete check-in and return to it
          later.
        </p>
        <div className="assessment-meta">
          <span>
            <span className="meta-dot" /> 3 questions
          </span>
          <span>0 to 10, higher is more positive</span>
          <span>All answers required to submit</span>
        </div>
      </section>

      <div className="progress-panel surface-card">
        <div className="progress-topline">
          <span>YOUR PROGRESS</span>
          <strong>{answeredCount} of 3 answered</strong>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="questionnaire-form">
        <section className="question-group">
          {questionnaire.questions.map((question, index) => (
            <div className="question-card surface-card" key={question.id}>
              <fieldset>
                <legend>
                  <span className="question-index">0{index + 1}</span>
                  {question.prompt}
                </legend>
                <div className="scale-options scale-options-11">
                  {questionnaire.scale.map((option) => (
                    <label
                      className={`scale-option ${answers[question.id] === option.value ? 'selected' : ''}`}
                      key={option.value}
                    >
                      <input
                        type="radio"
                        disabled={saving || submitting}
                        name={question.id}
                        value={option.value}
                        aria-label={`${question.prompt} ${option.value} out of 10`}
                        checked={answers[question.id] === option.value}
                        onChange={() => {
                          setAnswers((current) => ({ ...current, [question.id]: option.value }));
                          setError('');
                        }}
                      />
                      <span className="scale-dot">{option.value}</span>
                    </label>
                  ))}
                </div>
                <div className="scale-anchors">
                  <span>Not at all</span>
                  <span>Completely</span>
                </div>
              </fieldset>
            </div>
          ))}
        </section>

        <section className="privacy-notice-card">
          <div className="notice-icon">
            <ShieldCheck size={20} />
          </div>
          <div className="notice-copy">
            <strong>About this demonstration</strong>
            <p>{questionnaire.notice}</p>
          </div>
        </section>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="assessment-submit-row assessment-actions-row">
          <button
            className="secondary-button"
            type="button"
            onClick={() => void handleSaveDraft()}
            disabled={saving || submitting}
          >
            <Save size={15} /> {saving ? 'Saving...' : 'Save draft & leave'}
          </button>
          <div className="submit-action">
            <span>
              {answeredCount === 3
                ? 'Ready to submit'
                : `${3 - answeredCount} ${answeredCount === 2 ? 'answer' : 'answers'} remaining`}
            </span>
            <button className="primary-button" type="submit" disabled={submitting || saving}>
              {submitting ? 'Submitting...' : 'Submit check-in'} <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </form>
      {draft && <p className="draft-meta">Last saved {new Date(draft.updated_at).toLocaleString()}.</p>}
    </div>
  );
}
