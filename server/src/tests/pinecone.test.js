import { beforeEach, describe, expect, it, vi } from 'vitest';

const pineconeMocks = vi.hoisted(() => ({
  index: vi.fn(),
  documents: {
    upsert: vi.fn(),
    search: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@pinecone-database/pinecone', () => ({
  Pinecone: vi.fn(function PineconeMock() {
    return { index: pineconeMocks.index };
  }),
}));

vi.mock('../config/env.js', () => ({
  env: {
    PINECONE_API_KEY: 'test-api-key',
    PINECONE_INDEX_NAME: 'test-index',
    PINECONE_INDEX_HOST: 'https://test-index.example',
    PINECONE_NAMESPACE: 'test-namespace',
  },
}));

import { deleteJobs, searchJobs, upsertJobs } from '../services/pinecone.js';

beforeEach(() => {
  vi.clearAllMocks();
  pineconeMocks.index.mockReturnValue({
    namespace: vi.fn().mockReturnValue({ documents: pineconeMocks.documents }),
  });
  pineconeMocks.documents.upsert.mockResolvedValue({});
  pineconeMocks.documents.search.mockResolvedValue({ matches: [] });
  pineconeMocks.documents.delete.mockResolvedValue({});
});

describe('Pinecone Documents API service', () => {
  it('upserts job documents in batches', async () => {
    const jobs = Array.from({ length: 97 }, (_, index) => ({
      _id: `job-${index}`,
      title: `Job ${index}`,
      description: `Description ${index}`,
    }));

    await upsertJobs(jobs);

    expect(pineconeMocks.documents.upsert).toHaveBeenCalledTimes(2);
    const firstBatch = pineconeMocks.documents.upsert.mock.calls[0][0].documents;
    const secondBatch = pineconeMocks.documents.upsert.mock.calls[1][0].documents;
    expect(firstBatch).toHaveLength(96);
    expect(secondBatch).toHaveLength(1);
    expect(firstBatch[0]).toEqual({
      _id: 'job-0',
      job_description: 'Job 0. Description 0',
    });
  });

  it('accepts Mongo id and description without a title', async () => {
    await upsertJobs([{ _id: '507f1f77bcf86cd799439011', description: 'Backend engineering role.' }]);

    expect(pineconeMocks.documents.upsert).toHaveBeenCalledWith({
      documents: [{
        _id: '507f1f77bcf86cd799439011',
        job_description: 'Backend engineering role.',
      }],
    });
  });

  it('searches the embedded job_description field and maps document matches', async () => {
    pineconeMocks.documents.search.mockResolvedValueOnce({
      matches: [
        { _id: 'job-1', _score: 0.82 },
        { _id: 'job-2', _score: 0.64 },
      ],
    });

    const matches = await searchJobs('React developer', 12);

    expect(pineconeMocks.documents.search).toHaveBeenCalledWith({
      topK: 12,
      scoreBy: [{ type: 'embed', fields: ['job_description'], query: 'React developer' }],
    });
    expect(matches).toEqual([
      { id: 'job-1', score: 0.82 },
      { id: 'job-2', score: 0.64 },
    ]);
  });

  it('deletes documents by id', async () => {
    await deleteJobs(['job-1', 'job-2']);

    expect(pineconeMocks.documents.delete).toHaveBeenCalledWith({ ids: ['job-1', 'job-2'] });
  });

  it('skips empty upsert and delete requests', async () => {
    await upsertJobs([]);
    await deleteJobs([]);

    expect(pineconeMocks.index).not.toHaveBeenCalled();
    expect(pineconeMocks.documents.upsert).not.toHaveBeenCalled();
    expect(pineconeMocks.documents.delete).not.toHaveBeenCalled();
  });
});
