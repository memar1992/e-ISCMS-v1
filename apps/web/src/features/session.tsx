import { zodResolver } from '@hookform/resolvers/zod';
import { credentials, resetPassword } from '@eiscms/shared';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, BookOpen, GraduationCap, KeyRound, LogIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Field, Problem, Submit } from '../components/ui';
import { auth } from '../lib/api';

export function Brand({ logo }: { logo?: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {logo ? (
        <img src={logo} alt="School logo" className="size-10 shrink-0 rounded-md object-contain" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-primary text-ink">
          <GraduationCap size={23} strokeWidth={1.8} />
        </span>
      )}
      <div>
        <div className="text-[1.07rem] leading-tight font-bold tracking-tight">e-ISCMS</div>
        <div className="caption">Classroom workspace</div>
      </div>
    </div>
  );
}

export function useSession() {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    if (!auth) return;
    const { data } = auth.auth.onAuthStateChange((_event, value) => setSession(value));
    return () => data.subscription.unsubscribe();
  }, []);
  return auth ? session : null;
}

const emailSchema = credentials.pick({ email: true });

export function AuthPage({ session }: { session?: Session | null }) {
  const { pathname } = useLocation();
  const resetting = pathname === '/reset-password';
  const requesting = pathname === '/forgot-password';
  const navigate = useNavigate();
  const [problem, setProblem] = useState<Error>();
  const [sent, setSent] = useState(false);
  const signIn = useForm<z.infer<typeof credentials>>({
    resolver: zodResolver(credentials),
    mode: 'onBlur',
  });
  const request = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema) });
  const reset = useForm<z.infer<typeof resetPassword>>({
    resolver: zodResolver(resetPassword),
    mode: 'onBlur',
  });
  const heading = resetting
    ? 'Set a new password'
    : requesting
      ? 'Reset your password'
      : 'Sign in to your workspace';
  const title = resetting
    ? 'Enter a new password for your school account.'
    : requesting
      ? 'We’ll send a reset link to your school email.'
      : 'Use the school account provided by your administrator.';

  return (
    <main className="mx-auto grid min-h-dvh max-w-[87rem] items-center gap-12 px-6 py-10 md:grid-cols-[1.08fr_1fr] md:px-12 lg:px-20">
      <section className="order-2 rounded-2xl border border-line bg-paper p-7 md:order-1 md:min-h-[34rem] md:p-11 lg:p-14">
        <Brand />
        <div className="mt-12 max-w-md md:mt-23">
          <BookOpen size={29} strokeWidth={1.6} className="mb-5 text-ink" aria-hidden="true" />
          <h2 className="font-editorial text-[2rem] leading-[1.2] tracking-[-.02em]">
            Learning support, one student at a time.
          </h2>
          <p className="mt-4 text-sm leading-7 text-muted sm:text-base">
            Record assessment scores, plan support, and follow each student’s progress through
            reassessment.
          </p>
        </div>
      </section>
      <section className="order-1 mx-auto w-full max-w-sm md:order-2">
        <div className="mb-7 md:hidden">
          <Brand />
        </div>
        {(requesting || resetting) && (
          <Link to="/login" className="back-link">
            <ArrowLeft size={15} /> Sign in
          </Link>
        )}
        <h1 className="display-heading">{heading}</h1>
        <p className="mb-6 mt-2 text-sm leading-6 text-muted">{title}</p>
        {!auth && <Problem error={new Error('The school connection has not been configured.')} />}
        {problem && (
          <div className="mb-4">
            <Problem error={problem} />
          </div>
        )}
        {requesting ? (
          sent ? (
            <p className="rounded-lg bg-surface-container p-4 text-sm" role="status">
              If the address has a school account, a reset link will arrive shortly.
            </p>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={request.handleSubmit(async ({ email }) => {
                setProblem(undefined);
                const result = await auth?.auth.resetPasswordForEmail(email, {
                  redirectTo: window.location.origin + '/reset-password',
                });
                if (result?.error && result.error.status === 429)
                  setProblem(new Error('Please wait a minute before trying again.'));
                else setSent(true);
              })}
            >
              <Field label="School email" error={request.formState.errors.email?.message}>
                <input
                  className="control"
                  type="email"
                  autoComplete="email"
                  {...request.register('email')}
                />
              </Field>
              <Submit busy={request.formState.isSubmitting || !auth}>
                <KeyRound size={16} /> Send reset link
              </Submit>
            </form>
          )
        ) : resetting ? (
          session ? (
            <form
              className="grid gap-4"
              onSubmit={reset.handleSubmit(async ({ password }) => {
                setProblem(undefined);
                const result = await auth?.auth.updateUser({ password });
                if (result?.error) {
                  setProblem(new Error('Your password could not be updated. Try a different password.'));
                  return;
                }
                await auth?.auth.signOut();
                toast.success('Password updated. Sign in with your new password.');
                navigate('/login', { replace: true });
              })}
            >
              <Field
                label="New password"
                help="Use at least 12 characters."
                error={reset.formState.errors.password?.message}
              >
                <input
                  className="control"
                  type="password"
                  autoComplete="new-password"
                  {...reset.register('password')}
                />
              </Field>
              <Submit busy={reset.formState.isSubmitting}>Save password</Submit>
            </form>
          ) : (
            <p role="status" className="text-sm text-muted">
              Open the latest reset link from your school email to continue.
            </p>
          )
        ) : (
          <form
            className="grid gap-4"
            noValidate
            onSubmit={signIn.handleSubmit(async (values) => {
              setProblem(undefined);
              const result = await auth?.auth.signInWithPassword(values);
              if (result?.error)
                setProblem(
                  new Error(
                    result.error.status === 429
                      ? 'Too many sign-in attempts. Try again in a minute.'
                      : 'We couldn’t sign you in. Check your school email and password.',
                  ),
                );
            })}
          >
            <Field label="School email" error={signIn.formState.errors.email?.message}>
              <input
                className="control"
                type="email"
                autoComplete="email"
                {...signIn.register('email')}
              />
            </Field>
            <Field label="Password" error={signIn.formState.errors.password?.message}>
              <input
                className="control"
                type="password"
                autoComplete="current-password"
                {...signIn.register('password')}
              />
            </Field>
            <Link className="text-link justify-self-end text-sm" to="/forgot-password">
              Forgot password?
            </Link>
            <Submit busy={signIn.formState.isSubmitting || !auth}>
              <LogIn size={16} /> Sign in
            </Submit>
          </form>
        )}
        {resetting && !session && (
          <Button asChild variant="outline" className="mt-4">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        )}
      </section>
    </main>
  );
}
