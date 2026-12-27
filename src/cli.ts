#!/usr/bin/env node
import { loadConfiguration } from './config.ts';
import { runAccounts, hasFailures } from './runner.ts';
import { formatLine, writeGithubSummary } from './report.ts';
import { sendNotifications } from './notify.ts';

async function main(): Promise<void> {
  let configuration;
  try {
    configuration = loadConfiguration();
  } catch (error) {
    // Do not dump process.env, account data, request headers or stack traces.
    console.error('Configuration error:', error instanceof Error ? error.message : 'Invalid configuration.');
    process.exitCode = 1;
    return;
  }

  console.log(`Starting HoYoLAB check-ins for ${configuration.accounts.length} account(s).`);
  if (configuration.dryRun) console.log('DRY_RUN enabled: no check-in or notification requests will be sent.');
  const results = await runAccounts(configuration.accounts, { dryRun: configuration.dryRun }, result => {
    console.log(formatLine(result));
  });

  try {
    await writeGithubSummary(results, process.env.GITHUB_STEP_SUMMARY);
  } catch {
    console.warn('Could not write GitHub job summary.');
  }

  if (!configuration.dryRun) {
    const failures = await sendNotifications(configuration, results);
    for (const error of failures) console.error(error);
    if (failures.length) process.exitCode = 1;
  }
  if (hasFailures(results)) {
    console.error('One or more check-ins need attention. See the job summary.');
    process.exitCode = 1;
  }
}

main().catch(() => {
  console.error('Unexpected error in the check-in runner.');
  process.exitCode = 1;
});
