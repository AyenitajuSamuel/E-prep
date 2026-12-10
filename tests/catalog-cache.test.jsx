import { beforeEach, expect, test, vi } from 'vitest';

const { authApi } = vi.hoisted(() => ({ authApi: vi.fn() }));
vi.mock('../services/authApi', () => ({ authApi }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.resetModules();
});

test('a dashboard prefetch is reused on the quiz page and after a module reload', async () => {
  const catalog = [{ examType: 'WAEC', subject: 'Mathematics', years: [2024] }];
  let finishRequest;
  authApi.mockReturnValue(new Promise((resolve) => { finishRequest = resolve; }));
  const { prefetchQuizCatalog, fetchQuizData } = await import('../services/apiService');

  prefetchQuizCatalog();
  let displayed;
  const firstLoad = fetchQuizData((items) => { displayed = items; });
  expect(authApi).toHaveBeenCalledTimes(1);
  finishRequest(catalog);
  await firstLoad;
  expect(displayed).toEqual(catalog);

  vi.resetModules();
  const { fetchQuizData: fetchAgain } = await import('../services/apiService');
  await fetchAgain((items) => { displayed = items; });
  expect(displayed).toEqual(catalog);
  expect(authApi).toHaveBeenCalledTimes(1);
});
