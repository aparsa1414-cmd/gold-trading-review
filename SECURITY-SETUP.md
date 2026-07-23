# Security Setup Notes

This public repository is an intentionally incomplete historical source snapshot and is not the current production codebase.

Before running any deployment of derived code, create fresh secrets outside Git and never reuse values from examples, tests, documentation, or seed scripts.

Use placeholders like these only as shape examples:

```env
DATABASE_URL="postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/DB_NAME"
NEXTAUTH_SECRET="CHANGE_ME_32_PLUS_RANDOM_CHARACTERS"
CRON_SECRET="CHANGE_ME_RANDOM_CRON_SECRET"
SMS_API_KEY="CHANGE_ME_SMS_API_KEY"
SMS_API_SECRET="CHANGE_ME_SMS_API_SECRET"
```

Do not commit `.env`, database dumps, uploaded documents, logs, deployment archives, SSH commands, or private operational notes.
