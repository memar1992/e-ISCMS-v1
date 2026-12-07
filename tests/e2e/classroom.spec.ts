import { expect, test } from '@playwright/test';
import { schoolDateTime } from '../../packages/shared/src';
import { db, demoPassword, fixture, removeFixture } from '../local';

let data: Awaited<ReturnType<typeof fixture>>;
test.beforeAll(async () => {
  data = await fixture('Browser learner');
});
test.afterAll(async () => {
  try {
    if (data) await removeFixture(data);
  } finally {
    await db.end();
  }
});

test('teacher records evidence, chooses a recommended activity, reassesses and exports', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('School email').fill('math@eiscms.test');
  await page.getByLabel('Password', { exact: true }).fill(demoPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Alex' })).toBeVisible();
  await page.getByRole('link', { name: 'Students', exact: true }).click();
  await page.getByLabel('Search', { exact: true }).fill(data.studentName);
  await page.getByRole('button', { name: 'Apply search' }).click();
  await page.getByRole('link', { name: data.studentName, exact: true }).click();
  await page.getByRole('link', { name: 'Record observation' }).click();
  const dialog = page.getByRole('dialog');
  const student = dialog.getByRole('combobox', { name: 'Student', exact: true });
  const studentCode = data.initialCode.slice(0, -2);
  const studentLabel = data.studentName + ' · ' + studentCode;
  await expect(student).toHaveValue(studentLabel);
  await student.fill('No matching student for this test');
  await expect(dialog.getByText('No matching students.')).toBeVisible();
  await student.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(student).toHaveValue(studentLabel);
  await student.fill(studentCode.toLowerCase());
  await dialog.getByRole('option', { name: studentLabel, exact: true }).click();
  await expect(student).toHaveValue(studentLabel);
  await dialog.getByLabel('Subject').selectOption({ label: 'General Mathematics' });
  await dialog.getByLabel('Behavioral indicator').selectOption(data.indicator);
  await dialog.getByLabel('Remarks (optional)').fill('Fictional observation recorded during classwork.');
  const observationDate = dialog.getByRole('button', { name: /^Observation date and time/ });
  const picker = page.getByRole('dialog', { name: 'Choose date and time' });
  await observationDate.click();
  await expect(picker.getByRole('grid')).toBeVisible();
  await expect(picker.locator('[data-selected="true"] button')).toBeFocused();
  await picker.getByLabel('Hour', { exact: true }).press('Escape');
  await expect(picker).toBeHidden();
  await expect(dialog).toBeVisible();
  await observationDate.click();
  const today = schoolDateTime(new Date(), 'Asia/Manila').slice(0, 10);
  const yesterday = schoolDateTime(new Date(Date.now() - 86_400_000), 'Asia/Manila').slice(0, 10);
  if (today.slice(0, 7) !== yesterday.slice(0, 7)) {
    await picker.getByRole('button', { name: 'Go to the Previous Month' }).click();
  }
  await picker.locator(`[data-day="${yesterday}"] button`).click();
  await picker.getByLabel('Hour', { exact: true }).fill('13');
  await picker.getByRole('button', { name: 'Apply' }).click();
  await expect(picker.getByRole('alert')).toHaveText(/Enter an hour from 1 to 12/);
  await picker.getByLabel('Hour', { exact: true }).fill('9');
  await picker.getByLabel('Minute', { exact: true }).fill('25');
  await picker.getByLabel('Second', { exact: true }).fill('30');
  await picker.getByRole('combobox', { name: 'AM or PM' }).selectOption('AM');
  await picker.getByRole('button', { name: 'Apply' }).click();
  await expect(picker).toBeHidden();
  await expect(observationDate).toHaveText(/9:25/);
  await dialog.getByRole('button', { name: 'Save observation' }).click();
  await expect(dialog).toBeHidden();
  const [observation] =
    await db`select observed_at from public.behavioral_observations where student_id = ${data.student}`;
  expect(schoolDateTime(new Date(observation.observed_at), 'Asia/Manila')).toBe(yesterday + 'T09:25:30');

  await page.goto('/students/' + data.student);
  await page.getByRole('link', { name: 'Enter assessment' }).click();
  await expect(student).toHaveValue(studentLabel);
  await student.fill(data.studentName.toLowerCase());
  await expect(dialog.getByRole('option', { name: studentLabel, exact: true })).toBeVisible();
  await student.press('Enter');
  await expect(student).toHaveValue(studentLabel);
  const assessment = dialog.getByRole('combobox', { name: 'Assessment identifier' });
  await assessment.fill(data.initialCode.toLowerCase());
  await expect(dialog.getByRole('option', { name: new RegExp(data.initialCode) })).toBeVisible();
  await assessment.press('Enter');
  await expect(assessment).toHaveValue(new RegExp(data.initialCode));
  await dialog.getByLabel('Attained score').fill('12');
  await dialog.getByLabel('Maximum score').fill('20');
  await dialog.getByRole('button', { name: 'Save assessment' }).click();
  await expect(page.getByText('Remediation with classroom context')).toBeVisible();
  await page.getByRole('link', { name: 'View intervention' }).click();
  await expect(page.getByRole('button', { name: 'Choose this activity' })).toHaveCount(3);
  const activityDetails = page.locator('details').first();
  const activitySummary = activityDetails.locator('summary');
  await expect(activityDetails.getByText('Materials', { exact: true })).toBeHidden();
  await activitySummary.focus();
  await expect(activitySummary).toBeFocused();
  await activitySummary.press('Enter');
  await expect(activityDetails.getByText('Materials', { exact: true })).toBeVisible();
  await activitySummary.click();
  await expect(activityDetails.getByText('Materials', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Choose this activity' }).first().click();
  await dialog.getByRole('button', { name: 'Confirm activity' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Record actual start' }).click();
  await dialog.getByRole('button', { name: /^Actual start/ }).click();
  await picker.getByRole('button', { name: 'Use current time' }).click();
  await expect(picker).toBeHidden();
  await dialog.getByRole('button', { name: 'Record actual start' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Record completion' }).click();
  await dialog.getByLabel('Implementation notes').fill('Reviewed worked examples.');
  await dialog.getByRole('button', { name: 'Record completion' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Enter reassessment' }).click();
  await assessment.fill('browser learner 2');
  await dialog.getByRole('option', { name: new RegExp(data.followupCode) }).click();
  await expect(assessment).toHaveValue(new RegExp(data.followupCode));
  await dialog.getByLabel('Attained score').fill('16');
  await dialog.getByLabel('Maximum score').fill('20');
  await dialog.getByRole('button', { name: 'Save reassessment' }).click();
  await expect(page.getByText('Mastery reached', { exact: true })).toBeVisible();
  await expect(page.getByText('0.5', { exact: true })).toBeVisible();
  await page.goto('/reports/academic-progress');
  await page.getByLabel('Student name').fill(data.studentName);
  const reportSection = page.getByRole('combobox', { name: 'Section', exact: true });
  await reportSection.fill('aca');
  await page.getByRole('option', { name: 'Acacia', exact: true }).click();
  const reportCompetency = page.getByRole('combobox', { name: 'Competency', exact: true });
  await reportCompetency.fill('demo-gm1');
  await reportCompetency.press('Enter');
  await expect(reportCompetency).toHaveValue('Evaluate functions · DEMO-GM1');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  expect(new URL(page.url()).searchParams.get('section')).toBe(data.section);
  expect(new URL(page.url()).searchParams.get('competency')).toBe(data.competency);
  await expect(page.getByRole('cell', { name: data.studentName, exact: true })).toBeVisible();
  await reportSection.fill('all sections');
  await reportSection.press('Enter');
  await expect(reportSection).toHaveValue('All sections');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  expect(new URL(page.url()).searchParams.has('section')).toBe(false);
  await page.goBack();
  await expect(reportSection).toHaveValue('Acacia');
  await page.goForward();
  await expect(reportSection).toHaveValue('All sections');
  await expect(page.getByRole('cell', { name: data.studentName, exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('academic-progress.csv');
  await page.goto('/assessments/class');
  await page.getByRole('combobox', { name: /^Section/ }).selectOption(data.section);
  const classAssessment = page.getByRole('combobox', { name: 'Assessment identifier' });
  await classAssessment.fill(data.followupCode);
  await expect(page.getByText('No matching assessments.')).toBeVisible();
  await classAssessment.fill(data.initialCode);
  await page.getByRole('option', { name: new RegExp(data.initialCode) }).click();
  await page.getByLabel('Maximum score').fill('20');
  await page.getByRole('spinbutton', { name: 'Score for ' + data.studentName + ' Second' }).fill('15');
  await page.getByRole('button', { name: 'Save class scores' }).click();
  await expect(page.getByText('Class scores saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
});

test('subject teacher uses the responsive menu and only sees permitted pages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByLabel('School email').fill('teacher1@eiscms.test');
  await page.getByLabel('Password', { exact: true }).fill(demoPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Subject' })).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('dialog', { name: 'Workspace navigation' });
  await expect(nav.getByRole('link', { name: 'Formative assessments' })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Students', exact: true }).click();
  await expect(nav).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Students', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('administrator uploads a school logo that persists in desktop and mobile navigation', async ({
  page,
}) => {
  const [original] = await db`select data_url from public.school_logo`;
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4788AAAOfAU/XLkmrAAAAAElFTkSuQmCC',
    'base64',
  );
  try {
    await page.goto('/settings');
    await page.getByLabel('School email').fill('admin@eiscms.test');
    await page.getByLabel('Password', { exact: true }).fill(demoPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page
      .getByLabel(/Logo image/)
      .setInputFiles({ name: 'school.png', mimeType: 'image/png', buffer });
    await page.getByRole('button', { name: 'Upload logo' }).click();
    await expect(page.getByRole('img', { name: 'Current school logo' })).toBeVisible();
    const desktopLogo = page.getByRole('img', { name: 'School logo', exact: true });
    await expect(desktopLogo).toHaveJSProperty('naturalWidth', 1);
    await page.reload();
    await expect(desktopLogo).toHaveJSProperty('naturalWidth', 1);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const nav = page.getByRole('dialog', { name: 'Workspace navigation' });
    await expect(nav.getByRole('img', { name: 'School logo', exact: true })).toBeVisible();
    await nav.getByRole('button', { name: 'Close navigation' }).click();
    await page.getByRole('button', { name: 'Remove logo' }).click();
    await expect(page.getByRole('img', { name: 'Current school logo' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'School logo', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove logo' })).toHaveCount(0);
  } finally {
    if (original) {
      await db`insert into public.school_logo (data_url) values (${original.data_url})
        on conflict (id) do update set data_url = excluded.data_url`;
    } else {
      await db`delete from public.school_logo`;
    }
  }
});

test('administrator creates an account and the teacher resets its password', async ({
  page,
  request,
}) => {
  const email = 'browser-' + crypto.randomUUID().slice(0, 8) + '@example.com';
  try {
    await page.goto('/login');
    await page.getByLabel('School email').fill('admin@eiscms.test');
    await page.getByLabel('Password', { exact: true }).fill(demoPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('link', { name: 'Educational rules', exact: true }).click();
    const draftRule = page.getByRole('row', { name: /Apply percentage changes to prices and earnings/ });
    await expect(draftRule.getByText('Set during review')).toBeVisible();
    await draftRule.getByRole('button', { name: 'New version from this rule' }).click();
    const template = page.getByRole('dialog');
    await expect(template.getByLabel('Mastery threshold (%)')).toHaveValue('');
    await expect(
      template.getByRole('link', { name: /DepEd Grade 11 General Mathematics guide/ }),
    ).toHaveAttribute('href', /GENERAL-MATHEMATICS\.pdf#page=2$/);
    await template.getByRole('button', { name: 'Close dialog' }).click();
    await page.goto('/reports/academic-performance');
    const reportTeacher = page.getByRole('combobox', { name: 'Teacher', exact: true });
    await reportTeacher.fill('rivera');
    await page.getByRole('option', { name: 'Alex Rivera', exact: true }).click();
    await reportTeacher.fill('unmatched teacher');
    await expect(page.getByText('No matching options.')).toBeVisible();
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(reportTeacher).toHaveValue('Alex Rivera');
    const [{ id: mathTeacher }] =
      await db`select id from public.profiles where email = 'math@eiscms.test'`;
    expect(new URL(page.url()).searchParams.get('teacher')).toBe(mathTeacher);
    await page.getByRole('link', { name: 'Users and assignments' }).click();
    await page.getByRole('button', { name: 'Add account' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name', { exact: true }).fill('Fictional browser account');
    await dialog.getByLabel('School email').fill(email);
    await dialog.getByLabel('Temporary password').fill('Local-Temporary-2026!');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await page.getByLabel('School email').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('If the address has a school account')).toBeVisible();
    let mailId: string | undefined;
    await expect
      .poll(async () => {
        const messages = await (await request.get('http://127.0.0.1:56324/api/v1/messages')).json();
        mailId = messages.messages?.find((message: { To: { Address: string }[] }) =>
          message.To.some((entry) => entry.Address === email),
        )?.ID;
        return !!mailId;
      })
      .toBe(true);
    const message = await (await request.get('http://127.0.0.1:56324/api/v1/message/' + mailId)).json();
    const match = String(message.HTML).match(/href=["']([^"']+\/auth\/v1\/verify[^"']+)["']/);
    expect(match?.[1], 'Mailpit delivered a password reset link').toBeTruthy();
    const resetLink = new URL(match![1].replaceAll('&amp;', '&'));
    expect(resetLink.port).toBe('56321');
    expect(['127.0.0.1', 'localhost']).toContain(resetLink.hostname);
    await page.goto(resetLink.toString());
    await page.getByLabel('New password').fill('Local-Recovered-2026!');
    await page.getByRole('button', { name: 'Save password' }).click();
    await page.getByLabel('School email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Local-Recovered-2026!');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome, Fictional' })).toBeVisible();
  } finally {
    // The database connection belongs to this worker's verification fixture.
    await db.begin(async (tx) => {
      const [user] = await tx`select id from auth.users where email=${email}`;
      if (!user) return;
      await tx`delete from public.audit_logs where target_id=${user.id}`;
      await tx`delete from public.profiles where id=${user.id}`;
      await tx`delete from auth.users where id=${user.id}`;
    });
  }
});
