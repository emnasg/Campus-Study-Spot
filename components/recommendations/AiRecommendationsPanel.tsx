'use client';

import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { ApiError, ApiResponse } from '@/types';

type RecommendationsLoadState = 'idle' | 'loading' | 'success' | 'error' | 'empty' | 'upsell';
type BookingType = 'solo' | 'group';
type NoisePreference = 'quiet' | 'moderate' | 'collaborative';
type AiScenario = 'live' | 'loading' | 'error' | 'empty' | 'success' | 'upsell';

interface TimeWindow {
  start: string;
  end: string;
  predictedBusyScore: number;
  likelyToBeBookedProbability: number;
  confidence: number;
  reason: string;
}

interface RecommendationItem {
  spotId: string;
  title: string;
  location: string;
  spotType: 'standard' | 'premium';
  score: number;
  predictedBusyScore: number;
  likelyToBeBookedProbability: number;
  bestWindows: TimeWindow[];
  matchedAmenities: string[];
  missingAmenities: string[];
  fitSummary: string;
  reason: string;
}

interface AiRecommendationsResponse {
  generatedAt: string;
  aiProvider: 'openrouter' | 'mock';
  model: string | null;
  assumptions: {
    forecastModel: string;
    note: string;
  };
  recommendations: RecommendationItem[];
}

interface RecommendationRequestInput {
  taskType: string;
  bookingType: BookingType;
  durationMinutes: number;
  noisePreference: NoisePreference;
  requiredAmenitiesRaw: string;
}

export interface AiRecommendationsPanelProps {
  scenario?: AiScenario;
  isPremiumUser?: boolean;
  recommendations?: RecommendationItem[];
}

const defaultInput: RecommendationRequestInput = {
  taskType: 'Exam prep',
  bookingType: 'solo',
  durationMinutes: 90,
  noisePreference: 'quiet',
  requiredAmenitiesRaw: 'quiet, power outlets',
};

const sampleRecommendations: RecommendationItem[] = [
  {
    spotId: '11111111-1111-1111-1111-111111111111',
    title: 'Library Quiet Pod',
    location: 'Main Library - Level 2',
    spotType: 'standard',
    score: 88,
    predictedBusyScore: 38,
    likelyToBeBookedProbability: 0.38,
    bestWindows: [
      {
        start: '13:00',
        end: '14:00',
        predictedBusyScore: 33,
        likelyToBeBookedProbability: 0.33,
        confidence: 0.67,
        reason: 'Typically quieter between class blocks.',
      },
      {
        start: '15:00',
        end: '16:00',
        predictedBusyScore: 41,
        likelyToBeBookedProbability: 0.41,
        confidence: 0.59,
        reason: 'Moderate demand window.',
      },
    ],
    matchedAmenities: ['quiet', 'power outlets'],
    missingAmenities: [],
    fitSummary: 'Top amenity matches: quiet, power outlets. Likely booking probability is 38%.',
    reason:
      'Library Quiet Pod is a strong fit for focused study with lower expected midday demand.',
  },
];

function toErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const maybeError = payload as Partial<ApiError>;
  return typeof maybeError.message === 'string' && maybeError.message.length > 0
    ? maybeError.message
    : fallback;
}

function parseAmenityInput(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatTag(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function RecommendationSkeletonGrid(): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {[0, 1].map((id) => (
        <Card key={id} className="p-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-6 w-2/3" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-16 w-full" />
          <Skeleton className="mt-3 h-10 w-36" />
        </Card>
      ))}
    </div>
  );
}

export default function AiRecommendationsPanel({
  scenario = 'live',
  isPremiumUser = false,
  recommendations,
}: AiRecommendationsPanelProps): ReactElement {
  const router = useRouter();
  const dockRef = useRef<HTMLElement | null>(null);
  const dockToggleRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeDialogButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [input, setInput] = useState<RecommendationRequestInput>(defaultInput);
  const [loadState, setLoadState] = useState<RecommendationsLoadState>('idle');
  const [items, setItems] = useState<RecommendationItem[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [resultsNote, setResultsNote] = useState('');
  const [dockOpen, setDockOpen] = useState(scenario !== 'live');
  const [resultsDialogOpen, setResultsDialogOpen] = useState(scenario === 'success');

  const isLive = scenario === 'live';
  const isResultsDialogVisible = (scenario === 'success' && !isLive) || resultsDialogOpen;

  useEffect(() => {
    if (!resultsDialogOpen && !dockOpen) return;

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      if (resultsDialogOpen) {
        setResultsDialogOpen(false);
        return;
      }
      setDockOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dockOpen, resultsDialogOpen]);

  useEffect(() => {
    if (!dockOpen) return;

    const onMouseDown = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (dockRef.current?.contains(target)) return;
      if (dockToggleRef.current?.contains(target)) return;
      setDockOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [dockOpen]);

  useEffect(() => {
    if (!isResultsDialogVisible) {
      previousFocusRef.current?.focus();
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeDialogButtonRef.current?.focus();

    const onDialogKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focusableElements = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const focusable = Array.from(focusableElements).filter(
        (element) => !element.hasAttribute('disabled')
      );

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onDialogKeyDown);
    return () => document.removeEventListener('keydown', onDialogKeyDown);
  }, [isResultsDialogVisible]);

  const viewState: RecommendationsLoadState = useMemo(() => {
    if (isLive) return loadState;
    if (scenario === 'loading') return 'loading';
    if (scenario === 'error') return 'error';
    if (scenario === 'empty') return 'empty';
    if (scenario === 'upsell') return 'upsell';
    if (scenario === 'success') return 'success';
    return 'idle';
  }, [isLive, loadState, scenario]);

  const viewItems =
    isLive && viewState === 'success'
      ? items
      : scenario === 'success'
        ? (recommendations ?? sampleRecommendations)
        : [];

  const handleSubmit = async (): Promise<void> => {
    if (!isLive) return;

    if (!isPremiumUser) {
      setLoadState('upsell');
      return;
    }

    setLoadState('loading');
    setErrorMessage('');
    setResultsNote('');

    try {
      const response = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          taskType: input.taskType,
          bookingType: input.bookingType,
          durationMinutes: input.durationMinutes,
          noisePreference: input.noisePreference,
          requiredAmenities: parseAmenityInput(input.requiredAmenitiesRaw),
          maxResults: 3,
        }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        if (response.status === 403) {
          setLoadState('upsell');
          return;
        }

        if (response.status === 404) {
          const topThreeFallback = sampleRecommendations.slice(0, 3);
          setItems(topThreeFallback);
          setResultsNote(
            'Using demo recommendations because the AI API is not available in this environment yet.'
          );
          setLoadState(topThreeFallback.length > 0 ? 'success' : 'empty');
          if (topThreeFallback.length > 0) {
            setResultsDialogOpen(true);
            setDockOpen(false);
          }
          return;
        }

        setErrorMessage(toErrorMessage(payload, 'Unable to generate recommendations right now.'));
        setLoadState('error');
        return;
      }

      const apiResponse = payload as Partial<ApiResponse<AiRecommendationsResponse>>;
      const nextRecommendations = apiResponse.data?.recommendations;

      if (!Array.isArray(nextRecommendations)) {
        setErrorMessage('Received an unexpected recommendation response. Please try again.');
        setLoadState('error');
        return;
      }

      const topThree = nextRecommendations.slice(0, 3);
      setItems(topThree);
      setLoadState(topThree.length > 0 ? 'success' : 'empty');
      if (topThree.length > 0) {
        setResultsDialogOpen(true);
        setDockOpen(false);
      }
    } catch {
      setErrorMessage(
        'Unable to generate recommendations right now. Please check your connection and try again.'
      );
      setLoadState('error');
    }
  };

  const delayClassByIndex = (index: number): string => {
    if (index === 0) return 'delay-75';
    if (index === 1) return 'delay-150';
    return 'delay-200';
  };

  if (isLive && !isPremiumUser) {
    return <></>;
  }

  return (
    <>
      <div className="fixed bottom-20 right-4 z-40 md:right-6">
        <button
          ref={dockToggleRef}
          type="button"
          aria-label={dockOpen ? 'Collapse assistant' : 'Open assistant'}
          aria-expanded={dockOpen}
          aria-controls="ai-assistant-dock"
          onClick={() => setDockOpen((previous) => !previous)}
          className="group relative inline-flex h-14 w-14 items-center justify-center rounded-full border border-primary/30 bg-gradient-to-br from-primary to-info text-primary-foreground shadow-xl shadow-primary/30 transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 hover:shadow-2xl hover:shadow-info/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span
            aria-hidden="true"
            className="absolute -inset-2 -z-10 rounded-full bg-gradient-to-br from-primary/20 to-info/25 opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100"
          />
          <span className="text-sm font-semibold tracking-tight">AI</span>
          <span className="sr-only">{dockOpen ? 'Collapse Assistant' : 'Open Assistant'}</span>
        </button>
      </div>

      {dockOpen && (
        <section
          ref={dockRef}
          id="ai-assistant-dock"
          className="fixed bottom-36 right-4 z-40 w-[calc(100vw-1.5rem)] md:right-6 md:w-[38rem]"
          aria-label="AI assistant dock"
        >
          <Card className="max-h-[72vh] overflow-y-auto border-border/80 bg-gradient-to-br from-background via-background to-muted/50 shadow-2xl shadow-primary/20">
            <CardHeader>
              <CardTitle>Tell AI what matters for this session</CardTitle>
              <CardDescription>
                Update your preferences anytime, submit again, and compare refined suggestions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                <label
                  className="space-y-1 text-sm font-medium text-foreground"
                  htmlFor="ai-task-type"
                >
                  Study task
                  <input
                    id="ai-task-type"
                    value={input.taskType}
                    onChange={(event) =>
                      setInput((previous) => ({ ...previous, taskType: event.target.value }))
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    placeholder="Exam prep"
                  />
                </label>

                <label
                  className="space-y-1 text-sm font-medium text-foreground"
                  htmlFor="ai-booking-type"
                >
                  Session type
                  <select
                    id="ai-booking-type"
                    value={input.bookingType}
                    onChange={(event) =>
                      setInput((previous) => ({
                        ...previous,
                        bookingType: event.target.value as BookingType,
                      }))
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="solo">Solo</option>
                    <option value="group">Group</option>
                  </select>
                </label>

                <label
                  className="space-y-1 text-sm font-medium text-foreground"
                  htmlFor="ai-noise-preference"
                >
                  Noise preference
                  <select
                    id="ai-noise-preference"
                    value={input.noisePreference}
                    onChange={(event) =>
                      setInput((previous) => ({
                        ...previous,
                        noisePreference: event.target.value as NoisePreference,
                      }))
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="quiet">Quiet</option>
                    <option value="moderate">Moderate</option>
                    <option value="collaborative">Collaborative</option>
                  </select>
                </label>

                <label
                  className="space-y-1 text-sm font-medium text-foreground"
                  htmlFor="ai-duration-minutes"
                >
                  Duration (minutes)
                  <input
                    id="ai-duration-minutes"
                    type="number"
                    min={30}
                    max={360}
                    step={30}
                    value={input.durationMinutes}
                    onChange={(event) =>
                      setInput((previous) => ({
                        ...previous,
                        durationMinutes: Number(event.target.value) || 90,
                      }))
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </label>
              </div>

              <label
                className="space-y-1 text-sm font-medium text-foreground"
                htmlFor="ai-required-amenities"
              >
                Must-have amenities (comma-separated)
                <input
                  id="ai-required-amenities"
                  value={input.requiredAmenitiesRaw}
                  onChange={(event) =>
                    setInput((previous) => ({
                      ...previous,
                      requiredAmenitiesRaw: event.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  placeholder="quiet, power outlets, whiteboard"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {isPremiumUser
                    ? 'Premium active: submit to open your top 3 ranked spots.'
                    : 'Free plan: submit to see upgrade options in context.'}
                </p>
                <Button onClick={() => void handleSubmit()} className="shadow-sm">
                  Generate Top 3 Suggestions
                </Button>
              </div>

              {viewState === 'loading' && <RecommendationSkeletonGrid />}

              {viewState === 'error' && (
                <Alert className="border-destructive/40 bg-destructive/5">
                  <AlertTitle>Recommendation request failed</AlertTitle>
                  <AlertDescription>
                    {errorMessage || 'Please try again in a moment.'}
                  </AlertDescription>
                  <Button className="mt-3" variant="secondary" onClick={() => void handleSubmit()}>
                    Retry Request
                  </Button>
                </Alert>
              )}

              {viewState === 'empty' && (
                <Alert>
                  <AlertTitle>No recommendation match right now</AlertTitle>
                  <AlertDescription>
                    Try broadening your amenities or noise preference, then submit again.
                  </AlertDescription>
                </Alert>
              )}

              {viewState === 'upsell' && (
                <Card className="border-info/30 bg-info/5">
                  <CardHeader>
                    <CardTitle>Upgrade to unlock AI recommendations</CardTitle>
                    <CardDescription>
                      You can keep browsing now, or upgrade to get ranked fit scores and quieter
                      windows.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    <Button onClick={() => router.push('/pricing?reason=ai-recommendations')}>
                      Upgrade to Premium
                    </Button>
                    <Button variant="secondary" onClick={() => setDockOpen(false)}>
                      Keep Browsing
                    </Button>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {isResultsDialogVisible && viewItems.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <button
            type="button"
            aria-label="Close recommendations dialog"
            className="absolute inset-0"
            onClick={() => setResultsDialogOpen(false)}
          />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-results-title"
            className="relative z-10 max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-border bg-gradient-to-b from-background to-muted/40 p-4 shadow-2xl shadow-primary/10"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 id="ai-results-title" className="text-xl font-semibold tracking-tight">
                  Top 3 AI Study Spot Suggestions
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ranked for your current preferences. Open the assistant again to refine results.
                </p>
              </div>
              <button
                ref={closeDialogButtonRef}
                type="button"
                onClick={() => setResultsDialogOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Close
              </button>
            </div>

            {resultsNote && (
              <Alert className="mb-3 border-info/40 bg-info/10">
                <AlertDescription>{resultsNote}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-live="polite">
              {viewItems.map((item, index) => {
                const topWindow = item.bestWindows[0];
                const isTopPick = index === 0;

                return (
                  <Card
                    key={item.spotId}
                    className={`transition-all duration-500 ${delayClassByIndex(index)} ${
                      isTopPick
                        ? 'border-primary shadow-lg shadow-primary/20 ring-1 ring-primary/20'
                        : ''
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1 flex items-center gap-2">
                            <Badge variant="outline" className="font-semibold">
                              #{index + 1}
                            </Badge>
                            {isTopPick && <Badge className="font-semibold">Top Pick</Badge>}
                          </div>
                          <CardTitle className="text-base tracking-tight">{item.title}</CardTitle>
                          <CardDescription>{item.location}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="font-semibold">Fit Score {item.score}</Badge>
                        <Badge variant="secondary">Busy {item.predictedBusyScore}/100</Badge>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Why this spot
                        </p>
                        <p className="mt-1 text-sm text-foreground">{item.reason}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Top amenity matches
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {item.matchedAmenities.length > 0 ? (
                            item.matchedAmenities.slice(0, 3).map((amenity) => (
                              <Badge key={`${item.spotId}-${amenity}`} variant="secondary">
                                {formatTag(amenity)}
                              </Badge>
                            ))
                          ) : (
                            <Badge variant="outline">No direct amenity matches</Badge>
                          )}
                        </div>
                      </div>

                      {topWindow && (
                        <div className="rounded-md border border-border p-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Best window
                          </p>
                          <p className="mt-1 text-sm font-medium text-foreground">
                            {topWindow.start} - {topWindow.end}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Confidence {(topWindow.confidence * 100).toFixed(0)}% · Booking
                            likelihood {(item.likelyToBeBookedProbability * 100).toFixed(0)}%
                          </p>
                        </div>
                      )}

                      <Button
                        className="w-full shadow-sm"
                        onClick={() => router.push(`/dashboard/spots/${item.spotId}`)}
                      >
                        Review Spot and Book
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border/70 pt-3">
              <Button variant="secondary" onClick={() => setDockOpen(true)}>
                Refine Preferences
              </Button>
              <Button onClick={() => setResultsDialogOpen(false)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
