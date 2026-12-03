-- V8: Shared User Profile & First-Time Onboarding Persistence

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS city VARCHAR(120),
    ADD COLUMN IF NOT EXISTS country VARCHAR(120),
    ADD COLUMN IF NOT EXISTS phone VARCHAR(60),
    ADD COLUMN IF NOT EXISTS company_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS industry VARCHAR(120),
    ADD COLUMN IF NOT EXISTS website VARCHAR(255),
    ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Seeded demo accounts retain immediate dashboard usability while supporting live profile edits across Web & Mobile.
UPDATE users
SET
    city = COALESCE(city, 'New York'),
    country = COALESCE(country, 'United States'),
    company_name = COALESCE(
        company_name,
        CASE
            WHEN email LIKE '%@apex-demo.example' THEN 'Apex Advisory Partners'
            ELSE 'Northstar Realty Group'
        END
    ),
    industry = COALESCE(
        industry,
        CASE
            WHEN email LIKE '%@apex-demo.example' THEN 'Consulting & Professional Services'
            ELSE 'Real Estate'
        END
    ),
    onboarding_completed = TRUE
WHERE email LIKE '%@%-demo.example' OR email = 'admin@brightloop.com';
