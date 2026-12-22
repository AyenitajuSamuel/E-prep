# End-to-end user journey test

The project’s end-to-end user journey test is `tests/user-journey.test.jsx`. It mounts the real app and TanStack Router, then follows a student through a topic-based quiz.

## Run the test

Install project dependencies first if needed:

```bash
npm ci
```

Run only this journey:

```bash
npm run test:e2e
```

The command runs the test with the repository’s existing Vitest and JSDOM setup. It does not need Supabase or Gemini credentials, a running development server, or a browser installation.

## User journey and checks

The test opens the protected `/quiz` route with a signed-in student and active trial access. It then:

1. Chooses **Build from a topic**, selects Geometry, and requests two questions.
2. Starts the quiz and checks that the configured topic and question count reach the question generator.
3. Answers the first question and moves to the next one.
4. Unmounts and remounts the app to simulate a page refresh, then checks that the second question and saved answer are restored.
5. Answers the second question incorrectly and finishes the quiz.
6. Checks the 50% score, AI study feedback, and records written to `quizzes`, `quiz_attempts`, and `quiz_results`.
7. Checks that the active quiz session is cleared and **Choose another quiz** returns to setup.

## Test boundaries

The app, router, setup, player, results screen, local storage recovery, and quiz completion logic are exercised together. External services are mocked with fixed responses: auth and trial access, topic/catalog data, question generation, feedback, recommendations, and Supabase database writes.

This keeps the journey repeatable and safe to run locally. It does not verify real email confirmation, live Supabase policies, Gemini output, past-question APIs, PDF extraction, payments, or browser-specific behavior. JSDOM is not a real browser.

## Related test commands

```bash
npm run test:ui  # Vitest UI and component tests
npm test         # Node service tests followed by the Vitest suite
```
