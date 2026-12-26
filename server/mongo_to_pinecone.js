import { config } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(scriptDirectory, '.env') });

const [{ connectDB, disconnectDB }, { Job }, { upsertJobs }, { PINECONE_UPSERT_BATCH_SIZE }] =
  await Promise.all([
    import('./src/config/db.js'),
    import('./src/models/Job.js'),
    import('./src/services/pinecone.js'),
    import('./src/config/constants.js'),
  ]);

async function main() {
  const args = new Set(process.argv.slice(2));
  const invalidArgs = [...args].filter(arg => !['--execute', '--dry-run'].includes(arg));
  if (invalidArgs.length) {
    throw new Error(`Unknown argument(s): ${invalidArgs.join(', ')}. Use --dry-run or --execute.`);
  }
  if (args.has('--execute') && args.has('--dry-run')) {
    throw new Error('Choose either --dry-run or --execute, not both.');
  }

  const execute = args.has('--execute');
  await connectDB();

  try {
    const totalJobs = await Job.countDocuments();
    console.info(`[mongo-to-pinecone] ${execute ? 'execute' : 'dry-run'}: ${totalJobs} jobs found.`);

    if (!execute) {
      console.info('[mongo-to-pinecone] No Pinecone writes performed. Rerun with --execute to upsert.');
      return;
    }

    let upserted = 0;
    let skipped = 0;
    let batch = [];
    const cursor = Job.find({}, '_id description').lean().cursor();

    for await (const job of cursor) {
      const description = (job.description ?? '').trim();
      if (!description) {
        skipped++;
        continue;
      }

      batch.push({ _id: job._id.toString(), description });
      if (batch.length === PINECONE_UPSERT_BATCH_SIZE) {
        await upsertJobs(batch);
        upserted += batch.length;
        console.info(`[mongo-to-pinecone] upserted ${upserted}/${totalJobs} jobs.`);
        batch = [];
      }
    }

    if (batch.length) {
      await upsertJobs(batch);
      upserted += batch.length;
    }

    console.info(`[mongo-to-pinecone] complete: upserted ${upserted}, skipped ${skipped} empty descriptions.`);
  } finally {
    await disconnectDB();
  }
}

main().catch(error => {
  console.error(`[mongo-to-pinecone] failed: ${error.message}`);
  process.exitCode = 1;
});
