-- Daily counters that cap how often the AI help assistant can be used (protects the free Workers AI allowance).
-- "key" is either 'global' (whole site) or 'ip:<hash>'. The hash mixes the visitor's IP with the date,
-- so the real IP is never stored and the same visitor can't be followed from one day to the next.
CREATE TABLE ai_usage (
  day TEXT NOT NULL,                 -- 'YYYY-MM-DD' in UTC
  key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, key)
);
