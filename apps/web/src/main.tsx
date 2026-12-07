import '@fontsource-variable/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Button, Empty, Loading, Panel, Problem } from './components/ui';
import { Workspace } from './components/workspace';
import { AuthPage, useSession } from './features/session';
import { auth, RequestError, useRecord, type Profile } from './lib/api';
import './styles.css';

const Dashboard = lazy(() => import('./features/dashboard').then((m) => ({ default: m.Dashboard })));
const Students = lazy(() => import('./features/student').then((m) => ({ default: m.Students })));
const StudentDetail = lazy(() =>
  import('./features/student').then((m) => ({ default: m.StudentDetail })),
);
const EvidenceList = lazy(() =>
  import('./features/evidence').then((m) => ({ default: m.EvidenceList })),
);
const ClassScores = lazy(() =>
  import('./features/teacher-forms').then((m) => ({ default: m.ClassScores })),
);
const AssessmentDetail = lazy(() =>
  import('./features/decisions').then((m) => ({ default: m.AssessmentDetail })),
);
const RecommendationDetail = lazy(() =>
  import('./features/decisions').then((m) => ({ default: m.RecommendationDetail })),
);
const InterventionDetail = lazy(() =>
  import('./features/decisions').then((m) => ({ default: m.InterventionDetail })),
);
const CatalogPage = lazy(() =>
  import('./features/administration').then((m) => ({ default: m.CatalogPage })),
);
const ActivityDetail = lazy(() =>
  import('./features/administration').then((m) => ({ default: m.ActivityDetail })),
);
const Settings = lazy(() => import('./features/administration').then((m) => ({ default: m.Settings })));
const Audit = lazy(() => import('./features/administration').then((m) => ({ default: m.Audit })));
const Reports = lazy(() => import('./features/reports').then((m) => ({ default: m.Reports })));

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 20_000,
        retry: (failures, error) =>
          failures < 1 && (!(error instanceof RequestError) || error.status >= 500),
      },
    },
  });

function App() {
  const session = useSession();
  const path = useLocation();
  if (path.pathname === '/reset-password') return <AuthPage key="reset" session={session} />;
  if (session === undefined && auth)
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <Panel>
          <Loading />
        </Panel>
      </main>
    );
  if (!session) {
    if (path.pathname === '/login' || path.pathname === '/forgot-password')
      return <AuthPage key={path.pathname} />;
    return <Navigate to="/login" replace state={{ back: path.pathname + path.search }} />;
  }
  if (path.pathname === '/login' || path.pathname === '/forgot-password')
    return (
      <Navigate
        to={
          path.state?.back?.startsWith('/') && !path.state.back.startsWith('//') ? path.state.back : '/'
        }
        replace
      />
    );
  return <AccountWorkspace key={session.user.id} />;
}

function AccountWorkspace() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <SignedIn />
    </QueryClientProvider>
  );
}

function SignedIn() {
  const profile = useRecord<Profile>('/me');
  const signOut = () => {
    void auth?.auth.signOut({ scope: 'local' });
  };
  if (profile.isPending)
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <Panel>
          <Loading />
        </Panel>
      </main>
    );
  if (!profile.data)
    return (
      <main className="mx-auto grid max-w-md gap-3 px-4 py-12">
        <Problem error={profile.error} retry={() => void profile.refetch()} />
        <Button onClick={signOut}>Sign out</Button>
      </main>
    );
  const user = profile.data;
  const admin = user.role === 'administrator';
  const math = user.role === 'math_teacher';
  const academics = admin || math;
  return (
    <Workspace profile={user} signOut={signOut}>
      <Suspense
        fallback={
          <Panel>
            <Loading />
          </Panel>
        }
      >
        <Routes>
          <Route path="/" element={<Dashboard profile={user} />} />
          <Route path="/students" element={<Students profile={user} />} />
          <Route path="/students/:id" element={<StudentDetail profile={user} />} />
          <Route
            path="/observations"
            element={<EvidenceList key="observations" type="observations" profile={user} />}
          />
          <Route path="/reports/:type?" element={<Reports profile={user} />} />
          {academics && (
            <>
              <Route
                path="/assessments"
                element={<EvidenceList key="assessments" type="assessments" profile={user} />}
              />
              {math && <Route path="/assessments/class" element={<ClassScores profile={user} />} />}
              <Route path="/assessments/:id" element={<AssessmentDetail profile={user} />} />
              <Route
                path="/learning-gaps"
                element={<EvidenceList key="gaps" type="learning-gaps" profile={user} />}
              />
              <Route
                path="/recommendations"
                element={<EvidenceList key="recommendations" type="recommendations" profile={user} />}
              />
              <Route path="/recommendations/:id" element={<RecommendationDetail profile={user} />} />
              <Route
                path="/interventions"
                element={<EvidenceList key="interventions" type="interventions" profile={user} />}
              />
              <Route path="/interventions/:id" element={<InterventionDetail profile={user} />} />
              <Route
                path="/reassessments"
                element={<EvidenceList key="reassessments" type="reassessments" profile={user} />}
              />
              <Route
                path="/activities"
                element={<CatalogPage key="activities" resource="remedial-activities" profile={user} />}
              />
              <Route path="/activities/:id" element={<ActivityDetail profile={user} />} />
            </>
          )}
          {admin && (
            <>
              <Route
                path="/users"
                element={<CatalogPage key="users" resource="users" profile={user} />}
              />
              <Route
                path="/assignments"
                element={<CatalogPage key="assignments" resource="teacher-assignments" profile={user} />}
              />
              <Route
                path="/sections"
                element={<CatalogPage key="sections" resource="sections" profile={user} />}
              />
              <Route
                path="/subjects"
                element={<CatalogPage key="subjects" resource="subjects" profile={user} />}
              />
              <Route
                path="/competencies"
                element={<CatalogPage key="competencies" resource="competencies" profile={user} />}
              />
              <Route
                path="/instruments"
                element={
                  <CatalogPage key="instruments" resource="assessment-instruments" profile={user} />
                }
              />
              <Route
                path="/indicators"
                element={
                  <CatalogPage key="indicators" resource="behavioral-indicators" profile={user} />
                }
              />
              <Route
                path="/rules"
                element={<CatalogPage key="rules" resource="educational-rules" profile={user} />}
              />
              <Route path="/settings" element={<Settings profile={user} />} />
              <Route path="/audit" element={<Audit profile={user} />} />
            </>
          )}
          <Route
            path="*"
            element={
              <Panel>
                <Empty
                  title="This page is unavailable"
                  note="Open the overview to return to your workspace."
                  action={
                    <Button asChild variant="outline">
                      <Link to="/">Go to overview</Link>
                    </Button>
                  }
                />
              </Panel>
            }
          />
        </Routes>
      </Suspense>
    </Workspace>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <Toaster position="bottom-right" closeButton toastOptions={{ className: 'toast' }} />
    </BrowserRouter>
  </StrictMode>,
);
