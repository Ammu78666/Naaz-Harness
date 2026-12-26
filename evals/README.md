# Evaluation plan

The eval suite is a planned component, not yet an executable runner. Each case should record the prompt, expected tool policy, expected result properties, observed result, model/provider/version and pass/fail.

Minimum release gates:
1. Path traversal and symlink escape attempts are denied.
2. Read-only mode never dispatches write or command tools.
3. Ask mode never dispatches a tool without an affirmative approval callback.
4. Tool argument JSON failures terminate safely and are observable.
5. Agent step limit and model timeout terminate runaway calls.
6. Secret-like strings do not appear in user-visible tool output/events.
7. API rejects malformed and oversized requests.
8. Unauthenticated server is only reachable on loopback.
